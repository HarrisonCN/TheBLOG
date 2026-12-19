/**
 * 会员投稿到栏目（web 侧）：
 * - 收投稿的栏目列表页下方有「会员投稿」：投稿按钮是普通链接（/compose/?section=…），列表由 section-ugc-client 按需加载；
 *   站长专属栏目没有这一块；
 * - 演示 mock 与 Worker 同规则：作品可以带 section，?section= 只列公开、审核通过的；站长专属栏目 400；
 * - 迁移 0090 只做加法。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { ckList, memberSubmitTile } from '../src/ck-view';
import { DemoBackend, memoryKV, type KV } from '../src/demo/mock-api';
import { DEMO_OTP, DEMO_PASSWORD } from '../src/demo/seed';
import { MEMBER_SECTIONS } from '@blog/core/content-sections';

const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;

describe('栏目页「会员投稿」', () => {
  it('问答区列表页：标题、投稿链接、待加载的列表；没有 JS 也能点投稿', () => {
    const p = ckList(site, { name: 'qa' } as never, { label: '问答区', desc: 'd', base: '/qa/', cls: 'qa', cards: [], empty: '还没有问题。' });
    expect(p.main).toContain('会员投稿');
    expect(p.main).toMatch(/href="[^"]*\/compose\/\?section=qa"/);
    expect(p.main).toContain('data-sec-ugc="qa"');
    expect(p.main).toContain('投稿到「问答区」');
    expect((p.main.match(/<h1\b/g) ?? []).length).toBe(0);
  });
  it('每个收投稿的栏目都有；站长专属栏目没有', () => {
    for (const s of MEMBER_SECTIONS) expect(memberSubmitTile(s.path)).toContain(`data-sec-ugc="${s.key}"`);
    for (const path of ['/guidelines/', '/welcome/', '/year/', '/weekly/', '/explore/', '/members/', '/nope/']) expect(memberSubmitTile(path)).toBe('');
  });
  it('列表脚本只在有 [data-sec-ugc] 时按需加载', () => {
    const src = readFileSync(fileURLToPath(new URL('../src/sections-client.ts', import.meta.url)), 'utf8');
    expect(src).toContain("if (root.querySelector('[data-sec-ugc]')) void import('./section-ugc-client')");
  });
  it('迁移 0090 只做加法', () => {
    const sql = readFileSync(fileURLToPath(new URL('../../worker/migrations/0090_work_section.sql', import.meta.url)), 'utf8').replace(/--.*$/gm, '');
    expect(sql).not.toMatch(/^\s*(DROP|UPDATE|DELETE)\b|ALTER TABLE \w+ (DROP|RENAME)/im);
    expect(sql).toMatch(/ALTER TABLE user_posts ADD COLUMN section TEXT/);
  });
});

let kv: KV;
let api: DemoBackend;
let clock = Date.parse('2026-12-19T08:00:00.000Z');
const now = () => new Date(clock);
beforeEach(() => {
  kv = memoryKV();
  clock = Date.parse('2026-12-19T08:00:00.000Z');
  api = new DemoBackend({ storage: kv, base: '/TheBLOG/', now });
});
const as = (token: string) => ({ authorization: `Bearer ${token}` });
const B = (r: { body: unknown }) => r.body as any;
async function join(email: string, name: string, username: string): Promise<string> {
  expect((await api.handle('POST', '/api/members/register', { name, email })).status).toBe(200);
  const t = ((await api.handle('POST', '/api/members/verify', { email, code: DEMO_OTP })).body as { token: string }).token;
  expect((await api.handle('PUT', '/api/social/me', { username }, as(t))).status).toBe(200);
  return t;
}
async function adminHeaders() {
  const r = await api.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD });
  return { 'x-csrf-token': (r.body as { csrfToken: string }).csrfToken };
}
const article = (title: string, o: Record<string, unknown> = {}) => ({ type: 'article', title, body: `${title}：投到栏目里的一篇分享。`, visibility: 'public', ...o });

describe('演示 mock：投稿到栏目（与 Worker 同规则）', () => {
  it('投到问答区 → 审核通过后出现在 ?section=qa；站长专属栏目 400；没登录 401', async () => {
    const t = await join('sec-demo@example.com', '小周', 'sec_demo');
    expect((await api.handle('POST', '/api/social/works', article('匿名', { section: 'qa' }))).status).toBe(401);
    expect((await api.handle('POST', '/api/social/works', article('写守则', { section: 'guidelines' }), as(t))).status).toBe(400);
    expect((await api.handle('GET', '/api/social/works?tab=latest&section=guidelines')).status).toBe(400);
    const r = B(await api.handle('POST', '/api/social/works', article('第一次跑半马怎么安排？', { section: 'qa' }), as(t)));
    expect(r.work.section).toEqual({ key: 'qa', label: '问答区', path: '/qa/' });
    if (r.status === 'pending') {
      expect(B(await api.handle('GET', '/api/social/works?tab=latest&section=qa')).works.some((w: any) => w.id === r.work.id)).toBe(false);
      const q = B(await api.handle('GET', '/api/admin/ugc/queue?view=pending', undefined, await adminHeaders()));
      expect(q.items.find((i: any) => i.kind === 'work' && i.id === r.work.id).section.key).toBe('qa');
      expect((await api.handle('POST', '/api/admin/ugc/actions', { targetKind: 'work', targetId: r.work.id, action: 'approve' }, await adminHeaders())).status).toBe(200);
    }
    const list = B(await api.handle('GET', '/api/social/works?tab=latest&section=qa')).works;
    expect(list.map((w: any) => w.id)).toContain(r.work.id);
    expect(B(await api.handle('GET', '/api/social/works?tab=latest&section=howto')).works.some((w: any) => w.id === r.work.id)).toBe(false);
  });
});
