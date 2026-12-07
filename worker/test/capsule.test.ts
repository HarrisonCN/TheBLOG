// L79 时间胶囊：Worker 与前端共用 capsule-core 与 content-kit；GET /api/capsule(/:slug) 只给已发布（日期倒序）；
// 没到开启时间的胶囊公开接口不给正文（站长接口给），站长 PUT / DELETE /api/admin/capsule/:slug（字段表校验 + 开启日期必须晚于写信日期、地址一致），GET /api/admin/capsule 含草稿。
// D1 迁移 0062_capsule.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.71.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, opens: string, status = 'published') => ({ ...structuredClone({
  "slug": "next-winter",
  "title": "写给明年冬天的自己",
  "summary": "虚构示例：一封要等到明年冬天才能拆的信。",
  "fictional": true,
  "date": "2026-12-01",
  "status": "published",
  "author": "阿禾",
  "opens": "2027-12-07",
  "zone": "cn",
  "cover": "封面：一杯还没喝完的热茶",
  "letter": "明年的你好。\n今天是 2026 年 12 月 1 日，窗外在下小雨，我刚把一本读了一半的书合上。\n希望你已经学会了做那道一直失败的红烧肉，也希望你还保留着晚饭后散步的习惯。\n如果这封信到你手里时你很忙，就先去泡杯茶，再慢慢读。"
}), slug, date, opens, status, summary: '简介 & <b>' });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/capsule/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });
const PAST = '2020-01-01';
const FUTURE = '2099-12-31';

describe('/api/capsule', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/capsule'))).capsules).toEqual([]);
    expect((await call(env, '/api/capsule/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、开启日期不晚于写信日期 400、时区不在枚举内 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2019-01-01', PAST), false)).status).toBe(401);
    expect((await call(env, '/api/admin/capsule/w-a', { method: 'PUT', body: mk('w-a', '2019-01-01', PAST), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', { ...mk('w-a', '2019-01-01', PAST), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('w-a', mk('w-a', '2019-01-01', '2019-01-01'));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('opens');
    const r3 = await put('w-a', { ...mk('w-a', '2019-01-01', PAST), zone: 'mars' });
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('zone');
    expect((await put('w-a', mk('w-b', '2019-01-01', PAST))).status).toBe(400);
  });
  it('公开接口：已开启给全文；没到开启时间不给正文（摘要和详情都没有）；站长接口给全文；草稿只有后台', async () => {
    expect((await put('w-open', mk('w-open', '2019-06-01', PAST))).status).toBe(200);
    expect((await put('w-sealed', mk('w-sealed', '2026-01-01', FUTURE))).status).toBe(200);
    expect((await put('w-draft', mk('w-draft', '2026-02-01', FUTURE, 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/capsule'));
    expect(l.capsules.map((x: any) => `${x.slug}:${x.sealed}`)).toEqual(['w-sealed:true', 'w-open:false']);
    expect(JSON.stringify(l)).not.toContain('红烧肉');
    const open = await J(await call(env, '/api/capsule/w-open'));
    expect(open.capsule).toMatchObject({ sealed: false, fictional: true, summary: '简介 & <b>' });
    expect(open.capsule.letter).toContain('红烧肉');
    const sealedRes = await call(env, '/api/capsule/w-sealed');
    expect(sealedRes.status).toBe(200);
    const sealedText = await sealedRes.text();
    expect(sealedText).not.toContain('红烧肉');
    expect(JSON.parse(sealedText).capsule).toMatchObject({ sealed: true, letter: '', opens: FUTURE, cover: '封面：一杯还没喝完的热茶' });
    expect((await call(env, '/api/capsule/w-draft')).status).toBe(404);
    const adm = await J(await call(env, '/api/admin/capsule/w-sealed', { cookie: admin.cookie }));
    expect(adm.capsule.letter).toContain('红烧肉');
    expect(adm.capsule.sealed).toBeUndefined();
    const a = await J(await call(env, '/api/admin/capsule', { cookie: admin.cookie }));
    expect(a.capsules.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-draft:draft', 'w-sealed:published', 'w-open:published']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/capsule/w-open', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/capsule/w-open')).status).toBe(404);
  });
});
