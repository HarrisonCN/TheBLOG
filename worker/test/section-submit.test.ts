// 会员投稿到栏目：作品带 section（迁移 0090_work_section.sql 由 miniflare 执行），栏目页按 ?section= 列出；
// 审核、封禁、可见范围都沿用作品原来的规则——没有绕过审核的新通道。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import { testOutbox } from '../src/community';
import type { Env } from '../src/env';
import { CONTENT_SECTIONS, MEMBER_SECTIONS, checkWorkSection, memberSection, memberSectionByPath, sectionRef } from '@blog/core/content-sections';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({ EMAIL_PROVIDER: 'memory' });
  admin = await login(env, '10.190.0.1');
});
afterAll(disposeEnv);

const ip = (n: number) => ({ 'cf-connecting-ip': `10.190.1.${n}` });
const codeFor = (email: string) => /(\d{6})/.exec(testOutbox.filter((m) => m.to === email).at(-1)?.text ?? '')?.[1] ?? '';
type U = { token: string; id: number; username: string };
async function join(email: string, name: string, username: string, n: number): Promise<U> {
  expect((await call(env, '/api/members/register', { body: { name, email }, headers: ip(n) })).status).toBe(200);
  const b = (await (await call(env, '/api/members/verify', { body: { email, code: codeFor(email) } })).json()) as any;
  expect((await call(env, '/api/social/me', { method: 'PUT', token: b.token, body: { username } })).status).toBe(200);
  return { token: b.token, id: b.member.id, username };
}
const J = async (r: Response) => (await r.json()) as any;
const get = (path: string, token?: string) => call(env, path, { token });
const post = (path: string, token: string | undefined, body?: unknown) => call(env, path, { method: 'POST', token, body: body ?? {} });
const adm = (path: string, body?: unknown) => call(env, path, { method: body === undefined ? 'GET' : 'POST', cookie: admin.cookie, csrf: admin.csrf, body });
const article = (title: string, o: Record<string, unknown> = {}) => ({ type: 'article', title, body: `${title}：这是投到栏目里的一篇经验分享，写了好几段。`, visibility: 'public', ...o });
const inSection = async (key: string, token?: string) => (await J(await get(`/api/social/works?tab=latest&section=${key}`, token))).works as any[];
/** 新成员的前几条先审核：待审就让站长通过 */
async function approveIfPending(r: any) {
  if (r.status !== 'pending') return;
  const q = await J(await adm('/api/admin/ugc/queue?view=pending'));
  const item = q.items.find((i: any) => i.kind === 'work' && i.id === r.work.id);
  expect(item.section ?? null).toEqual(r.work.section ?? null);
  expect((await adm('/api/admin/ugc/actions', { targetKind: 'work', targetId: r.work.id, action: 'approve' })).status).toBe(200);
}

describe('content-sections：哪些栏目收会员投稿', () => {
  it('社区栏目收，站长专属栏目和摄影栏目不收', () => {
    const keys = MEMBER_SECTIONS.map((s) => s.key);
    for (const k of ['qa', 'threads', 'treehole', 'wishes', 'howto', 'poems', 'pickup']) expect(keys).toContain(k);
    for (const k of ['guidelines', 'welcome', 'year', 'weekly', 'explore', 'profiles', 'magazine', 'film', 'portfolio']) expect(keys).not.toContain(k);
    expect(MEMBER_SECTIONS.every((s) => CONTENT_SECTIONS.includes(s))).toBe(true);
    expect(memberSectionByPath('/qa/')?.key).toBe('qa');
    expect(memberSectionByPath('/guidelines/')).toBeUndefined();
    expect(memberSection('__proto__')).toBeUndefined();
    expect(sectionRef('qa')).toEqual({ key: 'qa', label: '问答区', path: '/qa/' });
    expect(sectionRef(null)).toBeNull();
  });
  it('checkWorkSection：没给 = 不改，空 = 不投，其它必须是收投稿的栏目', () => {
    expect(checkWorkSection(undefined)).toEqual({ ok: true, value: undefined });
    expect(checkWorkSection(null)).toEqual({ ok: true, value: null });
    expect(checkWorkSection('')).toEqual({ ok: true, value: null });
    expect(checkWorkSection('howto')).toEqual({ ok: true, value: 'howto' });
    for (const bad of ['guidelines', 'nope', 3, {}, ['qa']]) expect(checkWorkSection(bad).ok).toBe(false);
  });
});

