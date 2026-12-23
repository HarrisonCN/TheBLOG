/**
 * L112 自动开发日志：定时任务每小时看一次关注的 GitHub 仓库（默认 Motionary、Sigilrail）有没有新的正式 Release，
 * 有就生成一篇「开发日志」草稿。只写草稿（posts.status = 'draft'），永远不发布；发布由站长在后台或通过 MCP 的
 * publish_post 自己决定。
 *
 * - 去重：devlog_releases 以 (repo, tag) 为主键，一个版本只处理一次；草稿被删掉也不会重新生成（要重来用「手动生成」）。
 * - 第一次检查一个仓库时只记下已有的版本（baseline），不为上线前的旧版本补一堆草稿。
 * - 预发布（rc / beta）和 GitHub 上的草稿 Release 跳过。
 * - 读的是公开 API，不需要密钥；可选 GITHUB_TOKEN 提高额度。ETag 条件请求，没有新版本时 GitHub 回 304。
 * - 1.112.1：Cloudflare 的出口 IP 是很多网站共用的，公开 API 每个 IP 每小时 60 次常被别人用完（12-20、12-22 起连续限流）。
 *   API 失败时改读 github.com/<repo>/releases.atom（不占 API 额度、不要密钥），同样能拿到标签、标题、发布时间和正文。
 * - 配了 AI（AI_PROVIDER=openai-compatible）就让模型把正文写成中文，失败退回确定性模板（@blog/core/devlog-core）。
 */
import { z } from 'zod';
import type { Env } from './env';
import { HttpError, json } from './http';
import * as svc from './service';
import type { ToolDef } from './mcp';
import {
  acceptAiBody,
  buildDevlog,
  byPublished,
  DEVLOG_INTERVAL_MS,
  DEVLOG_MAX_PER_RUN,
  DEVLOG_STATUS_LABEL,
  devlogPrompt,
  isStable,
  normalizeRelease,
  parseReleasesFeed,
  pickNew,
  previousStable,
  withAiBody,
  type DevlogDraft,
  type DevlogRelease,
  type DevlogSource,
  type DevlogStatus,
} from '@blog/core/devlog-core';

const NO_STORE = { 'cache-control': 'no-store' };
const nowIso = () => new Date().toISOString();

interface SourceRow {
  repo: string;
  project: string;
  slug_prefix: string;
  tags: string;
  enabled: number;
  etag: string;
  baseline_at: string | null;
  last_checked_at: string | null;
  last_ok_at: string | null;
  last_error: string;
  created_at: string;
}
interface ReleaseRow {
  repo: string;
  tag: string;
  release_id: number | null;
  name: string;
  url: string;
  published_at: string | null;
  status: DevlogStatus;
  post_slug: string | null;
  mode: string;
  error: string;
  created_at: string;
  updated_at: string;
}

const toSource = (r: SourceRow): DevlogSource => {
  let tags: string[] = [];
  try {
    const t = JSON.parse(r.tags) as unknown;
    if (Array.isArray(t)) tags = t.filter((x): x is string => typeof x === 'string');
  } catch {
    /* 坏的 JSON 当作没有标签 */
  }
  return { repo: r.repo, project: r.project, slugPrefix: r.slug_prefix, tags };
};

async function sources(env: Env): Promise<SourceRow[]> {
  return (await env.DB.prepare('SELECT * FROM devlog_sources ORDER BY created_at, repo').all<SourceRow>()).results ?? [];
}
async function sourceByRepo(env: Env, repo: string): Promise<SourceRow> {
  const r = await env.DB.prepare('SELECT * FROM devlog_sources WHERE lower(repo) = lower(?)').bind(repo).first<SourceRow>();
  if (!r) throw new HttpError(404, 'not_found', `没有关注仓库 ${repo}`);
  return r;
}

// ============================================================ GitHub
const ghBase = (env: Env) => (env.GITHUB_API ?? 'https://api.github.com').replace(/\/+$/, '');
function ghHeaders(env: Env, etag?: string): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/vnd.github+json', 'user-agent': 'TheBLOG-devlog/1.112 (+https://github.com/HarrisonCN/TheBLOG)', 'x-github-api-version': '2022-11-28' };
  if (env.GITHUB_TOKEN) h.authorization = `Bearer ${env.GITHUB_TOKEN}`;
  if (etag) h['if-none-match'] = etag;
  return h;
}
const repoPath = (repo: string) => repo.split('/').map(encodeURIComponent).join('/');
function ghError(res: Response): string {
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') return 'GitHub 限流了，下个小时会自动再试';
  if (res.status === 404) return 'GitHub 上找不到这个仓库（私有或已改名）';
  return `GitHub 返回 ${res.status}`;
}

