// L118 开源新手任务板：Worker 与前端共用 goodfirst-core 与 content-kit；GET /api/good-first(/:slug) 只给已发布（发布日期倒序），摘要有段数 / 行数、没有代码；
// 草稿只有后台；站长 PUT / DELETE /api/admin/good-first/:slug（字段表校验 + 每个步骤 ≤ 3 行 + 名字不重复 + 地址一致）。
// D1 迁移 0096_goodfirst.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.115.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const piece = (over: Record<string, unknown> = {}) => ({ name: '时区别混', code: '存 UTC，显示再转本地', explain: '各地读者钟点不同。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一条任务',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  lang: 'docs',
  category: 'typo',
  level: 'medium',
  tags: ['时间'],
  intro: '写下任务说明。',
  caveat: '还没弄清夏令时。',
  pieces: [piece(), piece({ name: '第二段', code: '夏令时要单独看' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/good-first/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/good-first', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/good-first'))).setups).toEqual([]);
    expect((await call(env, '/api/good-first/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有步骤 400、名字重复 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/good-first/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { pieces: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('pieces');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { pieces: [piece(), piece()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('pieces.1.name');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有段数 / 行数没有代码、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { level: 'easy' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/good-first'));
    expect(l.setups.map((x: any) => `${x.slug}:${x.level}:${x.pieces}/${x.lines}`)).toEqual(['s-two:easy:2/19', 's-one:medium:2/19']);
    expect(JSON.stringify(l)).not.toContain('夏令时要单独看');
    const one = await J(await call(env, '/api/good-first/s-one'));
    expect(one.goodfirst).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.goodfirst.pieces).toHaveLength(2);
    expect((await call(env, '/api/good-first/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/good-first', { cookie: admin.cookie }));
    expect(a.setups.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/good-first/s-draft', { cookie: admin.cookie }))).goodfirst.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/good-first/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/good-first/s-one')).status).toBe(404);
  });
});
