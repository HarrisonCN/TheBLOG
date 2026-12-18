// L109 线下约局：Worker 与前端共用 pickup-core 与 content-kit；GET /api/pickup(/:slug) 只给已发布（发布日期倒序），摘要有天数 / 物品的样数 / 最近一次、没有正文；
// 草稿只有后台；站长 PUT / DELETE /api/admin/pickup/:slug（字段表校验 + 回顾日期不倒退 + 地址一致）。
// D1 迁移 0089_pickup.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.109.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', play: '第一场：卡坦岛（虚构）', bring: '一小时', felt: '新手先讲五分钟规则。', ...over });
const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '一场约局',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  activity: '窗边的雨',
  area: '校园周边',
  category: 'board',
  rhythm: 'weekly',
  seats: 'few',
  intro: '写下这场约局想讲什么。',
  fit: '适合想来试试的人。',
  meets: [entry(), entry({ date: '2026-10-20', play: '第二场：换新手局（虚构）', bring: '回顾' })],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/pickup/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/pickup', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/pickup'))).games).toEqual([]);
    expect((await call(env, '/api/pickup/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有场次 400、日期倒退 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/pickup/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { meets: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('meets');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { meets: [entry({ date: '2026-11-01' }), entry()] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('meets.1.date');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有天数 / 物品的样数没有正文、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { rhythm: 'once' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/pickup'));
    expect(l.games.map((x: any) => `${x.slug}:${x.rhythm}:${x.meets}/${x.brings}:${x.last}`)).toEqual(['s-two:once:2/2:2026-10-20', 's-one:weekly:2/2:2026-10-20']);
    expect(JSON.stringify(l)).not.toContain('每月做一次');
    const one = await J(await call(env, '/api/pickup/s-one'));
    expect(one.game).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.game.meets).toHaveLength(2);
    expect((await call(env, '/api/pickup/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/pickup', { cookie: admin.cookie }));
    expect(a.games.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/pickup/s-draft', { cookie: admin.cookie }))).game.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/pickup/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/pickup/s-one')).status).toBe(404);
  });
});
