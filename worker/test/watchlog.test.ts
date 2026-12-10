// L83 观影追剧记录：Worker 与前端共用 watchlog-core 与 content-kit；GET /api/watchlog(/:slug) 只给已发布（日期倒序），摘要没有长评正文、详情有；
// 草稿只有后台；站长 PUT / DELETE /api/admin/watchlog/:slug（字段表校验 + 电影集数 1、至少一个类型标签、地址一致）。
// D1 迁移 0065_watchlog.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.83.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '灯笼街',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  kind: 'series',
  year: 2024,
  episodes: 12,
  rating: 4,
  genres: ['群像', '治愈'],
  review: '节奏很慢，但很暖。',
  spoiler: '第七集面馆老板垫付房租。',
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/watchlog/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/watchlog', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/watchlog'))).titles).toEqual([]);
    expect((await call(env, '/api/watchlog/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有类型标签 400、电影集数不是 1 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/watchlog/w-a', { method: 'PUT', body: mk('w-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', mk('w-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('w-a', mk('w-a', '2020-01-01', { genres: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('genres');
    const r3 = await put('w-a', mk('w-a', '2020-01-01', { kind: 'movie', episodes: 3 }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('episodes');
    expect((await put('w-a', mk('w-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要没有长评正文、详情有；草稿只有后台', async () => {
    expect((await put('w-one', mk('w-one', '2020-01-01'))).status).toBe(200);
    expect((await put('w-two', mk('w-two', '2020-02-01', { kind: 'movie', episodes: 1, spoiler: undefined }))).status).toBe(200);
    expect((await put('w-draft', mk('w-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/watchlog'));
    expect(l.titles.map((x: any) => `${x.slug}:${x.kind}:${x.hasSpoiler}`)).toEqual(['w-two:movie:false', 'w-one:series:true']);
    expect(JSON.stringify(l)).not.toContain('面馆');
    const one = await J(await call(env, '/api/watchlog/w-one'));
    expect(one.title).toMatchObject({ fictional: true, episodes: 12, summary: '简介 & <b>' });
    expect(one.title.spoiler).toContain('面馆');
    expect((await call(env, '/api/watchlog/w-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/watchlog', { cookie: admin.cookie }));
    expect(a.titles.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-draft:draft', 'w-two:published', 'w-one:published']);
    expect((await J(await call(env, '/api/admin/watchlog/w-draft', { cookie: admin.cookie }))).title.slug).toBe('w-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/watchlog/w-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/watchlog/w-one')).status).toBe(404);
  });
});
