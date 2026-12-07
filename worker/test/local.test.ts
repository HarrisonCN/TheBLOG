// L76 同城与校园：Worker 与前端共用 local-core 与 content-kit（逐字相同）；GET /api/local(/:slug) 只给已发布（日期倒序）；
// 站长 PUT / DELETE /api/admin/local/:slug（字段表校验 + 本栏目规则：地名必须带「虚构」、编号唯一、地址一致），GET /api/admin/local 含草稿。
// D1 迁移 0059_local.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.68.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, status = 'published') => ({ ...structuredClone({
  "slug": "lakeside-city",
  "title": "湖滨市",
  "summary": "虚构的湖畔城市：骑行路线、市集和老房子。",
  "fictional": true,
  "date": "2026-10-28",
  "status": "published",
  "kind": "city",
  "place": "湖滨市（虚构）",
  "posts": [
    {
      "id": "p1",
      "author": "云朵",
      "day": "2026-11-27",
      "tag": "share",
      "text": "环湖骑行一圈约一小时，北岸那段最好看，建议逆时针骑。"
    },
    {
      "id": "p2",
      "author": "小棠",
      "day": "2026-11-20",
      "tag": "event",
      "text": "周日上午湖边市集，手作和旧物为主，十点开始。"
    }
  ],
  "recs": [
    {
      "id": "r1",
      "name": "北岸骑行道",
      "cat": "walk",
      "note": "风景好，周末有人租车。",
      "votes": 150
    },
    {
      "id": "r2",
      "name": "周日湖边市集",
      "cat": "eat",
      "note": "小吃和手作都有，别空腹去。",
      "votes": 73
    }
  ]
}), slug, date, status, summary: '简介 & <b>' });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/local/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/local', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/local'))).boards).toEqual([]);
    expect((await call(env, '/api/local/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、真实地名 400、编号重复 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/local/w-a', { method: 'PUT', body: mk('w-a', '2026-10-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', { ...mk('w-a', '2026-10-01'), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('w-a', { ...mk('w-a', '2026-10-01'), place: '某真实城市' });
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('place');
    const m = mk('w-a', '2026-10-01');
    const r3 = await put('w-a', { ...m, recs: [m.recs[0], m.recs[0]] });
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('recs.1.id');
    expect((await put('w-a', mk('w-b', '2026-10-01'))).status).toBe(400);
  });
  it('发布 / 草稿：日期倒序；后台含草稿；全文原样（转义交给页面）；摘要带数量', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'))).status).toBe(200);
    expect((await put('w-b', mk('w-b', '2026-10-05'))).status).toBe(200);
    expect((await put('w-c', mk('w-c', '2026-10-09', 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/local'));
    expect(l.boards.map((x: any) => x.slug)).toEqual(['w-b', 'w-a']);
    expect(l.boards[0]).toMatchObject({ kind: 'city', place: '湖滨市（虚构）', posts: 2, recs: 2, latest: '2026-11-27' });
    expect((await call(env, '/api/local/w-c')).status).toBe(404);
    expect((await J(await call(env, '/api/local/w-a'))).board).toMatchObject({ summary: '简介 & <b>', fictional: true });
    const a = await J(await call(env, '/api/admin/local', { cookie: admin.cookie }));
    expect(a.boards.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-c:draft', 'w-b:published', 'w-a:published']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/local/w-a', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/local/w-a')).status).toBe(404);
  });
});
