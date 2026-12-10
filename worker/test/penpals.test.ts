// L82 笔友信：Worker 与前端共用 penpals-core 与 content-kit；GET /api/penpals(/:slug) 只给「已发布 + 公开信箱」（日期倒序），私信永远 404；
// 在途的信公开接口不给正文（站长接口给），站长 PUT / DELETE /api/admin/penpals/:slug（字段表校验 + 至少一个兴趣、地址一致），GET /api/admin/penpals 含草稿与私信。
// D1 迁移 0064_penpals.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.82.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, km: number, over: Record<string, unknown> = {}) => ({
  slug,
  title: '灯塔下的第一封信',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  pen: '海鸥',
  from: '青石镇',
  to: '雾港',
  km,
  interests: ['读书', '海边'],
  box: 'open',
  body: '我住的小镇有一座不再使用的灯塔。',
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/penpals/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/penpals', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/penpals'))).letters).toEqual([]);
    expect((await call(env, '/api/penpals/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、没有兴趣 400、信箱不在枚举内 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2020-01-01', 10), false)).status).toBe(401);
    expect((await call(env, '/api/admin/penpals/w-a', { method: 'PUT', body: mk('w-a', '2020-01-01', 10), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', mk('w-a', '2020-01-01', 10, { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('w-a', mk('w-a', '2020-01-01', 10, { interests: [] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('interests');
    const r3 = await put('w-a', mk('w-a', '2020-01-01', 10, { box: 'public' }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('box');
    expect((await put('w-a', mk('w-b', '2020-01-01', 10))).status).toBe(400);
  });
  it('公开接口：送达的给全文；在途的不给正文（摘要和详情都没有）；私信和草稿只有后台', async () => {
    expect((await put('w-done', mk('w-done', '2020-01-01', 1800))).status).toBe(200);
    expect((await put('w-moving', mk('w-moving', '2099-12-01', 3200))).status).toBe(200);
    expect((await put('w-private', mk('w-private', '2020-02-01', 10, { box: 'private', body: '私信正文' }))).status).toBe(200);
    expect((await put('w-draft', mk('w-draft', '2020-03-01', 10, { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/penpals'));
    expect(l.letters.map((x: any) => `${x.slug}:${x.inTransit}:${x.arrives}`)).toEqual(['w-moving:true:2099-12-08', 'w-done:false:2020-01-05']);
    expect(JSON.stringify(l)).not.toContain('灯塔');
    expect(JSON.stringify(l)).not.toContain('私信正文');
    const done = await J(await call(env, '/api/penpals/w-done'));
    expect(done.letter).toMatchObject({ inTransit: false, fictional: true, summary: '简介 & <b>' });
    expect(done.letter.body).toContain('灯塔');
    const movingRes = await call(env, '/api/penpals/w-moving');
    expect(movingRes.status).toBe(200);
    const movingText = await movingRes.text();
    expect(movingText).not.toContain('灯塔');
    expect(JSON.parse(movingText).letter).toMatchObject({ inTransit: true, body: '', km: 3200, from: '青石镇' });
    expect((await call(env, '/api/penpals/w-private')).status).toBe(404);
    expect((await call(env, '/api/penpals/w-draft')).status).toBe(404);
    const adm = await J(await call(env, '/api/admin/penpals/w-moving', { cookie: admin.cookie }));
    expect(adm.letter.body).toContain('灯塔');
    expect(adm.letter.inTransit).toBeUndefined();
    expect((await J(await call(env, '/api/admin/penpals/w-private', { cookie: admin.cookie }))).letter.body).toBe('私信正文');
    const a = await J(await call(env, '/api/admin/penpals', { cookie: admin.cookie }));
    expect(a.letters.map((x: any) => `${x.slug}:${x.status}:${x.box}`)).toEqual(['w-moving:published:open', 'w-draft:draft:open', 'w-private:published:private', 'w-done:published:open']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/penpals/w-done', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/penpals/w-done')).status).toBe(404);
  });
});