/** 最近 30 个 Release（含预发布，后面再筛）；304 = 和上次一样 */
async function fetchReleases(env: Env, repo: string, etag: string): Promise<{ notModified: true } | { notModified: false; releases: DevlogRelease[]; etag: string }> {
  const res = await fetch(`${ghBase(env)}/repos/${repoPath(repo)}/releases?per_page=30`, { headers: ghHeaders(env, etag || undefined), signal: AbortSignal.timeout(8000) });
  if (res.status === 304) return { notModified: true };
  if (!res.ok) throw new Error(ghError(res));
  const list = (await res.json()) as unknown;
  if (!Array.isArray(list)) throw new Error('GitHub 返回的不是列表');
  return { notModified: false, releases: list.map(normalizeRelease).filter((r): r is DevlogRelease => !!r), etag: res.headers.get('etag') ?? '' };
}
// ---------- 1.112.1 订阅源（API 限流 / 出错时的备用来源）
const webBase = (env: Env) => (env.GITHUB_WEB ?? 'https://github.com').replace(/\/+$/, '');
async function fetchFeed(env: Env, repo: string): Promise<DevlogRelease[]> {
  const res = await fetch(`${webBase(env)}/${repoPath(repo)}/releases.atom`, { headers: { accept: 'application/atom+xml, application/xml;q=0.9', 'user-agent': 'TheBLOG-devlog/1.112 (+https://github.com/HarrisonCN/TheBLOG)' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`订阅源返回 ${res.status}`);
  return parseReleasesFeed(await res.text(), repo);
}
type ReleaseList = { notModified: true } | { notModified: false; releases: DevlogRelease[]; etag: string; via: 'api' | 'feed' };
/** 先走 API（带 ETag）；API 限流或出错就读订阅源。两边都失败时抛出 API 的错误原因。 */
async function listReleases(env: Env, repo: string, etag: string): Promise<ReleaseList> {
  let apiError: unknown;
  try {
    const r = await fetchReleases(env, repo, etag);
    return r.notModified ? r : { ...r, via: 'api' };
  } catch (e) {
    apiError = e;
  }
  try {
    return { notModified: false, releases: await fetchFeed(env, repo), etag: '', via: 'feed' };
  } catch (e) {
    const a = apiError instanceof Error ? apiError.message : String(apiError);
    const f = e instanceof Error ? e.message : String(e);
    throw new Error(`${a}；备用的订阅源也没读到（${f}）`);
  }
}

async function fetchRelease(env: Env, repo: string, tag: string | null): Promise<DevlogRelease> {
  try {
    return await fetchReleaseApi(env, repo, tag);
  } catch (e) {
    // 404 是真的没有，不再去订阅源找；限流 / 网络错误才换订阅源
    if (e instanceof HttpError && e.status === 404) throw e;
    const feed = await fetchFeed(env, repo).catch(() => null);
    const hit = feed && (tag ? feed.find((r) => r.tag === tag) : feed.filter(isStable).sort(byPublished).at(-1));
    if (hit) return hit;
    throw e;
  }
}
async function fetchReleaseApi(env: Env, repo: string, tag: string | null): Promise<DevlogRelease> {
  const path = tag ? `releases/tags/${encodeURIComponent(tag)}` : 'releases/latest';
  const res = await fetch(`${ghBase(env)}/repos/${repoPath(repo)}/${path}`, { headers: ghHeaders(env), signal: AbortSignal.timeout(8000) });
  if (res.status === 404) throw new HttpError(404, 'not_found', tag ? `${repo} 没有 ${tag} 这个 Release` : `${repo} 还没有正式 Release`);
  if (!res.ok) throw new HttpError(502, 'upstream_unavailable', ghError(res));
  const r = normalizeRelease(await res.json());
  if (!r) throw new HttpError(502, 'upstream_unavailable', 'GitHub 返回的 Release 不完整');
  return r;
}

// ============================================================ AI（可选）
const aiConfigured = (env: Env) => env.AI_PROVIDER === 'openai-compatible' && !!env.AI_API_URL && !!env.AI_API_KEY;
async function aiBody(env: Env, src: DevlogSource, rel: DevlogRelease, prev: DevlogRelease | null): Promise<string | null> {
  if (!aiConfigured(env)) return null;
  const p = devlogPrompt(src, rel, prev);
  try {
    const r = await fetch(env.AI_API_URL!, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.AI_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: env.AI_MODEL ?? 'gpt-4o-mini', temperature: 0.3, max_tokens: 2000, messages: [{ role: 'system', content: p.system }, { role: 'user', content: p.user }] }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) return null;
    const text = String(((await r.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? '');
    return acceptAiBody(text);
  } catch {
    return null;
  }
}

// ============================================================ 生成一篇
async function postExists(env: Env, slug: string): Promise<boolean> {
  return !!(await env.DB.prepare('SELECT 1 AS x FROM posts WHERE slug = ?').bind(slug).first());
}
async function record(env: Env, repo: string, rel: DevlogRelease, status: DevlogStatus, postSlug: string | null, mode: string, error = '') {
  const t = nowIso();
  await env.DB.prepare(
    `INSERT INTO devlog_releases (repo, tag, release_id, name, url, published_at, status, post_slug, mode, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(repo, tag) DO UPDATE SET release_id = excluded.release_id, name = excluded.name, url = excluded.url, published_at = excluded.published_at, status = excluded.status, post_slug = excluded.post_slug, mode = excluded.mode, error = excluded.error, updated_at = excluded.updated_at`,
  )
    .bind(repo, rel.tag, rel.id || null, rel.name.slice(0, 200), rel.url.slice(0, 500), rel.publishedAt || null, status, postSlug, mode, error.slice(0, 300), t, t)
    .run();
}

export interface DraftResult {
  repo: string;
  tag: string;
  status: DevlogStatus;
  slug: string | null;
  title: string | null;
  mode: string;
  error?: string;
}

/** 为一个 Release 生成草稿（只存草稿）。slug 已被别的文章占用就不覆盖，记为 exists。 */
async function draftOne(env: Env, src: DevlogSource, rel: DevlogRelease, all: DevlogRelease[]): Promise<DraftResult> {
  const prev = previousStable(all, rel);
  let draft: DevlogDraft = buildDevlog(src, rel, prev);
  let mode = 'template';
  if (await postExists(env, draft.slug)) {
    await record(env, src.repo, rel, 'exists', draft.slug, '');
    return { repo: src.repo, tag: rel.tag, status: 'exists', slug: draft.slug, title: null, mode: '' };
  }
  const ai = await aiBody(env, src, rel, prev);
  if (ai) {
    draft = withAiBody(src, rel, prev, ai);
    mode = 'ai';
  }
  try {
    const post = await svc.createPost(env, { ...draft, status: 'draft' });
    await record(env, src.repo, rel, 'drafted', post.slug, mode);
    return { repo: src.repo, tag: rel.tag, status: 'drafted', slug: post.slug, title: post.title, mode };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await record(env, src.repo, rel, 'failed', null, mode, msg);
    return { repo: src.repo, tag: rel.tag, status: 'failed', slug: null, title: null, mode, error: msg };
  }
}

export interface SourceSync {
  repo: string;
  checked: boolean;
  baseline: number;
  drafts: DraftResult[];
  error: string;
  /** 1.112.1 这次从哪读到的版本列表：api / feed（订阅源，API 限流时）/ 空 = 没变或没查 */
  via?: 'api' | 'feed';
}

async function syncSource(env: Env, row: SourceRow, now: number, force: boolean): Promise<SourceSync> {
  const out: SourceSync = { repo: row.repo, checked: false, baseline: 0, drafts: [], error: '' };
  if (!force && row.last_checked_at && now - Date.parse(row.last_checked_at) < DEVLOG_INTERVAL_MS) return out;
  out.checked = true;
  const t = new Date(now).toISOString();
  try {
    // 首次检查不带 ETag（要拿到完整列表做 baseline）
    const r = await listReleases(env, row.repo, row.baseline_at ? row.etag : '');
    if (r.notModified) {
      await env.DB.prepare("UPDATE devlog_sources SET last_checked_at = ?, last_ok_at = ?, last_error = '' WHERE repo = ?").bind(t, t, row.repo).run();
      return out;
    }
    out.via = r.via;
    const src = toSource(row);
    const known = new Set(((await env.DB.prepare('SELECT tag FROM devlog_releases WHERE repo = ?').bind(row.repo).all<{ tag: string }>()).results ?? []).map((x) => x.tag));
    if (!row.baseline_at) {
      for (const rel of r.releases.filter(isStable)) {
        if (known.has(rel.tag)) continue;
        await record(env, row.repo, rel, 'baseline', null, '');
        out.baseline++;
      }
      await env.DB.prepare("UPDATE devlog_sources SET baseline_at = ?, etag = ?, last_checked_at = ?, last_ok_at = ?, last_error = '' WHERE repo = ?").bind(t, r.etag, t, t, row.repo).run();
      return out;
    }
    const todo = pickNew(r.releases, known, DEVLOG_MAX_PER_RUN);
    for (const rel of todo) out.drafts.push(await draftOne(env, src, rel, r.releases));
    // 还有没处理完的：不存 ETag，下次检查拿完整列表接着生成
    const left = pickNew(r.releases, new Set([...known, ...todo.map((x) => x.tag)]), 1).length > 0;
    await env.DB.prepare("UPDATE devlog_sources SET etag = ?, last_checked_at = ?, last_ok_at = ?, last_error = '' WHERE repo = ?").bind(left ? '' : r.etag, t, t, row.repo).run();
  } catch (e) {
    out.error = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    await env.DB.prepare('UPDATE devlog_sources SET last_checked_at = ?, last_error = ? WHERE repo = ?').bind(t, out.error, row.repo).run();
  }
  return out;
}

/** 检查所有启用的仓库。force = 不管上次什么时候查过（后台「现在检查」/ MCP sync_devlogs）。 */
export async function syncDevlogs(env: Env, opts: { force?: boolean; now?: number } = {}): Promise<{ sources: SourceSync[] }> {
  const now = opts.now ?? Date.now();
  const out: SourceSync[] = [];
  for (const row of await sources(env)) if (row.enabled) out.push(await syncSource(env, row, now, !!opts.force));
  return { sources: out };
}

/** 定时任务入口（cron 每 15 分钟；每个仓库每小时最多真正查一次）。单个仓库出错只记在它自己身上，不让 cron 报失败。 */
export async function scheduledDevlog(env: Env, now = Date.now()) {
  const r = await syncDevlogs(env, { now });
  return { checked: r.sources.filter((s) => s.checked).length, drafted: r.sources.reduce((n, s) => n + s.drafts.filter((d) => d.status === 'drafted').length, 0), errors: r.sources.filter((s) => s.error).length };
}

/** 手动为某个版本生成草稿（默认最新正式版）。已经生成过且草稿还在 → 直接返回那篇，不重复生成。 */
export async function draftDevlog(env: Env, repo: string, tag: string | null): Promise<DraftResult & { existing: boolean }> {
  const row = await sourceByRepo(env, repo);
  const rel = await fetchRelease(env, row.repo, tag);
  if (!isStable(rel)) throw new HttpError(400, 'validation_error', `${rel.tag} 是预发布版本，不生成开发日志`);
  const cur = await env.DB.prepare('SELECT * FROM devlog_releases WHERE repo = ? AND tag = ?').bind(row.repo, rel.tag).first<ReleaseRow>();
  if (cur?.post_slug && (await postExists(env, cur.post_slug))) return { repo: row.repo, tag: rel.tag, status: cur.status, slug: cur.post_slug, title: null, mode: cur.mode, existing: true };
  // 上一版要从列表里找：取最近 30 个
  let all: DevlogRelease[] = [rel];
  try {
    const r = await listReleases(env, row.repo, '');
    if (!r.notModified) all = [...r.releases.filter((x) => x.tag !== rel.tag), rel];
  } catch {
    /* 拿不到列表就不写「接在哪一版之后」 */
  }
  return { ...(await draftOne(env, toSource(row), rel, all)), existing: false };
}

/** 后台面板 / MCP：关注的仓库和最近处理过的版本 */
export async function devlogStatus(env: Env) {
  const rows = await sources(env);
  const rel = (await env.DB.prepare('SELECT * FROM devlog_releases ORDER BY COALESCE(published_at, created_at) DESC LIMIT 40').all<ReleaseRow>()).results ?? [];
  const slugs = rel.map((r) => r.post_slug).filter((s): s is string => !!s);
  const postStatus = new Map<string, string>();
  for (let i = 0; i < slugs.length; i += 50) {
    const part = slugs.slice(i, i + 50);
    const { results } = await env.DB.prepare(`SELECT slug, status FROM posts WHERE slug IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ slug: string; status: string }>();
    for (const p of results ?? []) postStatus.set(p.slug, p.status);
  }
  const releases = rel.map((r) => ({
    repo: r.repo,
    tag: r.tag,
    name: r.name,
    url: r.url,
    publishedAt: r.published_at,
    status: r.status,
    statusLabel: DEVLOG_STATUS_LABEL[r.status] ?? r.status,
    slug: r.post_slug,
    /** 草稿现在的状态：draft 待审 / published 已发布 / deleted 草稿被删了 / null 没生成 */
    post: r.post_slug ? (postStatus.get(r.post_slug) ?? 'deleted') : null,
    mode: r.mode,
    error: r.error,
  }));
  return {
    sources: rows.map((r) => ({ repo: r.repo, project: r.project, enabled: !!r.enabled, baselineAt: r.baseline_at, lastCheckedAt: r.last_checked_at, lastOkAt: r.last_ok_at, lastError: r.last_error })),
    releases,
    pending: releases.filter((r) => r.post === 'draft' && r.status === 'drafted').length,
    ai: aiConfigured(env),
    intervalMinutes: Math.round(DEVLOG_INTERVAL_MS / 60_000) + 5,
  };
}

const draftInput = z.object({
  repo: z.string().trim().min(3).max(100).regex(/^[\w.-]+\/[\w.-]+$/),
  tag: z.string().trim().min(1).max(100).optional(),
});

/** 后台接口：GET /api/admin/devlog、POST /api/admin/devlog/sync、POST /api/admin/devlog/draft {repo, tag?} */
export async function routeAdminDevlog(req: Request, env: Env, sub: string, body: () => Promise<unknown>): Promise<Response | null> {
  if (sub !== '/devlog' && !sub.startsWith('/devlog/')) return null;
  const m = req.method;
  if (sub === '/devlog' && m === 'GET') return json(await devlogStatus(env), { headers: NO_STORE });
  if (sub === '/devlog/sync' && m === 'POST') {
    const r = await syncDevlogs(env, { force: true });
    return json({ ...r, status: await devlogStatus(env) }, { headers: NO_STORE });
  }
  if (sub === '/devlog/draft' && m === 'POST') {
    const p = draftInput.safeParse(await body());
    if (!p.success) throw new HttpError(400, 'validation_error', 'repo 要写成 owner/name，tag 可选');
    return json(await draftDevlog(env, p.data.repo, p.data.tag ?? null), { headers: NO_STORE });
  }
  throw new HttpError(404, 'not_found', '接口不存在');
}

export const DEVLOG_TOOLS: ToolDef[] = [
  {
    name: 'list_devlog_releases',
    title: '自动开发日志：状态',
    description: '列出自动开发日志关注的 GitHub 仓库（上次检查时间、错误）和最近处理过的版本：每个版本是否生成了草稿、草稿 slug、草稿现在是待审 / 已发布 / 已删除。草稿用 get_post 读全文。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env) => devlogStatus(env),
  },
  {
    name: 'sync_devlogs',
    title: '自动开发日志：现在检查',
    description: '立刻检查关注的仓库有没有新的正式 Release，有就生成开发日志草稿（只存草稿，不会发布）。平时定时任务每小时自动查一次。',
    input: z.object({}),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    run: (env) => syncDevlogs(env, { force: true }),
  },
  {
    name: 'draft_devlog',
    title: '自动开发日志：为某个版本生成草稿',
    description: '为关注仓库的某个正式 Release 生成开发日志草稿（tag 不填 = 最新正式版），用于上线前就有的旧版本，或草稿被删后重来。只存草稿，不会发布；已经有这篇草稿时直接返回它。',
    input: draftInput.extend({ repo: draftInput.shape.repo.describe('仓库 owner/name，例如 HarrisonCN/Motionary'), tag: draftInput.shape.tag.describe('Release 标签，例如 v18.6.0；不填 = 最新正式版') }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    run: (env, a) => draftDevlog(env, a.repo, a.tag ?? null),
  },
];
