// L86 线上自习室：Worker 与前端共用 study-core 与 content-kit；GET /api/study(/:slug) 只给已发布（发布日期倒序），摘要没有简介与目标、详情有；
// 草稿只有后台；站长 PUT / DELETE /api/admin/study/:slug（字段表校验 + 整场不超过 8 小时 + 地址一致）。
// D1 迁移 0068_study.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.86.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '晚间阅读室',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  host: '松子',
  subject: 'read',
  focus: 25,
  rest: 5,
  rounds: 3,
  when: '每晚 20:00–21:25',
  intro: '每晚一起读一小时。',
  goals: ['读完一章'],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/study/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/study', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/study'))).rooms).toEqual([]);
    expect((await call(env, '/api/study/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、专注分钟越界 400、整场超过 8 小时 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/study/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { focus: 5 }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('focus');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { focus: 90, rest: 30, rounds: 8 }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('rounds');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要没有简介与目标、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { subject: 'code', focus: 45 }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/study'));
    expect(l.rooms.map((x: any) => `${x.slug}:${x.subject}:${x.focus}`)).toEqual(['s-two:code:45', 's-one:read:25']);
    expect(JSON.stringify(l)).not.toContain('读完一章');
    const one = await J(await call(env, '/api/study/s-one'));
    expect(one.room).toMatchObject({ fictional: true, rounds: 3, summary: '简介 & <b>' });
    expect(one.room.goals).toEqual(['读完一章']);
    expect((await call(env, '/api/study/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/study', { cookie: admin.cookie }));
    expect(a.rooms.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/study/s-draft', { cookie: admin.cookie }))).room.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/study/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/study/s-one')).status).toBe(404);
  });
});
