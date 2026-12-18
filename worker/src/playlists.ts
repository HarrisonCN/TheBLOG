/**
 * L102 / v1.102.0 歌单（Worker）：
 * GET /api/playlists（已发布的歌单摘要，键 mixes）· GET /api/playlists/:slug·
 * GET /api/admin/playlists（含草稿）· GET / PUT / DELETE /api/admin/playlists/:slug（站长；PUT 整份写入，playlists-core.validateItem 校验）。
 * 存储：D1 playlists（迁移 0082_playlists.sql）；公开接口只给已发布，草稿只有站长接口看得到。
 */
import type { Env } from './env';
import { HttpError, json } from './http';
import { isPublic, sortItems, summarize, validateItem, type Item } from '@blog/core/playlists-core';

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
  if (path === '/api/playlists') {
    const { results } = await env.DB.prepare("SELECT slug, data FROM playlists WHERE status = 'published' LIMIT 1000").all<Row>();
    return json({ mixes: sortItems(results.map(parse).filter(isPublic)).map(summarize) }, { headers: PUBLIC_CACHE });
  }
  const m = /^\/api\/playlists\/([a-z0-9-]{1,60})$/.exec(path);
  if (m) {
    const r = await env.DB.prepare("SELECT slug, data FROM playlists WHERE slug = ? AND status = 'published'").bind(m[1]!).first<Row>();
    const it = r ? parse(r) : null;
    if (!it || !isPublic(it)) throw notFound();
    return json({ mix: it }, { headers: PUBLIC_CACHE });
  }
  if (path.startsWith('/api/playlists/')) throw notFound();
  return null;
}

export async function routeAdmin(req: Request, env: Env, sub: string, body: () => Promise<unknown>): Promise<Response | null> {
  const m = req.method;
  const ok = (d: unknown) => json(d, { headers: NO_STORE });
  if (sub === '/playlists') {
    if (m !== 'GET') return null;
    const { results } = await env.DB.prepare('SELECT slug, data FROM playlists LIMIT 2000').all<Row>();
    return ok({ mixes: sortItems(results.map(parse)).map(summarize) });
  }
  const mt = /^\/playlists\/([a-z0-9-]{1,60})$/.exec(sub);
  if (!mt) return null;
  const slug = mt[1]!;
  if (m === 'GET') {
    const r = await env.DB.prepare('SELECT slug, data FROM playlists WHERE slug = ?').bind(slug).first<Row>();
    if (!r) throw notFound();
    return ok({ mix: parse(r) });
  }
  if (m === 'PUT') {
    const { results } = await env.DB.prepare('SELECT slug FROM playlists WHERE slug != ?').bind(slug).all<{ slug: string }>();
    const v = validateItem(await body(), results.map((r) => r.slug));
    if (!v.item) throw new HttpError(400, 'validation_error', '参数校验失败', {}, v.issues);
    const it = v.item;
    if (it.slug !== slug) throw new HttpError(400, 'validation_error', '参数校验失败', {}, [{ path: 'slug', message: '地址与网址不一致' }]);
    await env.DB.prepare(
      'INSERT INTO playlists (slug, title, date, status, data, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, date = excluded.date, status = excluded.status, data = excluded.data, updated_at = excluded.updated_at',
    )
      .bind(slug, it.title, it.date, it.status, JSON.stringify(it), new Date().toISOString())
      .run();
    return ok({ mix: it });
  }
  if (m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM playlists WHERE slug = ?').bind(slug).run();
    if (!r.meta.changes) throw notFound();
    return ok({ ok: true });
  }
  return null;
}
