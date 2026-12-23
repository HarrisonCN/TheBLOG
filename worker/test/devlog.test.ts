// L112 自动开发日志：新 Release → 开发日志草稿（只存草稿，从不发布）。假 GitHub / 假 AI 服务器，不碰外网。
// 测试库在各文件之间共用：迁移种下的两个真实仓库在测试期间停用，结束时恢复；假仓库和生成的草稿结束时删掉。
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv, tool } from './helpers';
import type { Env } from '../src/env';
import { scheduledDevlog, syncDevlogs } from '../src/devlog';

let env: Env;
let e2: Env;
let admin: { cookie: string; csrf: string };
let gh: Server;
let ai: Server;
let base = '';
let aiBase = '';
const J = async (r: Response) => (await r.json()) as any;
const A = (method: string, path: string, body?: unknown) => call(e2, path, { method, body, cookie: admin.cookie, csrf: admin.csrf });

const REPO = 'fake-owner/fake-kit';
const rel = (tag: string, at: string, o: Record<string, unknown> = {}) => ({ id: Number(tag.replace(/\D/g, '')) || 1, tag_name: tag, name: `Fake Kit ${tag.slice(1)} — Codename ${tag}`, body: `Release: builds on the last one. Nothing breaking.\n\n### Added\n- \`<mo-fake-${tag.replace(/\W/g, '')}>\` a new widget.\n\n### Fixed\n- A bug.`, html_url: `https://github.com/${REPO}/releases/tag/${tag}`, published_at: at, prerelease: false, draft: false, ...o });
let releases: Record<string, unknown>[] = [];
let etag = '"r1"';
let hits = 0;
let aiReply = '';
let apiLimited = false;
let feedDown = false;

beforeAll(async () => {
  gh = createServer((req, res) => {
    hits++;
    if (req.headers.authorization) throw new Error('不应该带令牌');
    const send = (status: number, body: unknown, headers: Record<string, string> = {}) => void res.writeHead(status, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(body));
    if (apiLimited && req.url?.startsWith('/repos/')) return send(403, { message: 'API rate limit exceeded' }, { 'x-ratelimit-remaining': '0' });
    if (req.url === `/${REPO}/releases.atom`) {
      if (feedDown) return void res.writeHead(503).end('down');
      const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const entries = [...releases].reverse().filter((r) => !r.draft).slice(0, 10).map((r) => `<entry><id>tag:github.com,2008:Repository/1/${r.tag_name}</id><updated>${r.published_at}</updated><link rel="alternate" type="text/html" href="https://github.com/${REPO}/releases/tag/${r.tag_name}"/><title>${esc(String(r.name))}</title><content type="html">${esc(String(r.html ?? `<p>${esc(String(r.body))}</p>`))}</content><author><name>fake</name></author></entry>`);
      return void res.writeHead(200, { 'content-type': 'application/atom+xml' }).end(`<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Release notes</title>${entries.join('')}</feed>`);
    }
    if (req.url === `/repos/${REPO}/releases?per_page=30`) {
      if (req.headers['if-none-match'] === etag) return void res.writeHead(304).end();
      return send(200, [...releases].reverse(), { etag });
    }
    if (req.url === `/repos/${REPO}/releases/latest`) return send(200, releases.filter((r) => !r.prerelease).at(-1));
    const m = new RegExp(`^/repos/${REPO}/releases/tags/(.+)$`).exec(req.url ?? '');
    if (m) {
      const r = releases.find((x) => x.tag_name === decodeURIComponent(m[1]!));
      return r ? send(200, r) : send(404, {});
    }
    send(404, { message: 'Not Found' });
  });
  ai = createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      expect(JSON.parse(b).messages[0].content).toContain('开发日志');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ message: { content: aiReply } }] }));
    });
  });
  await new Promise<void>((ok) => gh.listen(0, '127.0.0.1', ok));
  await new Promise<void>((ok) => ai.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(gh.address() as AddressInfo).port}`;
  aiBase = `http://127.0.0.1:${(ai.address() as AddressInfo).port}/v1/chat/completions`;
  env = await setupEnv();
  e2 = { ...env, GITHUB_API: base, GITHUB_WEB: base } as Env;
  admin = await login(env, '10.112.0.1');
  await env.DB.prepare("UPDATE devlog_sources SET enabled = 0 WHERE repo IN ('HarrisonCN/Motionary', 'HarrisonCN/sigilrail')").run();
  await env.DB.prepare("INSERT INTO devlog_sources (repo, project, slug_prefix, tags, created_at) VALUES (?, 'Fake Kit', 'fake-kit', '[\"Fake\",\"版本更新\"]', '2026-12-20T01:00:00.000Z')").bind(REPO).run();
});
afterAll(async () => {
  const slugs = ((await env.DB.prepare('SELECT post_slug FROM devlog_releases WHERE repo = ? AND post_slug IS NOT NULL').bind(REPO).all<{ post_slug: string }>()).results ?? []).map((r) => r.post_slug);
  for (const s of [...slugs, 'devlog-fake-kit-1-4-0']) await env.DB.prepare('DELETE FROM posts WHERE slug = ?').bind(s).run();
  await env.DB.prepare('DELETE FROM devlog_releases WHERE repo = ?').bind(REPO).run();
  await env.DB.prepare('DELETE FROM devlog_sources WHERE repo = ?').bind(REPO).run();
  await env.DB.prepare("UPDATE devlog_sources SET enabled = 1 WHERE repo IN ('HarrisonCN/Motionary', 'HarrisonCN/sigilrail')").run();
  gh.close();
  ai.close();
  await disposeEnv();
});

