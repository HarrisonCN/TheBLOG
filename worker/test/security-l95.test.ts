// L95 安全修补：被限制会员的评论、验证码输错总上限、会员令牌不再给站长全权限、留言板按 IP 限速。
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_TOKEN, call, disposeEnv, ORIGIN, setupEnv } from './helpers';
import { OTP_FAIL_LIMITS, testOutbox } from '../src/community';
import { verifyMcpToken } from '../src/open';
import { GUESTBOOK_RATE } from '../src/service';
import type { Env } from '../src/env';

let env: Env;
const J = async (r: Response) => (await r.json()) as any;
const ip = (n: number) => ({ 'cf-connecting-ip': `198.51.100.${n}` });
const codeFor = (email: string) => /(\d{6})/.exec(testOutbox.filter((m) => m.to === email).at(-1)?.text ?? '')?.[1] ?? '';
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

async function register(email: string, n: number) {
  await env.DB.prepare("DELETE FROM rate_limits WHERE bucket IN ('otp-email', 'otp-ip')").run();
  expect((await call(env, '/api/members/register', { body: { name: 'l95', email }, headers: ip(n) })).status).toBe(200);
  return codeFor(email);
}
async function signIn(email: string, n: number): Promise<{ token: string; id: number }> {
  const code = await register(email, n);
  const r = await call(env, '/api/members/verify', { body: { email, code }, headers: ip(n) });
  expect(r.status).toBe(200);
  const b = await J(r);
  return { token: b.token, id: b.member.id };
}

beforeAll(async () => {
  env = await setupEnv({ EMAIL_PROVIDER: 'memory' });
  await env.DB.prepare("DELETE FROM rate_limits WHERE bucket LIKE 'otp-fail-%' OR bucket = 'guestbook'").run();
});
afterAll(async () => {
  await env.DB.prepare("DELETE FROM rate_limits WHERE bucket LIKE 'otp-%' OR bucket = 'guestbook'").run();
  await disposeEnv();
});

describe('被限制的会员不能再发评论', () => {
  it('普通会员评论直接通过；被限制后返回 403 banned，什么也不存', async () => {
    const slug = 'l95-comments';
    expect((await call(env, '/api/admin/posts', { token: API_TOKEN, body: { title: slug, slug, status: 'published', contentMd: '正文' } })).status).toBe(201);
    const m = await signIn('l95-ban@example.com', 10);
    const ok = await call(env, `/api/posts/${slug}/comments`, { token: m.token, body: { name: 'x', content: '第一条' }, headers: ip(11) });
    expect(ok.status).toBe(201);
    expect((await J(ok)).status).toBe('approved');
    await env.DB.prepare("INSERT INTO member_standing (member_id, banned_at, ban_reason, updated_at) VALUES (?, ?, 'test', ?) ON CONFLICT(member_id) DO UPDATE SET banned_at = excluded.banned_at").bind(m.id, new Date().toISOString(), new Date().toISOString()).run();
    const no = await call(env, `/api/posts/${slug}/comments`, { token: m.token, body: { name: 'x', content: '被限制后' }, headers: ip(12) });
    expect(no.status).toBe(403);
    expect((await J(no)).error.code).toBe('banned');
    const list = await J(await call(env, `/api/posts/${slug}/comments`));
    expect(list.comments.map((c: any) => c.content)).toEqual(['第一条']);
  });
});