describe('会员投稿到栏目（/api/social/works + ?section=）', () => {
  let A: U, B: U, D: U;
  beforeAll(async () => {
    A = await join('sec-ada@example.com', 'Ada', 'sec_ada', 1);
    B = await join('sec-bo@example.com', 'Bo', 'sec_bo', 2);
    D = await join('sec-dan@example.com', 'Dan', 'sec_dan', 3);
  });

  it('没登录不能投稿；站长专属栏目、不存在的栏目一律 400', async () => {
    expect((await post('/api/social/works', undefined, article('匿名', { section: 'qa' }))).status).toBe(401);
    const staff = await post('/api/social/works', A.token, article('想写守则', { section: 'guidelines' }));
    expect(staff.status).toBe(400);
    expect((await J(staff)).error.details[0].path).toBe('section');
    expect((await post('/api/social/works', A.token, article('乱写栏目', { section: 'nope' }))).status).toBe(400);
    expect((await get('/api/social/works?tab=latest&section=guidelines')).status).toBe(400);
    expect((await get('/api/social/works?tab=latest&section=%3Cx%3E')).status).toBe(400);
  });

  it('投到「经验帖」：审核前栏目里看不到；通过后栏目里出现，别的栏目没有；作品带栏目信息', async () => {
    const r = await J(await post('/api/social/works', A.token, article('第一次装机的经验', { section: 'howto' })));
    expect(r.work.section).toEqual({ key: 'howto', label: '经验帖', path: '/howto/' });
    if (r.status === 'pending') expect((await inSection('howto')).some((w) => w.id === r.work.id)).toBe(false);
    await approveIfPending(r);
    const list = await inSection('howto');
    expect(list.some((w) => w.id === r.work.id && w.section.key === 'howto')).toBe(true);
    expect((await inSection('qa')).some((w) => w.id === r.work.id)).toBe(false);
    // 全站「最新」里照样有它
    expect((await J(await get('/api/social/works?tab=latest'))).works.some((w: any) => w.id === r.work.id)).toBe(true);
    expect((await J(await get(`/api/social/works/${r.work.id}`))).work.section.key).toBe('howto');
  });

  it('草稿、仅自己可见、仅关注者可见的投稿不出现在栏目里', async () => {
    const draft = await J(await post('/api/social/works', B.token, article('草稿里的问题', { section: 'qa', draft: true })));
    expect(draft.status).toBe('draft');
    const priv = await J(await post('/api/social/works', B.token, article('只给自己看的问题', { section: 'qa', visibility: 'private' })));
    await approveIfPending(priv);
    const fol = await J(await post('/api/social/works', B.token, article('只给关注者看的问题', { section: 'qa', visibility: 'followers' })));
    await approveIfPending(fol);
    const ids = (await inSection('qa', A.token)).map((w) => w.id);
    for (const w of [draft, priv, fol]) expect(ids).not.toContain(w.work.id);
  });

  it('所有者可以把作品移出栏目（section: null）；不带 section 的编辑保持原样', async () => {
    const r = await J(await post('/api/social/works', A.token, article('树洞里的一句话', { section: 'treehole' })));
    await approveIfPending(r);
    const keep = await J(await call(env, `/api/social/works/${r.work.id}`, { method: 'PUT', token: A.token, body: article('树洞里的一句话（改）') }));
    expect(keep.work.section.key).toBe('treehole');
    await approveIfPending(keep);
    const out = await J(await call(env, `/api/social/works/${r.work.id}`, { method: 'PUT', token: A.token, body: article('树洞里的一句话（再改）', { section: null }) }));
    expect(out.work.section).toBeNull();
    await approveIfPending(out);
    expect((await inSection('treehole')).some((w) => w.id === r.work.id)).toBe(false);
    // 别人不能改
    expect((await call(env, `/api/social/works/${r.work.id}`, { method: 'PUT', token: B.token, body: article('抢过来', { section: 'qa' }) })).status).toBeGreaterThanOrEqual(403);
  });

  it('被封禁的成员不能投稿，已有的栏目投稿也从栏目里消失', async () => {
    const r = await J(await post('/api/social/works', D.token, article('许个愿', { section: 'wishes' })));
    await approveIfPending(r);
    expect((await inSection('wishes')).some((w) => w.id === r.work.id)).toBe(true);
    expect((await adm('/api/admin/ugc/actions', { targetKind: 'user', targetId: D.id, action: 'ban', reason: '刷屏' })).status).toBe(200);
    const blocked = await post('/api/social/works', D.token, article('再许个愿', { section: 'wishes' }));
    expect(blocked.status).toBe(403);
    expect((await J(blocked)).error.code).toBe('banned');
    expect((await inSection('wishes')).some((w) => w.id === r.work.id)).toBe(false);
  });
});
