// L77 每日一问：Worker 与前端共用 prompts-core 与 content-kit；GET /api/prompts(/:slug) 只给已发布（日期倒序）；
// 站长 PUT / DELETE /api/admin/prompts/:slug（字段表校验 + 本栏目规则：地址必须等于日期、回答编号唯一、回答日期不早于题目），GET /api/admin/prompts 含草稿。
// D1 迁移 0060_prompts.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.69.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (date: string, status = 'published') => ({ ...structuredClone({
  "slug": "2026-12-05",
  "title": "说说你小时候常去的一个地方。",
  "summary": "虚构示例：一个只有你记得清楚的角落。",
  "fictional": true,
  "date": "2026-12-05",
  "status": "published",
  "theme": "memory",
  "hint": "地方不用出名，说说那里的气味或声音。",
  "answers": [
    {
      "id": "a1",
      "author": "云朵",
      "day": "2026-12-05",
      "text": "外婆家楼下的小卖部，冰柜打开时有一股凉凉的纸箱味。"
    },
    {
      "id": "a2",
      "author": "小棠",
      "day": "2026-12-06",
      "text": "学校后门的石阶，下雨天会冒出很多蜗牛。"
    },
    {
      "id": "a3",
      "author": "阿杰",
      "day": "2026-12-06",
      "text": "河边的废船，我们当它是海盗船，从来没人真的上去过。"
    }
  ]
}), slug: date, date, status, summary: '简介 & <b>' });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/prompts/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/prompts', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/prompts'))).prompts).toEqual([]);
    expect((await call(env, '/api/prompts/2026-01-01')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、地址不等于日期 400、编号重复 400、回答日期早于题目 400、地址与网址不一致 400', async () => {
    expect((await put('2026-10-01', mk('2026-10-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/prompts/2026-10-01', { method: 'PUT', body: mk('2026-10-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('2026-10-01', { ...mk('2026-10-01'), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('2026-10-01', { ...mk('2026-10-01'), slug: 'today' });
    expect(r2.status).toBe(400);
    const m = mk('2026-10-01');
    const r3 = await put('2026-10-01', { ...m, answers: [m.answers[0], m.answers[0]] });
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('answers.1.id');
    const r4 = await put('2026-10-01', { ...m, answers: [{ ...m.answers[0], day: '2026-09-01' }] });
    expect(r4.status).toBe(400);
    expect(JSON.stringify(await J(r4))).toContain('answers.0.day');
    expect((await put('2026-10-01', mk('2026-10-02'))).status).toBe(400);
  });
  it('发布 / 草稿：日期倒序；后台含草稿；全文原样（转义交给页面）；摘要带数量', async () => {
    expect((await put('2026-10-01', mk('2026-10-01'))).status).toBe(200);
    expect((await put('2026-10-05', mk('2026-10-05'))).status).toBe(200);
    expect((await put('2026-10-09', mk('2026-10-09', 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/prompts'));
    expect(l.prompts.map((x: any) => x.slug)).toEqual(['2026-10-05', '2026-10-01']);
    expect(l.prompts[0]).toMatchObject({ theme: 'memory', answers: 3, latest: '2026-12-06' });
    expect((await call(env, '/api/prompts/2026-10-09')).status).toBe(404);
    expect((await J(await call(env, '/api/prompts/2026-10-01'))).prompt).toMatchObject({ summary: '简介 & <b>', fictional: true });
    const a = await J(await call(env, '/api/admin/prompts', { cookie: admin.cookie }));
    expect(a.prompts.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['2026-10-09:draft', '2026-10-05:published', '2026-10-01:published']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/prompts/2026-10-01', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/prompts/2026-10-01')).status).toBe(404);
  });
});
