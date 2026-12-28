// L114 代码片段：Worker 与前端共用 snippets-core 与 content-kit；GET /api/snippets(/:slug) 只给已发布（发布日期倒序），摘要有段数 / 行数、没有代码；
// 草稿只有后台；站长 PUT / DELETE /api/admin/snippets/:slug（字段表校验 + 每段 ≤ 40 行 + 名字不重复 + 地址一致）。
// D1 迁移 0092_snippets.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.114.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const piece = (over: Record<string, unknown> = {}) => ({ name: '撤回提交', code: 'git reset --soft HEAD~1', explain: '改动还在。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一份片段',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  lang: 'bash',
  category: 'git',
  level: 'handy',
  tags: ['git'],
  intro: '写下为什么存这段。',
  caveat: '用之前想一想。',
  pieces: [piece(), piece({ name: '第二段', code: 'git reflog\ngit switch -c rescue' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/snippets/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/snippets', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/snippets'))).snips).toEqual([]);
    expect((await call(env, '/api/snippets/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有代码段 400、名字重复 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/snippets/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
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
    expect((await put('s-two', mk('s-two', '2020-02-01', { level: 'basic' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/snippets'));
    expect(l.snips.map((x: any) => `${x.slug}:${x.level}:${x.pieces}/${x.lines}`)).toEqual(['s-two:basic:2/3', 's-one:handy:2/3']);
    expect(JSON.stringify(l)).not.toContain('git reflog');
    const one = await J(await call(env, '/api/snippets/s-one'));
    expect(one.snip).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.snip.pieces).toHaveLength(2);
    expect((await call(env, '/api/snippets/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/snippets', { cookie: admin.cookie }));
    expect(a.snips.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/snippets/s-draft', { cookie: admin.cookie }))).snip.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/snippets/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/snippets/s-one')).status).toBe(404);
  });
});