describe('验证码输错有总上限，重发不清零', () => {
  it('同一邮箱累计输错 10 次后，即使重发新码、换 IP、输对，也要等 24 小时', async () => {
    const email = 'l95-otp@example.com';
    let n = 0;
    for (let round = 0; round < 3 && n < OTP_FAIL_LIMITS.email.limit; round++) {
      const code = await register(email, 30 + round);
      for (let i = 0; i < 4 && n < OTP_FAIL_LIMITS.email.limit; i++, n++) {
        expect((await call(env, '/api/members/verify', { body: { email, code: wrong(code) }, headers: ip(40 + n) })).status).toBe(400);
      }
    }
    expect(n).toBe(OTP_FAIL_LIMITS.email.limit);
    const fresh = await register(email, 60);
    const blocked = await call(env, '/api/members/verify', { body: { email, code: fresh }, headers: ip(61) });
    expect(blocked.status).toBe(429);
    // 别的邮箱不受影响
    expect((await signIn('l95-other@example.com', 62)).token).toMatch(/^m_/);
  });
  it('同一 IP 1 小时内对不同邮箱累计输错 20 次后被挡住', async () => {
    const theIp = { 'cf-connecting-ip': '198.51.100.200' };
    for (let i = 0; i < OTP_FAIL_LIMITS.ip.limit; i++) {
      const email = `l95-ip-${i}@example.com`;
      const code = await register(email, 100 + (i % 50));
      expect((await call(env, '/api/members/verify', { body: { email, code: wrong(code) }, headers: theIp })).status).toBe(400);
    }
    const email = 'l95-ip-last@example.com';
    const code = await register(email, 199);
    expect((await call(env, '/api/members/verify', { body: { email, code }, headers: theIp })).status).toBe(429);
    expect((await call(env, '/api/members/verify', { body: { email, code }, headers: ip(201) })).status).toBe(200);
  });
});

describe('admin 角色的会员令牌最高只到社区审核', () => {
  it('不能再创建 admin 令牌；库里旧的 admin 级会员令牌自动降为 moderator；站长环境令牌不受影响', async () => {
    const m = await signIn('l95-admin-role@example.com', 70);
    expect((await call(env, `/api/admin/members/${m.id}/role`, { method: 'PUT', token: API_TOKEN, body: { role: 'admin' } })).status).toBe(200);
    const list = await J(await call(env, '/api/social/mcp/tokens', { token: m.token }));
    expect(list.maxScope).toBe('moderator');
    expect(list.scopes).not.toContain('admin');
    expect((await call(env, '/api/social/mcp/tokens', { token: m.token, body: { name: '全权', scope: 'admin' } })).status).toBe(400);
    const mod = await call(env, '/api/social/mcp/tokens', { token: m.token, body: { name: '审核', scope: 'moderator' } });
    expect(mod.status).toBe(201);
    // 模拟升级前签发的 admin 级会员令牌
    const legacy = 'mcp_' + 'L'.repeat(40);
    await env.DB.prepare("INSERT INTO mcp_tokens (member_id, name, scope, token_hash, prefix, created_at) VALUES (?, '旧全权', 'admin', ?, ?, ?)").bind(m.id, createHash('sha256').update(legacy).digest('hex'), legacy.slice(0, 10), new Date().toISOString()).run();
    const auth = await verifyMcpToken(new Request(`${ORIGIN}/mcp`, { headers: { authorization: `Bearer ${legacy}` } }), env);
    expect(auth?.scope).toBe('moderator');
    const rpc = await call(env, '/mcp', { token: legacy, headers: { accept: 'application/json, text/event-stream' }, body: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} } });
    const names = ((await J(rpc)).result?.tools ?? []).map((t: any) => t.name);
    expect(names).not.toContain('create_post');
    expect(names).not.toContain('update_settings');
    const owner = await call(env, '/mcp', { token: API_TOKEN, headers: { accept: 'application/json, text/event-stream' }, body: { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} } });
    expect(((await J(owner)).result.tools as any[]).map((t) => t.name)).toContain('create_post');
  });
});

describe('留言板按 IP 限速', () => {
  it(`同一 IP 10 分钟内第 ${GUESTBOOK_RATE.limit + 1} 条返回 429，换个 IP 照常`, async () => {
    const h = { 'cf-connecting-ip': '198.51.100.230' };
    for (let i = 0; i < GUESTBOOK_RATE.limit; i++) expect((await call(env, '/api/guestbook', { body: { name: '刷屏', content: `第 ${i} 条` }, headers: h })).status).toBe(201);
    const r = await call(env, '/api/guestbook', { body: { name: '刷屏', content: '再来一条' }, headers: h });
    expect(r.status).toBe(429);
    expect(r.headers.get('retry-after')).toBeTruthy();
    expect((await call(env, '/api/guestbook', { body: { name: '路过', content: '你好' }, headers: { 'cf-connecting-ip': '198.51.100.231' } })).status).toBe(201);
  });
});
