// L104 运动记录：Worker 与前端共用 fitness-core 与 content-kit；GET /api/fitness(/:slug) 只给已发布（发布日期倒序），摘要有天数 / 量的条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/fitness/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0084_fitness.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.104.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const round = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', move: '热身快走（虚构）', reps: '5 公里', felt: '先走再跑，别急。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一份运动记录',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  aim: '周末慢跑',
  place: '小区绿道',
  category: 'run',
  intensity: 'steady',
  slot: 'noon',
  intro: '写下这次运动想讲什么。',
  fit: '适合短途的人。',
  sets: [round(), round({ date: '2026-10-20', move: '慢跑（虚构）', reps: '8 分钟' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/fitness/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/fitness', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/fitness'))).workouts).toEqual([]);
    expect((await call(env, '/api/fitness/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有训练 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/fitness/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { sets: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('sets');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { sets: [round({ date: '2026-11-01' }), round()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('sets.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有天数 / 量的条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { intensity: 'easy' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/fitness'));
    expect(l.workouts.map((x: any) => `${x.slug}:${x.intensity}:${x.sets}/${x.amounts}:${x.last}`)).toEqual(['s-two:easy:2/2:2026-10-20', 's-one:steady:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/fitness/s-one'));
    expect(one.workout).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.workout.sets).toHaveLength(2);
    expect((await call(env, '/api/fitness/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/fitness', { cookie: admin.cookie }));
    expect(a.workouts.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/fitness/s-draft', { cookie: admin.cookie }))).workout.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/fitness/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/fitness/s-one')).status).toBe(404);
  });
});