const posts = async () => (await env.DB.prepare("SELECT slug, status, title, category, series, tags, content_md FROM posts WHERE slug LIKE 'devlog-fake-kit-%' ORDER BY slug").all<{ slug: string; status: string; title: string; category: string; series: string; tags: string; content_md: string }>()).results ?? [];

describe('迁移', () => {
  it('种下 Motionary 和 Sigilrail 两个仓库', async () => {
    const rows = (await env.DB.prepare("SELECT repo, project, slug_prefix FROM devlog_sources WHERE repo LIKE 'HarrisonCN/%' ORDER BY repo").all()).results;
    expect(rows).toEqual([
      { repo: 'HarrisonCN/Motionary', project: 'Motionary', slug_prefix: 'motionary' },
      { repo: 'HarrisonCN/sigilrail', project: 'Sigilrail', slug_prefix: 'sigilrail' },
    ]);
  });
});

describe('定时检查', () => {
  it('第一次只记录已有版本（不补草稿），预发布不算', async () => {
    releases = [rel('v1.0.0', '2026-12-01T00:00:00Z'), rel('v1.1.0', '2026-12-05T00:00:00Z'), rel('v1.2.0-rc.1', '2026-12-06T00:00:00Z', { prerelease: true }), rel('v1.2.0', '2026-12-08T00:00:00Z')];
    const r = await syncDevlogs(e2, { force: true });
    const s = r.sources.find((x) => x.repo === REPO)!;
    expect(s).toMatchObject({ checked: true, baseline: 3, drafts: [], error: '' });
    expect(r.sources.some((x) => x.repo === 'HarrisonCN/Motionary')).toBe(false);
    expect(await posts()).toEqual([]);
  });

  it('同一小时内不再请求 GitHub；没有新版本时 304', async () => {
    const h = hits;
    expect(await scheduledDevlog(e2)).toEqual({ checked: 0, drafted: 0, errors: 0 });
    expect(hits).toBe(h);
    const r = await syncDevlogs(e2, { force: true });
    expect(r.sources[0]!.drafts).toEqual([]);
    expect(hits).toBe(h + 1);
  });

  it('新版本 → 一篇草稿（开发日志分类与系列、slug 按版本）；再查不重复；从不发布', async () => {
    releases.push(rel('v1.3.0', '2026-12-19T00:00:00Z'));
    etag = '"r2"';
    const r = await scheduledDevlog(e2, Date.now() + 3600_000);
    expect(r).toEqual({ checked: 1, drafted: 1, errors: 0 });
    const ps = await posts();
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ slug: 'devlog-fake-kit-1-3-0', status: 'draft', title: 'Fake Kit 1.3.0：Codename v1.3.0', category: '开发日志', series: '开发日志' });
    expect(JSON.parse(ps[0]!.tags)).toEqual(['Fake', '版本更新']);
    expect(ps[0]!.content_md).toContain('接在 1.2.0 之后');
    expect(ps[0]!.content_md).toContain('没有不兼容的改动');
    expect(ps[0]!.content_md).toContain('### 新增');
    expect(ps[0]!.content_md).toContain(`/compare/v1.2.0...v1.3.0`);
    // 公开列表里看不到
    const pub = (await J(await call(env, '/api/posts?limit=100'))).posts as { slug: string }[];
    expect(pub.some((p) => p.slug === 'devlog-fake-kit-1-3-0')).toBe(false);
    etag = '"r3"';
    await syncDevlogs(e2, { force: true });
    expect(await posts()).toHaveLength(1);
  });

  it('草稿删掉也不重新生成；slug 被别的文章占用 → 跳过，不覆盖', async () => {
    await env.DB.prepare("DELETE FROM posts WHERE slug = 'devlog-fake-kit-1-3-0'").run();
    etag = '"r4"';
    await syncDevlogs(e2, { force: true });
    expect(await posts()).toEqual([]);
    const made = await A('POST', '/api/admin/posts', { title: '我自己写的 1.4', slug: 'devlog-fake-kit-1-4-0', contentMd: '手写' });
    expect(made.status).toBe(201);
    releases.push(rel('v1.4.0', '2026-12-19T06:00:00Z'));
    etag = '"r5"';
    const r = await syncDevlogs(e2, { force: true });
    expect(r.sources[0]!.drafts).toEqual([expect.objectContaining({ tag: 'v1.4.0', status: 'exists', slug: 'devlog-fake-kit-1-4-0' })]);
    expect((await posts()).find((p) => p.slug === 'devlog-fake-kit-1-4-0')).toMatchObject({ title: '我自己写的 1.4', content_md: '手写' });
  });

  it('一次补发很多版本：每次最多 3 篇，剩下的下次接着生成', async () => {
    for (let i = 5; i <= 9; i++) releases.push(rel(`v1.${i}.0`, `2026-12-19T1${i}:00:00Z`));
    etag = '"r6"';
    let r = await syncDevlogs(e2, { force: true });
    expect(r.sources[0]!.drafts.map((d) => d.tag)).toEqual(['v1.5.0', 'v1.6.0', 'v1.7.0']);
    r = await syncDevlogs(e2, { force: true });
    expect(r.sources[0]!.drafts.map((d) => d.tag)).toEqual(['v1.8.0', 'v1.9.0']);
    expect((await posts()).filter((p) => p.status === 'draft').map((p) => p.slug)).toEqual(['devlog-fake-kit-1-4-0', 'devlog-fake-kit-1-5-0', 'devlog-fake-kit-1-6-0', 'devlog-fake-kit-1-7-0', 'devlog-fake-kit-1-8-0', 'devlog-fake-kit-1-9-0']);
  });

  it('GitHub 出错只记在这个仓库上，定时任务不报失败', async () => {
    const down = { ...env, GITHUB_API: 'http://127.0.0.1:1', GITHUB_WEB: 'http://127.0.0.1:1' } as Env;
    const r = await scheduledDevlog(down, Date.now() + 7200_000);
    expect(r).toMatchObject({ checked: 1, drafted: 0, errors: 1 });
    const s = await env.DB.prepare('SELECT last_error FROM devlog_sources WHERE repo = ?').bind(REPO).first<{ last_error: string }>();
    expect(s!.last_error).not.toBe('');
  });
});

