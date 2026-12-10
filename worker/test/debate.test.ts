// L88 正反方辩论：Worker 与前端共用 debate-core 与 content-kit；GET /api/debates(/:slug) 只给已发布（发布日期倒序），摘要有正反方发言数没有发言、详情有发言；
// 草稿只有后台；站长 PUT / DELETE /api/admin/debates/:slug（字段表校验 + 正反方各至少一条 + 地址一致）。
// D1 迁移 0070_debate.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.88.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '手写还是打字',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  topic: 'study',
  motion: '手写比打字好',
  intro: '背景。',
  posts: [
    { side: 'pro', name: '夏至', text: '理由一。', date: '2026-12-01', agree: 3 },
    { side: 'con', name: '北辰', text: '理由二。', date: '2026-12-02', agree: 5 },
  ],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/debates/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/debates', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/debates'))).debates).toEqual([]);
    expect((await call(env, '/api/debates/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、只有一方 400、立场不合法 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/debates/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const one = { side: 'pro', name: 'a', text: 'b', date: '2026-12-01', agree: 1 };
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { posts: [one, one] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('posts');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { posts: [{ ...one, side: 'mid' }, { ...one, side: 'con' }] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('posts.0.side');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有正反方发言数没有发言、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { topic: 'tech' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/debates'));
    expect(l.debates.map((x: any) => `${x.slug}:${x.topic}:${x.pro}/${x.con}`)).toEqual(['s-two:tech:1/1', 's-one:study:1/1']);
    expect(JSON.stringify(l)).not.toContain('理由一');
    const one = await J(await call(env, '/api/debates/s-one'));
    expect(one.debate).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.debate.posts).toHaveLength(2);
    expect((await call(env, '/api/debates/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/debates', { cookie: admin.cookie }));
    expect(a.debates.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/debates/s-draft', { cookie: admin.cookie }))).debate.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/debates/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/debates/s-one')).status).toBe(404);
  });
});
