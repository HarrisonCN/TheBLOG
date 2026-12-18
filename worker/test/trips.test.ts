// L103 小账：Worker 与前端共用 trips-core 与 content-kit；GET /api/trips(/:slug) 只给已发布（发布日期倒序），摘要有天数 / 花费条数 / 最近一天、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/trips/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0083_trips.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.103.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const day = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', spot: '老街早市（虚构）', spend: '免费，风很大', warn: '提前订票更便宜。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一份小账',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  dest: '周末短途',
  stay: '青年旅舍',
  category: 'city',
  budget: 'normal',
  ride: 'car',
  intro: '写下这次旅行想讲什么。',
  fit: '适合短途的人。',
  legs: [day(), day({ date: '2026-10-20', spot: '海边步道（虚构）', spend: '车票 46 元' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/trips/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/trips', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/trips'))).journeys).toEqual([]);
    expect((await call(env, '/api/trips/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有行程 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/trips/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { legs: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('legs');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { legs: [day({ date: '2026-11-01' }), day()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('legs.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有天数 / 花费条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { budget: 'thrifty' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/trips'));
    expect(l.journeys.map((x: any) => `${x.slug}:${x.budget}:${x.legs}/${x.spends}:${x.last}`)).toEqual(['s-two:thrifty:2/2:2026-10-20', 's-one:normal:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/trips/s-one'));
    expect(one.journey).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.journey.legs).toHaveLength(2);
    expect((await call(env, '/api/trips/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/trips', { cookie: admin.cookie }));
    expect(a.journeys.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/trips/s-draft', { cookie: admin.cookie }))).journey.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/trips/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/trips/s-one')).status).toBe(404);
  });
});
