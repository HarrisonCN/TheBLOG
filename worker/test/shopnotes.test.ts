// L97 探店笔记：Worker 与前端共用 shopnotes-core 与 content-kit；GET /api/shopnotes(/:slug) 只给已发布（发布日期倒序），摘要有次数 / 点过几样 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/shopnotes/:slug（字段表校验 + 到店日期不倒退 + 地址一致）。
// D1 迁移 0077_shopnotes.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.97.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const visit = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', dish: '牛肉面', who: '松子', note: '第一次。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一本书',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  venue: '转角咖啡',
  area: '老城区',
  category: 'cafe',
  price: 'mid',
  vibe: 'quiet',
  intro: '在扉页画了狐狸。',
  tips: '两周内寄出。',
  visits: [visit(), visit({ date: '2026-10-20', dish: '葱油拌面' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/shopnotes/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/shopnotes', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/shopnotes'))).places).toEqual([]);
    expect((await call(env, '/api/shopnotes/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有到店记录 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/shopnotes/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { visits: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('visits');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { visits: [visit({ date: '2026-11-01' }), visit()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('visits.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有次数 / 点过几样没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { price: 'low' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/shopnotes'));
    expect(l.places.map((x: any) => `${x.slug}:${x.price}:${x.visits}/${x.dishes}:${x.last}`)).toEqual(['s-two:low:2/2:2026-10-20', 's-one:mid:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('第一次');
    const one = await J(await call(env, '/api/shopnotes/s-one'));
    expect(one.place).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.place.visits).toHaveLength(2);
    expect((await call(env, '/api/shopnotes/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/shopnotes', { cookie: admin.cookie }));
    expect(a.places.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/shopnotes/s-draft', { cookie: admin.cookie }))).place.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/shopnotes/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/shopnotes/s-one')).status).toBe(404);
  });
});
