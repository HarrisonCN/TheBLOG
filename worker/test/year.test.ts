// L90 年度回顾：Worker 与前端共用 year-core 与 content-kit；GET /api/years(/:slug) 只给已发布（发布日期倒序），摘要有大事数和数据条数没有正文、详情有大事与数据；
// 草稿只有后台；站长 PUT / DELETE /api/admin/years/:slug（字段表校验 + 站内页面白名单 + 地址一致）。
// D1 迁移 0072_year.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.90.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const st = (over: Record<string, unknown> = {}) => ({ month: 3, title: '读守则', text: '三分钟。', path: '/guidelines/', ...over });
const stat = (label = '新成员') => ({ label, value: '312', note: '虚构' });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '第一次来',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  year: 2026,
  mood: 'warm',
  stats: [stat(), stat('话题串'), stat('聚会')],
  intro: '背景。',
  thanks: '夏至',
  thanksLine: '慢慢来。',
  highlights: [st(), st({ path: '/guide/', month: 6 }), st({ path: '/discover/', month: 9 })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/years/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/years', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/years'))).years).toEqual([]);
    expect((await call(env, '/api/years/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、大事太少 400、页面不在白名单 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/years/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { highlights: [st(), st()] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('highlights');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { highlights: [st({ path: 'https://evil.example/' }), st(), st()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('highlights.0.path');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有大事数和数据条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { mood: 'lively' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/years'));
    expect(l.years.map((x: any) => `${x.slug}:${x.mood}:${x.highlights}/${x.stats}`)).toEqual(['s-two:lively:3/3', 's-one:warm:3/3']);
    expect(JSON.stringify(l)).not.toContain('三分钟');
    const one = await J(await call(env, '/api/years/s-one'));
    expect(one.year).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.year.highlights).toHaveLength(3);
    expect((await call(env, '/api/years/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/years', { cookie: admin.cookie }));
    expect(a.years.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/years/s-draft', { cookie: admin.cookie }))).year.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/years/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/years/s-one')).status).toBe(404);
  });
});