describe('AI 正文（可选）', () => {
  it('配了 AI：正文用模型写的中文，标题和链接不变；输出不合格退回模板', async () => {
    const withAi = { ...e2, AI_PROVIDER: 'openai-compatible', AI_API_URL: aiBase, AI_API_KEY: 'test-key' } as Env;
    aiReply = `## 这一版做了什么\n\n${'这一版加了一个新的小组件，修了一个问题。'.repeat(8)}\n\n## 接下来\n\n${'先把文档补齐，再看大家的反馈。'.repeat(4)}`;
    releases.push(rel('v1.10.0', '2026-12-19T20:00:00Z'));
    etag = '"r7"';
    let r = await syncDevlogs(withAi, { force: true });
    expect(r.sources[0]!.drafts).toEqual([expect.objectContaining({ tag: 'v1.10.0', status: 'drafted', mode: 'ai' })]);
    let p = (await posts()).find((x) => x.slug === 'devlog-fake-kit-1-10-0')!;
    expect(p.content_md.startsWith('## 这一版做了什么')).toBe(true);
    expect(p.content_md).toContain('## 链接');
    aiReply = '<script>alert(1)</script> too short';
    releases.push(rel('v1.11.0', '2026-12-19T21:00:00Z'));
    etag = '"r8"';
    r = await syncDevlogs(withAi, { force: true });
    expect(r.sources[0]!.drafts).toEqual([expect.objectContaining({ tag: 'v1.11.0', mode: 'template' })]);
    p = (await posts()).find((x) => x.slug === 'devlog-fake-kit-1-11-0')!;
    expect(p.content_md).not.toContain('<script');
  });
});

