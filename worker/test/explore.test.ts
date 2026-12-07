// L80 社区导航：Worker 与前端共用 explore-core 与 content-kit；GET /api/explore(/:slug) 只给已发布（日期倒序）；
// 站长 PUT / DELETE /api/admin/explore/:slug（字段表校验 + 本栏目规则：站点编号不重复、3–8 站、栏目入口必须已登记且不重复、地址一致），GET /api/admin/explore 含草稿。
// D1 迁移 0063_explore.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.72.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, status = 'published') => ({ ...structuredClone({
  "slug": "daily-rituals",
  "title": "每天一点小仪式",
  "summary": "虚构示例：每天花二十分钟，给生活留一点缝隙。",
  "fictional": true,
  "date": "2026-12-05",
  "status": "published",
  "interest": "life",
  "minutes": 20,
  "stops": [
    {
      "id": "s1",
      "path": "/prompts/",
      "why": "先回答今天的一问。"
    },
    {
      "id": "s2",
      "path": "/habits/",
      "why": "给自己挑一个小习惯来打卡。"
    },
    {
      "id": "s3",
      "path": "/life/",
      "why": "读一篇别人的生活记录。"
    },
    {
      "id": "s4",
      "path": "/lists/",
      "why": "收藏一份喜欢的清单。"
    }
  ]
}), slug, date, status, summary: '简介 & <b>' });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/explore/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/explore', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/explore'))).routes).toEqual([]);
    expect((await call(env, '/api/explore/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、栏目入口未登记 400、入口重复 400、站点编号重复 400、少于 3 站 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/explore/w-a', { method: 'PUT', body: mk('w-a', '2026-10-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', { ...mk('w-a', '2026-10-01'), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const m = mk('w-a', '2026-10-01');
    const r2 = await put('w-a', { ...m, stops: [m.stops[0], m.stops[1], { ...m.stops[2]!, path: '/nope/' }] });
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('stops.2.path');
    const r3 = await put('w-a', { ...m, stops: [m.stops[0], m.stops[1], { ...m.stops[2]!, path: m.stops[0]!.path }] });
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('stops.2.path');
    const r4 = await put('w-a', { ...m, stops: [m.stops[0], m.stops[1], { ...m.stops[2]!, id: m.stops[0]!.id }] });
    expect(r4.status).toBe(400);
    expect(JSON.stringify(await J(r4))).toContain('stops.2.id');
    const r5 = await put('w-a', { ...m, stops: m.stops.slice(0, 2) });
    expect(r5.status).toBe(400);
    expect((await put('w-a', mk('w-b', '2026-10-01'))).status).toBe(400);
  });
  it('发布 / 草稿：日期倒序；后台含草稿；全文原样（转义交给页面）；摘要带站数与第一站', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'))).status).toBe(200);
    expect((await put('w-b', mk('w-b', '2026-10-05'))).status).toBe(200);
    expect((await put('w-c', mk('w-c', '2026-10-09', 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/explore'));
    expect(l.routes.map((x: any) => x.slug)).toEqual(['w-b', 'w-a']);
    expect(l.routes[0]).toMatchObject({ interest: 'life', minutes: 20, stops: 4, first: '每日一问' });
    expect((await call(env, '/api/explore/w-c')).status).toBe(404);
    expect((await J(await call(env, '/api/explore/w-a'))).route).toMatchObject({ summary: '简介 & <b>', fictional: true });
    const a = await J(await call(env, '/api/admin/explore', { cookie: admin.cookie }));
    expect(a.routes.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-c:draft', 'w-b:published', 'w-a:published']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/explore/w-a', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/explore/w-a')).status).toBe(404);
  });
});
