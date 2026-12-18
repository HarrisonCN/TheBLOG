// L98 每周复盘：Worker 与前端共用 retro-core 与 content-kit；GET /api/retro(/:slug) 只给已发布（发布日期倒序），摘要有周数 / 收获条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/retro/:slug（字段表校验 + 复盘日期不倒退 + 地址一致）。
// D1 迁移 0078_retro.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.98.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const week = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', done: '过完第一章', learned: '概念最要紧', next: '做错题分类。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一本复盘册',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  goal: '备考复盘',
  scope: '学习',
  category: 'study',
  pace: 'steady',
  mood: 'tough',
  intro: '写下每周的进度。',
  reminder: '周三前别排满。',
  weeks: [week(), week({ date: '2026-10-20', done: '做两套模拟题', learned: '时间分配要练' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/retro/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/retro', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/retro'))).notebooks).toEqual([]);
    expect((await call(env, '/api/retro/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有复盘记录 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/retro/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { weeks: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('weeks');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { weeks: [week({ date: '2026-11-01' }), week()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('weeks.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有周数 / 收获条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { pace: 'light' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/retro'));
    expect(l.notebooks.map((x: any) => `${x.slug}:${x.pace}:${x.weeks}/${x.learnings}:${x.last}`)).toEqual(['s-two:light:2/2:2026-10-20', 's-one:steady:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('做错题分类');
    const one = await J(await call(env, '/api/retro/s-one'));
    expect(one.notebook).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.notebook.weeks).toHaveLength(2);
    expect((await call(env, '/api/retro/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/retro', { cookie: admin.cookie }));
    expect(a.notebooks.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/retro/s-draft', { cookie: admin.cookie }))).notebook.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/retro/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/retro/s-one')).status).toBe(404);
  });
});
