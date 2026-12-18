// L105 养宠小记：Worker 与前端共用 pets-core 与 content-kit；GET /api/pets(/:slug) 只给已发布（发布日期倒序），摘要有天数 / 照料的条数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/pets/:slug（字段表校验 + 记录日期不倒退 + 地址一致）。
// D1 迁移 0085_pets.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.105.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', happening: '早晨喂食（虚构）', care: '一小时', felt: '先换水再喂食。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一份养宠小记',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  pet: '小橘猫',
  nest: '阳台小窝',
  category: 'cat',
  temper: 'gentle',
  feed: 'fresh',
  intro: '写下这只宠物想讲什么。',
  fit: '适合短途的人。',
  diary: [entry(), entry({ date: '2026-10-20', happening: '午后晒太阳（虚构）', care: '五分钟' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/pets/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/pets', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/pets'))).pals).toEqual([]);
    expect((await call(env, '/api/pets/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有小记 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/pets/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { diary: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('diary');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { diary: [entry({ date: '2026-11-01' }), entry()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('diary.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有天数 / 照料的条数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { temper: 'calm' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/pets'));
    expect(l.pals.map((x: any) => `${x.slug}:${x.temper}:${x.diary}/${x.cares}:${x.last}`)).toEqual(['s-two:calm:2/2:2026-10-20', 's-one:gentle:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/pets/s-one'));
    expect(one.pal).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.pal.diary).toHaveLength(2);
    expect((await call(env, '/api/pets/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/pets', { cookie: admin.cookie }));
    expect(a.pals.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/pets/s-draft', { cookie: admin.cookie }))).pal.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/pets/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/pets/s-one')).status).toBe(404);
  });
});
