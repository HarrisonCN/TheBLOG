// L101 搭子帖：Worker 与前端共用 studybuddy-core 与 content-kit；GET /api/studybuddy(/:slug) 只给已发布（发布日期倒序），摘要有次数 / 收获条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/studybuddy/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0081_studybuddy.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.101.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const step = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', did: '先对齐每周的学习计划', gain: '发现自己漏了两个知识点', plan: '下次带上错题表。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一条搭子帖',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  subject: '备考',
  place: '线上自习室',
  category: 'exam',
  pace: 'steady',
  mode: 'chat',
  intro: '写下想一起学什么。',
  offer: '整理好的错题表。',
  steps: [step(), step({ date: '2026-10-20', did: '共读一章并互相提问', gain: '发现自己漏了两个知识点' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/studybuddy/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/studybuddy', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/studybuddy'))).pacts).toEqual([]);
    expect((await call(env, '/api/studybuddy/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有碰面记录 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/studybuddy/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { steps: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('steps');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { steps: [step({ date: '2026-11-01' }), step()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('steps.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有次数 / 收获条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { pace: 'relaxed' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/studybuddy'));
    expect(l.pacts.map((x: any) => `${x.slug}:${x.pace}:${x.steps}/${x.gains}:${x.last}`)).toEqual(['s-two:relaxed:2/2:2026-10-20', 's-one:steady:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/studybuddy/s-one'));
    expect(one.pact).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.pact.steps).toHaveLength(2);
    expect((await call(env, '/api/studybuddy/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/studybuddy', { cookie: admin.cookie }));
    expect(a.pacts.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/studybuddy/s-draft', { cookie: admin.cookie }))).pact.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/studybuddy/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/studybuddy/s-one')).status).toBe(404);
  });
});
