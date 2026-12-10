// L85 心愿墙：Worker 与前端共用 wishes-core 与 content-kit；GET /api/wishes(/:slug) 只给已发布（发帖日期倒序），摘要没有心愿内容与结果、详情有；
// 草稿只有后台；站长 PUT / DELETE /api/admin/wishes/:slug（字段表校验 + 已有人数不超过队伍人数、开始时间必须真实存在、地址一致）。
// D1 迁移 0067_wishes.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.85.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '会唱歌的车铃',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  nick: '小满',
  category: 'make',
  size: 'small',
  granted: true,
  intro: '想让旧车铃发出三个音。',
  result: '改好了，三个音。',
  helper: '松子',
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/wishes/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/wishes', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/wishes'))).wishes).toEqual([]);
    expect((await call(env, '/api/wishes/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、已实现没写结果 400、结果为空 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/wishes/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { granted: false }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('result');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { result: '' }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('result');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要没有心愿内容与结果、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { category: 'learn', size: 'big' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/wishes'));
    expect(l.wishes.map((x: any) => `${x.slug}:${x.category}:${x.size}`)).toEqual(['s-two:learn:big', 's-one:make:small']);
    expect(JSON.stringify(l)).not.toContain('改好了');
    const one = await J(await call(env, '/api/wishes/s-one'));
    expect(one.wish).toMatchObject({ fictional: true, granted: true, summary: '简介 & <b>' });
    expect(one.wish.result).toContain('改好了');
    expect((await call(env, '/api/wishes/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/wishes', { cookie: admin.cookie }));
    expect(a.wishes.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/wishes/s-draft', { cookie: admin.cookie }))).wish.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/wishes/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/wishes/s-one')).status).toBe(404);
  });
});