describe('后台接口与 MCP 工具', () => {
  it('未登录 401；状态里有待审草稿数和每个版本的草稿状态', async () => {
    expect((await call(e2, '/api/admin/devlog')).status).toBe(401);
    const s = await J(await A('GET', '/api/admin/devlog'));
    expect(s.sources.find((x: any) => x.repo === REPO)).toMatchObject({ project: 'Fake Kit', enabled: true });
    expect(s.pending).toBeGreaterThanOrEqual(7);
    expect(s.releases.find((x: any) => x.tag === 'v1.3.0')).toMatchObject({ status: 'drafted', post: 'deleted' });
    expect(s.releases.find((x: any) => x.tag === 'v1.0.0')).toMatchObject({ status: 'baseline', post: null });
    expect(s.ai).toBe(false);
  });

  it('手动为旧版本生成草稿；已有草稿时返回它而不是再生成一篇', async () => {
    const r1 = await J(await A('POST', '/api/admin/devlog/draft', { repo: REPO, tag: 'v1.1.0' }));
    expect(r1).toMatchObject({ tag: 'v1.1.0', status: 'drafted', slug: 'devlog-fake-kit-1-1-0', existing: false });
    expect((await posts()).find((p) => p.slug === 'devlog-fake-kit-1-1-0')!.content_md).toContain('接在 1.0.0 之后');
    const r2 = await J(await A('POST', '/api/admin/devlog/draft', { repo: REPO, tag: 'v1.1.0' }));
    expect(r2).toMatchObject({ slug: 'devlog-fake-kit-1-1-0', existing: true });
    expect((await A('POST', '/api/admin/devlog/draft', { repo: REPO, tag: 'v1.2.0-rc.1' })).status).toBe(400);
    expect((await A('POST', '/api/admin/devlog/draft', { repo: 'someone/else' })).status).toBe(404);
    expect((await A('POST', '/api/admin/devlog/draft', { repo: 'not a repo' })).status).toBe(400);
  });

  it('MCP：list_devlog_releases / draft_devlog（最新版已有草稿 → 返回它）/ sync_devlogs；草稿仍未发布', async () => {
    const l = await tool(e2, 'list_devlog_releases');
    expect(l.isError).toBe(false);
    expect(l.structuredContent.sources.some((s: any) => s.repo === REPO)).toBe(true);
    const d = await tool(e2, 'draft_devlog', { repo: REPO });
    expect(d.structuredContent).toMatchObject({ tag: 'v1.11.0', existing: true });
    expect((await tool(e2, 'sync_devlogs')).isError).toBe(false);
    expect((await posts()).every((p) => p.status === 'draft')).toBe(true);
  });
});

