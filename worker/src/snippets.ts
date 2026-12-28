/**
 * L114 / v1.114.0 代码片段（Worker）：
 * GET /api/snippets（已发布的代码片段摘要，键 snips）· GET /api/snippets/:slug·
 * GET /api/admin/snippets（含草稿）· GET / PUT / DELETE /api/admin/snippets/:slug（站长；PUT 整份写入，snippets-core.validateItem 校验）。
 * 存储：D1 snippets（迁移 0092_snippets.sql）；公开接口只给已发布，草稿只有站长接口看得到。
 */
import type { Env } from './env';
import { HttpError, json } from './http';
import { isPublic, sortItems, summarize, validateItem, type Item } from '@blog/core/snippets-core';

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
  if (path === '/api/snippets') {
    const { results } = await env.DB.prepare("SELECT slug, data FROM snippets WHERE status = 'published' LIMIT 1000").all<Row>();
    return json({ snips: sortItems(results.map(parse).filter(isPublic)).map(summarize) }, { headers: PUBLIC_CACHE });
  }
  const m = /^\/api\/snippets\/([a-z0-9-]{1,60})$/.exec(path);
  if (m) {
    const r = await env.DB.prepare("SELECT slug, data FROM snippets WHERE slug = ? AND status = 'published'").bind(m[1]!).first<Row>();
    const it = r ? parse(r) : null;
    if (!it || !isPublic(it)) throw notFound();
    return json({ snip: it }, { headers: PUBLIC_CACHE });
  }
  if (path.startsWith('/api/snippets/')) throw notFound();
  return null;
}

export async function routeAdmin(req: Request, env: Env, sub: string, body: () => Promise<unknown>): Promise<Response | null> {
  const m = req.method;
  const ok = (d: unknown) => json(d, { headers: NO_STORE });
  if (sub === '/snippets') {
    if (m !== 'GET') return null;
    const { results } = await env.DB.prepare('SELECT slug, data FROM snippets LIMIT 2000').all<Row>();
    return ok({ snips: sortItems(results.map(parse)).map(summarize) });
  }
  const mt = /^\/snippets\/([a-z0-9-]{1,60})$/.exec(sub);
  if (!mt) return null;
  const slug = mt[1]!;
  if (m === 'GET') {
    const r = await env.DB.prepare('SELECT slug, data FROM snippets WHERE slug = ?').bind(slug).first<Row>();
    if (!r) throw notFound();
    return ok({ snip: parse(r) });
  }
  if (m === 'PUT') {
    const { results } = await env.DB.prepare('SELECT slug FROM snippets WHERE slug != ?').bind(slug).all<{ slug: string }>();
    const v = validateItem(await body(), results.map((r) => r.slug));
    if (!v.item) throw new HttpError(400, 'validation_error', '参数校验失败', {}, v.issues);
    const it = v.item;
    if (it.slug !== slug) throw new HttpError(400, 'validation_error', '参数校验失败', {}, [{ path: 'slug', message: '地址与网址不一致' }]);
    await env.DB.prepare(
      'INSERT INTO snippets (slug, title, date, status, data, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, date = excluded.date, status = excluded.status, data = excluded.data, updated_at = excluded.updated_at',
    )
      .bind(slug, it.title, it.date, it.status, JSON.stringify(it), new Date().toISOString())
      .run();
    return ok({ snip: it });
  }
  if (m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM snippets WHERE slug = ?').bind(slug).run();
    if (!r.meta.changes) throw notFound();
    return ok({ ok: true });
  }
  return null;
}
