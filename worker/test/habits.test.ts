// L74 习惯打卡：Worker 与前端共用 habits-core 与 content-kit；GET /api/habits(/:slug) 只给已发布（日期倒序）；
// 站长 PUT / DELETE /api/admin/habits/:slug（字段表校验 + 本栏目规则、地址一致），GET /api/admin/habits 含草稿。
// D1 迁移 0057_habits.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.66.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, status = 'published') => ({ ...structuredClone({
  "slug": "morning-walk",
  "title": "21 天晨走",
  "summary": "每天早上出门走 20 分钟，不看手机，21 天养成习惯。",
  "fictional": true,
  "date": "2026-11-14",
  "status": "published",
  "start": "2026-11-16",
  "days": 21,
  "rule": "每天早上出门走满 20 分钟，回来后在这里打卡。",
  "makeupLimit": 2,
  "makeupWindow": 2,
  "tips": [
    "前三天只求出门，不追求走多远。",
    "天气不好就在楼道或商场里走，同样算数。",
    "约一个邻居一起走，更容易坚持。"
  ],
  "members": [
    {
      "name": "阿禾",
      "dates": [
        "2026-11-16",
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
        "2026-11-20",
        "2026-11-23",
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06"
      ]
    },
    {
      "name": "小满",
      "dates": [
        "2026-11-16",
        "2026-11-17",
        "2026-11-19",
        "2026-11-20",
        "2026-11-21",
        "2026-11-22",
        "2026-11-23",
        "2026-11-24",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06"
      ]
    },
    {
      "name": "夏至",
      "dates": [
        "2026-11-16",
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
        "2026-11-20",
        "2026-11-21",
        "2026-11-22",
        "2026-11-23",
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29"
      ]
    },
    {
      "name": "木木",
      "dates": [
        "2026-11-24",
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06"
      ]
    }
  ]
}), slug, date, status, summary: '简介 & <b>' });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/habits/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/habits', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/habits'))).habits).toEqual([]);
    expect((await call(env, '/api/habits/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、本栏目规则 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/habits/w-a', { method: 'PUT', body: mk('w-a', '2026-10-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', { ...mk('w-a', '2026-10-01'), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('w-a', { ...mk('w-a', '2026-10-01'), makeupLimit: 0, makeupWindow: 2 });
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('makeupWindow');
    const r3 = await put('w-a', { ...mk('w-a', '2026-10-01'), members: [{ name: '甲', dates: ['2027-01-01'] }] });
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('members.0.dates.0');
    expect((await put('w-a', mk('w-b', '2026-10-01'))).status).toBe(400);
  });
  it('发布 / 草稿：日期倒序；后台含草稿；全文原样（转义交给页面）', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'))).status).toBe(200);
    expect((await put('w-b', mk('w-b', '2026-10-05'))).status).toBe(200);
    expect((await put('w-c', mk('w-c', '2026-10-09', 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/habits'));
    expect(l.habits.map((x: any) => x.slug)).toEqual(['w-b', 'w-a']);
    expect(l.habits[0]).toMatchObject({ days: 21, members: 4, makeupLimit: 2 });
    expect((await call(env, '/api/habits/w-c')).status).toBe(404);
    expect((await J(await call(env, '/api/habits/w-a'))).habit).toMatchObject({ summary: '简介 & <b>', fictional: true });
    const a = await J(await call(env, '/api/admin/habits', { cookie: admin.cookie }));
    expect(a.habits.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-c:draft', 'w-b:published', 'w-a:published']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/habits/w-a', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/habits/w-a')).status).toBe(404);
  });
});
