// L106 诗歌角：Worker 与前端共用 poems-core 与 content-kit；GET /api/poems(/:slug) 只给已发布（发布日期倒序），摘要有天数 / 意象的条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/poems/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0086_poems.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.106.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', couplet: '雨落在窗台（虚构）', imagery: '一小时', felt: '先写眼前的东西。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一首诗',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  theme: '窗边的雨',
  place: '旧书桌',
  category: 'modern',
  mood: 'gentle',
  rhyme: 'free',
  intro: '写下这首诗想讲什么。',
  fit: '适合想读短诗的人。',
  stanzas: [entry(), entry({ date: '2026-10-20', couplet: '玻璃上的水痕（虚构）', imagery: '灯光' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/poems/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/poems', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/poems'))).verses).toEqual([]);
    expect((await call(env, '/api/poems/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有诗节 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/poems/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { stanzas: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('stanzas');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { stanzas: [entry({ date: '2026-11-01' }), entry()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('stanzas.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有天数 / 意象的条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { mood: 'calm' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/poems'));
    expect(l.verses.map((x: any) => `${x.slug}:${x.mood}:${x.stanzas}/${x.images}:${x.last}`)).toEqual(['s-two:calm:2/2:2026-10-20', 's-one:gentle:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/poems/s-one'));
    expect(one.verse).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.verse.stanzas).toHaveLength(2);
    expect((await call(env, '/api/poems/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/poems', { cookie: admin.cookie }));
    expect(a.verses.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/poems/s-draft', { cookie: admin.cookie }))).verse.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/poems/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/poems/s-one')).status).toBe(404);
  });
});
