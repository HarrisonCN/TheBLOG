/**
 * L79 / v1.79.0 时间胶囊（Worker）：
 * GET /api/capsule（已发布摘要）· GET /api/capsule/:slug（已发布全文）·
 * GET /api/admin/capsule（含草稿）· GET / PUT / DELETE /api/admin/capsule/:slug（站长；PUT 整份写入，capsule-core.validateItem 校验）。
 * 存储：D1 capsule（迁移 0062_capsule.sql）。
 */
import type { Env } from './env';
import { HttpError, json } from './http';
import { publicItem, sortItems, summarize, validateItem, type Item } from '@blog/core/capsule-core';

const PUBLIC_CACHE = { 'cache-control': 'public, max-age=30, s-maxage=60' };
const NO_STORE = { 'cache-control': 'no-store' };
interface Row {
  slug: string;
  data: string;
}
const parse = (r: Row): Item => JSON.parse(r.data) as Item;
const notFound = () => new HttpError(404, 'not_found', '内容不存在');

export async function routePublic(req: Request, env: Env, path: string): Promise<Response | null> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  if (path === '/api/capsule') {
    const { results } = await env.DB.prepare("SELECT slug, data FROM capsule WHERE status = 'published' LIMIT 1000").all<Row>();
    const now = Date.now();
    return json({ capsules: sortItems(results.map(parse)).map((x) => summarize(x, now)) }, { headers: PUBLIC_CACHE });
  }
  const m = /^\/api\/capsule\/([a-z0-9-]{1,60})$/.exec(path);
  if (m) {
    const r = await env.DB.prepare("SELECT slug, data FROM capsule WHERE slug = ? AND status = 'published'").bind(m[1]!).first<Row>();
    if (!r) throw notFound();
    // 没到开启时间的信，正文不出 Worker：只给封面和开启时间
    return json({ capsule: publicItem(parse(r), Date.now()) }, { headers: PUBLIC_CACHE });
  }
  if (path.startsWith('/api/capsule/')) throw notFound();
  return null;
}

export async function routeAdmin(req: Request, env: Env, sub: string, body: () => Promise<unknown>): Promise<Response | null> {
  const m = req.method;
  const ok = (d: unknown) => json(d, { headers: NO_STORE });
  if (sub === '/capsule') {
    if (m !== 'GET') return null;
    const { results } = await env.DB.prepare('SELECT slug, data FROM capsule LIMIT 2000').all<Row>();
    const now = Date.now();
    return ok({ capsules: sortItems(results.map(parse)).map((x) => summarize(x, now)) });
  }
  const mt = /^\/capsule\/([a-z0-9-]{1,60})$/.exec(sub);
  if (!mt) return null;
  const slug = mt[1]!;
  if (m === 'GET') {
    const r = await env.DB.prepare('SELECT slug, data FROM capsule WHERE slug = ?').bind(slug).first<Row>();
    if (!r) throw notFound();
    return ok({ capsule: parse(r) });
  }
  if (m === 'PUT') {
    const { results } = await env.DB.prepare('SELECT slug FROM capsule WHERE slug != ?').bind(slug).all<{ slug: string }>();
    const v = validateItem(await body(), results.map((r) => r.slug));
    if (!v.item) throw new HttpError(400, 'validation_error', '参数校验失败', {}, v.issues);
    const it = v.item;
    if (it.slug !== slug) throw new HttpError(400, 'validation_error', '参数校验失败', {}, [{ path: 'slug', message: '地址与网址不一致' }]);
    await env.DB.prepare(
      'INSERT INTO capsule (slug, title, date, status, data, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, date = excluded.date, status = excluded.status, data = excluded.data, updated_at = excluded.updated_at',
    )
      .bind(slug, it.title, it.date, it.status, JSON.stringify(it), new Date().toISOString())
      .run();
    return ok({ capsule: it });
  }
  if (m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM capsule WHERE slug = ?').bind(slug).run();
    if (!r.meta.changes) throw notFound();
    return ok({ ok: true });
  }
  return null;
}
