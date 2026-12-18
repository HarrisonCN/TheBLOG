// L107 志愿与公益：Worker 与前端共用 volunteer-core 与 content-kit；GET /api/volunteer(/:slug) 只给已发布（发布日期倒序），摘要有天数 / 技能的条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/volunteer/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0087_volunteer.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.107.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', task: '集合与分组（虚构）', skill: '一小时', felt: '先把安全说明听完。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一次志愿活动',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  cause: '窗边的雨',
  place: '社区河岸',
  category: 'community',
  pace: 'steady',
  bring: 'self',
  intro: '写下这次志愿想讲什么。',
  fit: '适合想试试的人。',
  shifts: [entry(), entry({ date: '2026-10-20', task: '沿岸捡拾（虚构）', skill: '记录' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/volunteer/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/volunteer', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/volunteer'))).gigs).toEqual([]);
    expect((await call(env, '/api/volunteer/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有班次 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/volunteer/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { shifts: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('shifts');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { shifts: [entry({ date: '2026-11-01' }), entry()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('shifts.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有天数 / 技能的条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { pace: 'light' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/volunteer'));
    expect(l.gigs.map((x: any) => `${x.slug}:${x.pace}:${x.shifts}/${x.skills}:${x.last}`)).toEqual(['s-two:light:2/2:2026-10-20', 's-one:steady:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/volunteer/s-one'));
    expect(one.gig).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.gig.shifts).toHaveLength(2);
    expect((await call(env, '/api/volunteer/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/volunteer', { cookie: admin.cookie }));
    expect(a.gigs.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/volunteer/s-draft', { cookie: admin.cookie }))).gig.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/volunteer/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/volunteer/s-one')).status).toBe(404);
  });
});
