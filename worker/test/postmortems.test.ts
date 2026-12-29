// L117 事故复盘：Worker 与前端共用 postmortems-core 与 content-kit；GET /api/postmortems(/:slug) 只给已发布（发布日期倒序），摘要有段数 / 行数、没有代码；
// 草稿只有后台；站长 PUT / DELETE /api/admin/postmortems/:slug（字段表校验 + 每个节点 ≤ 3 行 + 名字不重复 + 地址一致）。
// D1 迁移 0095_postmortems.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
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
  title: '一条复盘',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  lang: 'user',
  category: 'config',
  level: 'major',
  tags: ['时间'],
  intro: '写下根因。',
  caveat: '还没弄清夏令时。',
  pieces: [piece(), piece({ name: '第二段', code: '夏令时要单独看' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/postmortems/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/postmortems', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/postmortems'))).setups).toEqual([]);
    expect((await call(env, '/api/postmortems/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有节点 400、名字重复 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/postmortems/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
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
    expect((await put('s-two', mk('s-two', '2020-02-01', { level: 'minor' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/postmortems'));
    expect(l.setups.map((x: any) => `${x.slug}:${x.level}:${x.pieces}/${x.lines}`)).toEqual(['s-two:minor:2/19', 's-one:major:2/19']);
    expect(JSON.stringify(l)).not.toContain('夏令时要单独看');
    const one = await J(await call(env, '/api/postmortems/s-one'));
    expect(one.postmortems).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.postmortems.pieces).toHaveLength(2);
    expect((await call(env, '/api/postmortems/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/postmortems', { cookie: admin.cookie }));
    expect(a.setups.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/postmortems/s-draft', { cookie: admin.cookie }))).postmortems.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/postmortems/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/postmortems/s-one')).status).toBe(404);
  });
});
