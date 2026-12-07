// L78 推荐清单：Worker 与前端共用 lists-core 与 content-kit；GET /api/lists(/:slug) 只给已发布（日期倒序）；
// 站长 PUT / DELETE /api/admin/lists/:slug（字段表校验 + 本栏目规则：条目编号与名称不重复、3–12 项、地址一致），GET /api/admin/lists 含草稿。
// D1 迁移 0061_lists.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.70.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, status = 'published') => ({ ...structuredClone({
  "slug": "writing-music",
  "title": "写作时听的纯音乐",
  "summary": "虚构示例：没有歌词、不抢注意力的专辑。",
  "fictional": true,
  "date": "2026-11-26",
  "status": "published",
  "cat": "music",
  "curator": "夏至",
  "entries": [
    {
      "id": "e1",
      "name": "《雨停之前》（虚构专辑）",
      "note": "钢琴为主，下雨天最合适。"
    },
    {
      "id": "e2",
      "name": "《慢速河流》（虚构专辑）",
      "note": "电子氛围，适合长时间专注。"
    },
    {
      "id": "e3",
      "name": "《木窗》（虚构专辑）",
      "note": "吉他独奏，温暖安静。"
    },
    {
      "id": "e4",
      "name": "《晨雾》（虚构专辑）",
      "note": "弦乐小品，适合早上。"
    }
  ]
}), slug, date, status, summary: '简介 & <b>' });
const mk = (slug: string, date: string, status = 'published') => ({ ...structuredClone({
  "slug": "writing-music",
  "title": "写作时听的纯音乐",
  "summary": "虚构示例：没有歌词、不抢注意力的专辑。",
  "fictional": true,
  "date": "2026-11-26",
  "status": "published",
  "cat": "music",
  "curator": "夏至",
  "entries": [
    {
      "id": "e1",
      "name": "《雨停之前》（虚构专辑）",
      "note": "钢琴为主，下雨天最合适。"
    },
    {
      "id": "e2",
      "name": "《慢速河流》（虚构专辑）",
      "note": "电子氛围，适合长时间专注。"
    },
    {
      "id": "e3",
      "name": "《木窗》（虚构专辑）",
      "note": "吉他独奏，温暖安静。"
    },
    {
      "id": "e4",
      "name": "《晨雾》（虚构专辑）",
      "note": "弦乐小品，适合早上。"
    }
  ]
}), slug, date, status, summary: '简介 & <b>' });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/lists/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/lists', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/lists'))).lists).toEqual([]);
    expect((await call(env, '/api/lists/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、条目编号重复 400、名称重复 400、少于 3 项 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/lists/w-a', { method: 'PUT', body: mk('w-a', '2026-10-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', { ...mk('w-a', '2026-10-01'), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const m = mk('w-a', '2026-10-01');
    const r2 = await put('w-a', { ...m, entries: [m.entries[0], m.entries[1], { ...m.entries[2], id: m.entries[0].id }] });
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('entries.2.id');
    const r3 = await put('w-a', { ...m, entries: [m.entries[0], m.entries[1], { ...m.entries[2], name: m.entries[0].name }] });
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('entries.2.name');
    const r4 = await put('w-a', { ...m, entries: m.entries.slice(0, 2) });
    expect(r4.status).toBe(400);
    expect(JSON.stringify(await J(r4))).toContain('entries');
    expect((await put('w-a', mk('w-b', '2026-10-01'))).status).toBe(400);
  });
  it('发布 / 草稿：日期倒序；后台含草稿；全文原样（转义交给页面）；摘要带数量与第一项', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'))).status).toBe(200);
    expect((await put('w-b', mk('w-b', '2026-10-05'))).status).toBe(200);
    expect((await put('w-c', mk('w-c', '2026-10-09', 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/lists'));
    expect(l.lists.map((x: any) => x.slug)).toEqual(['w-b', 'w-a']);
    expect(l.lists[0]).toMatchObject({ cat: 'music', curator: '夏至', count: 4, first: '《雨停之前》（虚构专辑）' });
    expect((await call(env, '/api/lists/w-c')).status).toBe(404);
    expect((await J(await call(env, '/api/lists/w-a'))).list).toMatchObject({ summary: '简介 & <b>', fictional: true });
    const a = await J(await call(env, '/api/admin/lists', { cookie: admin.cookie }));
    expect(a.lists.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-c:draft', 'w-b:published', 'w-a:published']);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/lists/w-a', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/lists/w-a')).status).toBe(404);
  });
});
