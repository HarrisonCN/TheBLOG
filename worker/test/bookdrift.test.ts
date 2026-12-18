// L96 图书漂流：Worker 与前端共用 bookdrift-core 与 content-kit；GET /api/bookdrifts(/:slug) 只给已发布（发布日期倒序），摘要有站数 / 城市数 / 现在在哪、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/bookdrifts/:slug（字段表校验 + 漂流日期不倒退 + 地址一致）。
// D1 迁移 0076_bookdrift.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.96.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const hop = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', city: '北京', holder: '松子', note: '第一站。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一本书',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  book: '小王子',
  bookAuthor: '圣埃克苏佩里',
  genre: 'novel',
  mode: 'relay',
  condition: 'good',
  intro: '在扉页画了狐狸。',
  rules: '两周内寄出。',
  hops: [hop(), hop({ date: '2026-10-20', city: '天津' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/bookdrifts/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/bookdrifts', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/bookdrifts'))).drifts).toEqual([]);
    expect((await call(env, '/api/bookdrifts/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有漂流记录 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/bookdrifts/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { hops: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('hops');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { hops: [hop({ date: '2026-11-01' }), hop()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('hops.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有站数 / 城市数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { mode: 'give' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/bookdrifts'));
    expect(l.drifts.map((x: any) => `${x.slug}:${x.mode}:${x.hops}/${x.cities}:${x.now}`)).toEqual(['s-two:give:2/2:天津', 's-one:relay:2/2:天津']);
    expect(JSON.stringify(l)).not.toContain('狐狸');
    const one = await J(await call(env, '/api/bookdrifts/s-one'));
    expect(one.drift).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.drift.hops).toHaveLength(2);
    expect((await call(env, '/api/bookdrifts/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/bookdrifts', { cookie: admin.cookie }));
    expect(a.drifts.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/bookdrifts/s-draft', { cookie: admin.cookie }))).drift.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/bookdrifts/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/bookdrifts/s-one')).status).toBe(404);
  });
});
