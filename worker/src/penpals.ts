/**
 * L82 / v1.82.0 笔友信（Worker）：
 * GET /api/penpals（公开信箱里已发布的信，摘要）· GET /api/penpals/:slug（在途的信不给正文）·
 * GET /api/admin/penpals（含草稿与私信）· GET / PUT / DELETE /api/admin/penpals/:slug（站长；PUT 整份写入，penpals-core.validateItem 校验）。
 * 存储：D1 penpals（迁移 0064_penpals.sql）；公开接口只给「已发布 + 公开信箱」，私信永远不出公开接口。
 */
import type { Env } from './env';
import { HttpError, json } from './http';
import { isPublic, publicItem, sortItems, summarize, validateItem, type Item } from '@blog/core/penpals-core';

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
  if (path === '/api/penpals') {
    const { results } = await env.DB.prepare("SELECT slug, data FROM penpals WHERE status = 'published' LIMIT 1000").all<Row>();
    const now = Date.now();
    return json({ letters: sortItems(results.map(parse).filter(isPublic)).map((x) => summarize(x, now)) }, { headers: PUBLIC_CACHE });
  }
  const m = /^\/api\/penpals\/([a-z0-9-]{1,60})$/.exec(path);
  if (m) {
    const r = await env.DB.prepare("SELECT slug, data FROM penpals WHERE slug = ? AND status = 'published'").bind(m[1]!).first<Row>();
    const it = r ? parse(r) : null;
    // 私信和公开信箱分开：私信在公开接口里就是不存在
    if (!it || !isPublic(it)) throw notFound();
    // 还在路上的信，正文不出 Worker：只给寄出地、收信地和预计送达
    return json({ letter: publicItem(it, Date.now()) }, { headers: PUBLIC_CACHE });
  }
  if (path.startsWith('/api/penpals/')) throw notFound();
  return null;
}

export async function routeAdmin(req: Request, env: Env, sub: string, body: () => Promise<unknown>): Promise<Response | null> {
  const m = req.method;
  const ok = (d: unknown) => json(d, { headers: NO_STORE });
  if (sub === '/penpals') {
    if (m !== 'GET') return null;
    const { results } = await env.DB.prepare('SELECT slug, data FROM penpals LIMIT 2000').all<Row>();
    const now = Date.now();
    return ok({ letters: sortItems(results.map(parse)).map((x) => ({ ...summarize(x, now), box: x.box })) });
  }
  const mt = /^\/penpals\/([a-z0-9-]{1,60})$/.exec(sub);
  if (!mt) return null;
  const slug = mt[1]!;
  if (m === 'GET') {
    const r = await env.DB.prepare('SELECT slug, data FROM penpals WHERE slug = ?').bind(slug).first<Row>();
    if (!r) throw notFound();
    return ok({ letter: parse(r) });
  }
  if (m === 'PUT') {
    const { results } = await env.DB.prepare('SELECT slug FROM penpals WHERE slug != ?').bind(slug).all<{ slug: string }>();
    const v = validateItem(await body(), results.map((r) => r.slug));
    if (!v.item) throw new HttpError(400, 'validation_error', '参数校验失败', {}, v.issues);
    const it = v.item;
    if (it.slug !== slug) throw new HttpError(400, 'validation_error', '参数校验失败', {}, [{ path: 'slug', message: '地址与网址不一致' }]);
    await env.DB.prepare(
      'INSERT INTO penpals (slug, title, date, status, box, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, date = excluded.date, status = excluded.status, box = excluded.box, data = excluded.data, updated_at = excluded.updated_at',
    )
      .bind(slug, it.title, it.date, it.status, it.box, JSON.stringify(it), new Date().toISOString())
      .run();
    return ok({ letter: it });
  }
  if (m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM penpals WHERE slug = ?').bind(slug).run();
    if (!r.meta.changes) throw notFound();
    return ok({ ok: true });
  }
  return null;
}
