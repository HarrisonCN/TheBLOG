// L75 社区维基：Worker 与前端共用 wiki-core 与 content-kit（逐字相同）；GET /api/wiki(/:slug) 只给已发布（日期倒序）；
// 站长 PUT / DELETE /api/admin/wiki/:slug（字段表校验 + 本栏目规则：修订版递增、互链检查、地址一致），GET /api/admin/wiki 含草稿。
// D1 迁移 0058_wiki.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.67.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, status = 'published') => ({ ...structuredClone({
  "slug": "w-a",
  "title": "词条甲",
  "summary": "简介",
  "fictional": true,
  "date": "2026-10-01",
  "status": "published",
  "topic": "guide",
  "tags": [
    "测试"
  ],
  "revisions": [
    {
      "rev": 1,
      "date": "2026-10-01",
      "editor": "甲",
      "note": "建立",
      "body": [
        "第一版"
      ]
    },
    {
      "rev": 2,
      "date": "2026-10-02",
      "editor": "乙",
      "note": "修改",
      "body": [
        "第二版"
      ]
    }
  ]
}), slug, date, status, summary: '简介 & <b>' });
const withBody = (slug: string, body: string[], status = 'published') => ({ ...mk(slug, '2026-10-03', status), revisions: [{ rev: 1, date: '2026-10-03', editor: '甲', note: '建立', body }] });
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/wiki/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/wiki', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/wiki'))).entries).toEqual([]);
    expect((await call(env, '/api/wiki/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、修订版不递增 400、地址不一致 400', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/wiki/w-a', { method: 'PUT', body: mk('w-a', '2026-10-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('w-a', { ...mk('w-a', '2026-10-01'), fictional: false });
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const m = mk('w-a', '2026-10-01');
    const r2 = await put('w-a', { ...m, revisions: [m.revisions[1], m.revisions[0]] });
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('revisions.1.rev');
    expect((await put('w-a', mk('w-b', '2026-10-01'))).status).toBe(400);
  });
  it('发布 / 草稿：日期倒序；后台含草稿；全文原样（转义交给页面）；摘要带版本数', async () => {
    expect((await put('w-a', mk('w-a', '2026-10-01'))).status).toBe(200);
    expect((await put('w-b', mk('w-b', '2026-10-05'))).status).toBe(200);
    expect((await put('w-c', mk('w-c', '2026-10-09', 'draft'))).status).toBe(200);
    const l = await J(await call(env, '/api/wiki'));
    expect(l.entries.map((x: any) => x.slug)).toEqual(['w-b', 'w-a']);
    expect(l.entries[0]).toMatchObject({ topic: 'guide', revs: 2, editors: 2, updated: '2026-10-02', links: 0 });
    expect((await call(env, '/api/wiki/w-c')).status).toBe(404);
    expect((await J(await call(env, '/api/wiki/w-a'))).entry).toMatchObject({ summary: '简介 & <b>', fictional: true });
    const a = await J(await call(env, '/api/admin/wiki', { cookie: admin.cookie }));
    expect(a.entries.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['w-c:draft', 'w-b:published', 'w-a:published']);
  });
  it('互链：已发布词条不能链到不存在的词条，链到已有词条可以，草稿允许先写后补', async () => {
    const r = await put('w-l', withBody('w-l', ['见 [[ghost]]']));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('ghost');
    expect((await put('w-l', withBody('w-l', ['见 [[w-a]] 与 [[w-b|乙]]']))).status).toBe(200);
    expect((await J(await call(env, '/api/wiki'))).entries.find((x: any) => x.slug === 'w-l').links).toBe(2);
    expect((await put('w-d', withBody('w-d', ['见 [[ghost]]'], 'draft'))).status).toBe(200);
    expect((await put('w-s', withBody('w-s', ['见 [[w-s]]']))).status).toBe(400);
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/wiki/w-a', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/wiki/w-a')).status).toBe(404);
  });
});