describe('1.112.1 GitHub API 限流时改读订阅源', () => {
  const html = (tag: string) => `<p>Release: builds on the last one. Nothing breaking: <code>&lt;html data-mo-era="17"&gt;</code> still works.</p>\n<div class="markdown-heading"><h3 class="heading-element">Added</h3><a id="user-content-added" class="anchor" href="#added"><svg class="octicon"><path d="M0"></path></svg></a></div>\n<ul>\n<li><code>&lt;mo-feed-${tag.replace(/\W/g, '')}&gt;</code> a widget, see <a href="https://github.com/${REPO}/pull/9">#9</a>.</li>\n<li>Second &amp; last.</li>\n</ul>\n<h3>Fixed</h3>\n<ul>\n<li>A bug.</li>\n</ul>`;
  it('API 回 403 限流 → 读 releases.atom 照样生成草稿（中文开头、组件、小节、对比链接），来源不记错误', async () => {
    apiLimited = true;
    releases.push(rel('v1.12.0', '2026-12-22T13:00:00Z', { html: html('v1.12.0'), name: 'Fake Kit 1.12.0 — Post office' }));
    const r = await syncDevlogs(e2, { force: true });
    const s = r.sources.find((x) => x.repo === REPO)!;
    expect(s).toMatchObject({ checked: true, error: '', via: 'feed' });
    expect(s.drafts).toEqual([expect.objectContaining({ tag: 'v1.12.0', status: 'drafted', slug: 'devlog-fake-kit-1-12-0' })]);
    const p = (await posts()).find((x) => x.slug === 'devlog-fake-kit-1-12-0')!;
    expect(p).toMatchObject({ status: 'draft', title: 'Fake Kit 1.12.0：Post office', category: '开发日志' });
    expect(p.content_md).toContain('接在 1.11.0 之后');
    expect(p.content_md).toContain('没有不兼容的改动');
    expect(p.content_md).toContain('`<mo-feed-v1120>`');
    expect(p.content_md).toContain('### 新增');
    expect(p.content_md).toContain('### 修复');
    expect(p.content_md).toContain('[#9](https://github.com/fake-owner/fake-kit/pull/9)');
    expect(p.content_md).toContain('Second & last.');
    expect(p.content_md).not.toMatch(/<svg|<code|&lt;|\]\(#added\)/);
    expect(p.content_md).toContain('/compare/v1.11.0...v1.12.0');
    const st = await env.DB.prepare('SELECT last_error FROM devlog_sources WHERE repo = ?').bind(REPO).first<{ last_error: string }>();
    expect(st!.last_error).toBe('');
    // 再查不重复
    expect((await syncDevlogs(e2, { force: true })).sources[0]!.drafts).toEqual([]);
  });
  it('订阅源里的预发布标签照样跳过', async () => {
    releases.push(rel('v1.13.0-rc.1', '2026-12-22T14:00:00Z', { prerelease: true, html: html('rc') }));
    expect((await syncDevlogs(e2, { force: true })).sources[0]!.drafts).toEqual([]);
  });
  it('手动生成也能走订阅源', async () => {
    const r = await J(await A('POST', '/api/admin/devlog/draft', { repo: REPO, tag: 'v1.12.0' }));
    expect(r).toMatchObject({ slug: 'devlog-fake-kit-1-12-0', existing: true });
    await env.DB.prepare("DELETE FROM posts WHERE slug = 'devlog-fake-kit-1-12-0'").run();
    const r2 = await J(await A('POST', '/api/admin/devlog/draft', { repo: REPO }));
    expect(r2).toMatchObject({ tag: 'v1.12.0', status: 'drafted', existing: false });
  });
  it('API 和订阅源都不通 → 记下两边的原因，定时任务不报失败', async () => {
    feedDown = true;
    const r = await syncDevlogs(e2, { force: true });
    expect(r.sources[0]!.error).toContain('GitHub 限流了');
    expect(r.sources[0]!.error).toContain('订阅源');
    feedDown = false;
    apiLimited = false;
  });
});
