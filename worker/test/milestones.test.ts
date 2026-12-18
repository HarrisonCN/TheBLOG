// L100 里程碑：Worker 与前端共用 milestones-core 与 content-kit；GET /api/milestones(/:slug) 只给已发布（发布日期倒序），摘要有段数 / 感受条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/milestones/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0080_milestones.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.100.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const step = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', did: '先跑一分钟走两分钟', felt: '喘得没那么厉害', plan: '每周只加一点。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一条里程碑',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  theme: '跑完十公里',
  scene: '城市公园',
  category: 'health',
  size: 'medium',
  mood: 'relieved',
  intro: '写下一件事怎么走到这一步。',
  thanks: '一起晨跑的邻居。',
  steps: [step(), step({ date: '2026-10-20', did: '每周多跑一公里', felt: '喘得没那么厉害' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/milestones/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/milestones', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/milestones'))).marks).toEqual([]);
    expect((await call(env, '/api/milestones/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有经过记录 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/milestones/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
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
  it('公开接口：已发布的摘要有段数 / 感受条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { size: 'small' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/milestones'));
    expect(l.marks.map((x: any) => `${x.slug}:${x.size}:${x.steps}/${x.feelings}:${x.last}`)).toEqual(['s-two:small:2/2:2026-10-20', 's-one:medium:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/milestones/s-one'));
    expect(one.mark).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.mark.steps).toHaveLength(2);
    expect((await call(env, '/api/milestones/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/milestones', { cookie: admin.cookie }));
    expect(a.marks.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/milestones/s-draft', { cookie: admin.cookie }))).mark.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/milestones/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/milestones/s-one')).status).toBe(404);
  });
});
