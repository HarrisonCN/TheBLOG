// L84 游戏组队：Worker 与前端共用 squads-core 与 content-kit；GET /api/squads(/:slug) 只给已发布（发帖日期倒序），摘要没有说明与约定、详情有；
// 草稿只有后台；站长 PUT / DELETE /api/admin/squads/:slug（字段表校验 + 已有人数不超过队伍人数、开始时间必须真实存在、地址一致）。
// D1 迁移 0066_squads.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.84.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '周末双排',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  game: '星落战场',
  platform: 'pc',
  rank: 'mid',
  slots: 4,
  joined: 2,
  tz: 'Asia/Shanghai',
  startsAt: '2026-12-19T21:00',
  intro: '想找会报点的队友。',
  rules: '不互相指责；准时收工',
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/squads/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/squads', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/squads'))).squads).toEqual([]);
    expect((await call(env, '/api/squads/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、人数不合理 400、时间不存在 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/squads/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { slots: 2, joined: 3 }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('joined');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { startsAt: '2026-02-30T20:00' }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('startsAt');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要没有说明与约定、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { platform: 'mobile', tz: 'America/New_York' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/squads'));
    expect(l.squads.map((x: any) => `${x.slug}:${x.platform}:${x.tz}`)).toEqual(['s-two:mobile:America/New_York', 's-one:pc:Asia/Shanghai']);
    expect(JSON.stringify(l)).not.toContain('不互相指责');
    const one = await J(await call(env, '/api/squads/s-one'));
    expect(one.squad).toMatchObject({ fictional: true, slots: 4, summary: '简介 & <b>' });
    expect(one.squad.rules).toContain('不互相指责');
    expect((await call(env, '/api/squads/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/squads', { cookie: admin.cookie }));
    expect(a.squads.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/squads/s-draft', { cookie: admin.cookie }))).squad.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/squads/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/squads/s-one')).status).toBe(404);
  });
});
