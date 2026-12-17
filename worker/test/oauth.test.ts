// 1.92 MCP OAuth 2.1：元数据 / 动态注册 / CIMD / 同意页（密码 + 二次验证）/ PKCE / 回调校验 / 令牌轮换与重放 / 受众 / 撤销 / 后台。
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash, randomBytes } from 'node:crypto';
import { ADMIN_PASSWORD, API_TOKEN, call, disposeEnv, login, mcp, setupEnv } from './helpers';
import type { Env } from '../src/env';
import { base32Decode, hotp } from '@blog/core/security-core';
import { isCimdClientId, normResource, parseScope, redirectMatches, validRedirectUri } from '../src/oauth';

let env: Env;
let admin: { cookie: string; csrf: string };
const ORIGIN = 'http://blog.test';
const RESOURCE = `${ORIGIN}/mcp`;
const CLAUDE_CB = 'https://claude.ai/api/mcp/auth_callback';
const J = async (r: Response) => (await r.json()) as any;
let ipN = 0;
const ip = () => `10.92.${Math.floor(++ipN / 200)}.${ipN % 200}`;

const b64url = (b: Buffer) => b.toString('base64url');
function pkce() {
  const verifier = b64url(randomBytes(32));
  return { verifier, challenge: b64url(createHash('sha256').update(verifier).digest()) };
}
const form = (path: string, data: Record<string, string>, headers: Record<string, string> = {}) =>
  call(env, path, { method: 'POST', raw: new URLSearchParams(data).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': ip(), ...headers } });

async function register(body: Record<string, unknown> = {}) {
  return call(env, '/api/oauth/register', { body: { client_name: 'Claude', redirect_uris: [CLAUDE_CB], ...body }, headers: { 'cf-connecting-ip': ip() } });
}
function authorizeUrl(clientId: string, challenge: string, o: Record<string, string | undefined> = {}) {
  const q = new URLSearchParams();
  const all: Record<string, string | undefined> = { response_type: 'code', client_id: clientId, redirect_uri: CLAUDE_CB, code_challenge: challenge, code_challenge_method: 'S256', state: 'st-123', scope: 'admin offline_access', resource: RESOURCE, ...o };
  for (const [k, v] of Object.entries(all)) if (v !== undefined) q.set(k, v);
  return `/api/oauth/authorize?${q}`;
}
const reqOf = (html: string) => /name="req" value="([^"]+)"/.exec(html)?.[1] ?? '';
const unesc = (s: string) => s.replace(/&amp;/g, '&');

/** 打开同意页 → 提交密码 →（返回 303 的 Response）。 */
async function consent(clientId: string, challenge: string, o: { scope?: string; code?: string; password?: string; action?: string; url?: Record<string, string | undefined> } = {}) {
  const page = await call(env, authorizeUrl(clientId, challenge, o.url));
  expect(page.status).toBe(200);
  const req = unesc(reqOf(await page.text()));
  const data: Record<string, string> = { req, password: o.password ?? ADMIN_PASSWORD, action: o.action ?? 'allow' };
  if (o.scope) data.scope = o.scope;
  if (o.code !== undefined) data.code = o.code;
  return form('/api/oauth/authorize', data, { origin: ORIGIN });
}
async function codeFor(clientId: string, challenge: string, o: Parameters<typeof consent>[2] = {}) {
  const r = await consent(clientId, challenge, o);
  expect(r.status).toBe(303);
  const loc = new URL(r.headers.get('location')!);
  return loc.searchParams.get('code')!;
}
const exchange = (clientId: string, code: string, verifier: string, extra: Record<string, string> = {}) =>
  form('/api/oauth/token', { grant_type: 'authorization_code', client_id: clientId, code, code_verifier: verifier, redirect_uri: CLAUDE_CB, resource: RESOURCE, ...extra });
const refresh = (clientId: string, rt: string, extra: Record<string, string> = {}) => form('/api/oauth/token', { grant_type: 'refresh_token', client_id: clientId, refresh_token: rt, ...extra });

async function fullFlow(o: { scope?: string } = {}) {
  const clientId = (await J(await register())).client_id as string;
  const p = pkce();
  const code = await codeFor(clientId, p.challenge, { scope: o.scope });
  const t = await J(await exchange(clientId, code, p.verifier));
  return { clientId, ...t } as { clientId: string; access_token: string; refresh_token: string; scope: string; expires_in: number };
}
const listTools = async (tok: string) => (await mcp(env, 'tools/list', {}, tok)).body.result?.tools?.map((t: any) => t.name) as string[] | undefined;

beforeAll(async () => {
  env = await setupEnv();
  admin = await login(env, '10.92.250.1');
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await env.DB.prepare('DELETE FROM admin_totp').run();
  await env.DB.prepare("DELETE FROM rate_limits WHERE bucket LIKE 'totp-%' OR bucket LIKE 'oauth-%'").run();
  await env.DB.prepare('DELETE FROM login_attempts').run();
  await disposeEnv();
});

describe('纯函数', () => {
  it('回调地址：https 或本机回环 http；拒绝 javascript / fragment / 内网 / 普通 http', () => {
    expect(validRedirectUri(CLAUDE_CB)).toBe(true);
    expect(validRedirectUri('http://localhost:33418/callback')).toBe(true);
    expect(validRedirectUri('http://127.0.0.1/callback')).toBe(true);
    expect(validRedirectUri('http://evil.example/cb')).toBe(false);
    expect(validRedirectUri('javascript:alert(1)')).toBe(false);
    expect(validRedirectUri('https://claude.ai/cb#x')).toBe(false);
    expect(validRedirectUri('https://user:pw@claude.ai/cb')).toBe(false);
    expect(validRedirectUri('https://192.168.1.2/cb')).toBe(false);
  });
  it('回环地址端口不限，其余必须完全一致', () => {
    expect(redirectMatches(['http://localhost/callback'], 'http://localhost:51234/callback')).toBe(true);
    expect(redirectMatches(['http://127.0.0.1/callback'], 'http://localhost:51234/callback')).toBe(false);
    expect(redirectMatches(['http://localhost/callback'], 'http://localhost:5/other')).toBe(false);
    expect(redirectMatches([CLAUDE_CB], CLAUDE_CB + '/')).toBe(false);
    expect(redirectMatches([CLAUDE_CB], 'https://claude.ai.evil.example/api/mcp/auth_callback')).toBe(false);
  });
  it('scope / resource / CIMD client_id', () => {
    expect(parseScope('admin offline_access')).toBe('admin');
    expect(parseScope('read-public moderator')).toBe('moderator');
    expect(parseScope('offline_access foo')).toBeNull();
    expect(normResource('HTTPS://Blog.Example/mcp/')).toBe('https://blog.example/mcp');
    expect(isCimdClientId('https://claude.ai/oauth/claude-code-client-metadata')).toBe(true);
    expect(isCimdClientId('https://claude.ai/')).toBe(false);
    expect(isCimdClientId('http://claude.ai/x')).toBe(false);
  });
});

describe('发现：401 质询与元数据', () => {
  it('/mcp 没令牌 → 401 + resource_metadata；坏令牌带 error="invalid_token"', async () => {
    const r = await call(env, '/mcp', { body: { jsonrpc: '2.0', id: 1, method: 'ping' } });
    expect(r.status).toBe(401);
    const h = r.headers.get('www-authenticate')!;
    expect(h).toContain(`resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`);
    expect(h).toContain('scope="admin"');
    expect(h).not.toContain('invalid_token');
    const bad = await call(env, '/mcp', { token: 'oat_' + 'x'.repeat(43), body: { jsonrpc: '2.0', id: 1, method: 'ping' } });
    expect(bad.status).toBe(401);
    expect(bad.headers.get('www-authenticate')).toContain('error="invalid_token"');
  });
  it('受保护资源元数据（两个路径）与授权服务器元数据', async () => {
    for (const p of ['/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-protected-resource']) {
      const r = await call(env, p, { headers: { origin: 'https://claude.ai' } });
      expect(r.status).toBe(200);
      expect(r.headers.get('access-control-allow-origin')).toBe('*');
      expect(await J(r)).toMatchObject({ resource: RESOURCE, authorization_servers: [ORIGIN], scopes_supported: ['read-public', 'moderator', 'admin'] });
    }
    const as = await J(await call(env, '/.well-known/oauth-authorization-server'));
    expect(as).toMatchObject({
      issuer: ORIGIN,
      authorization_endpoint: `${ORIGIN}/api/oauth/authorize`,
      token_endpoint: `${ORIGIN}/api/oauth/token`,
      registration_endpoint: `${ORIGIN}/api/oauth/register`,
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
    });
    expect(as.scopes_supported).toContain('offline_access');
  });
  it('原来的站长 Bearer 令牌照常可用', async () => {
    expect(await listTools(API_TOKEN)).toContain('create_post');
  });
});

describe('动态客户端注册', () => {
  it('登记公共客户端，回 201 和 dcr_ client_id', async () => {
    const r = await register({ redirect_uris: [CLAUDE_CB, 'http://localhost/callback'] });
    expect(r.status).toBe(201);
    const b = await J(r);
    expect(b.client_id).toMatch(/^dcr_[A-Za-z0-9_-]{20,}$/);
    expect(b.token_endpoint_auth_method).toBe('none');
    expect(r.headers.get('cache-control')).toContain('no-store');
  });
  it('拒绝坏回调、太多回调、非 JSON、不支持的 grant', async () => {
    expect((await J(await register({ redirect_uris: ['http://evil.example/cb'] }))).error).toBe('invalid_redirect_uri');
    expect((await register({ redirect_uris: ['javascript:alert(1)'] })).status).toBe(400);
    expect((await register({ redirect_uris: Array.from({ length: 6 }, (_, i) => `https://a.example/${i}`) })).status).toBe(400);
    expect((await register({ grant_types: ['client_credentials'] })).status).toBe(400);
    const txt = await call(env, '/api/oauth/register', { raw: 'x', headers: { 'content-type': 'text/plain', 'cf-connecting-ip': ip() } });
    expect(txt.status).toBe(400);
  });
  it('名字里的标签和控制字符被处理，同意页转义', async () => {
    const id = (await J(await register({ client_name: '<script>alert(1)</script>\u202eevil' }))).client_id;
    const html = await (await call(env, authorizeUrl(id, pkce().challenge))).text();
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('\u202e');
  });
});

describe('授权页：参数校验与防开放重定向', () => {
  let clientId: string;
  beforeAll(async () => {
    clientId = (await J(await register())).client_id;
  });
  it('不认识的 client_id / 不一致的回调：只显示错误页，不跳转', async () => {
    const a = await call(env, authorizeUrl('dcr_nope', pkce().challenge));
    expect(a.status).toBe(400);
    expect(a.headers.get('location')).toBeNull();
    const b = await call(env, authorizeUrl(clientId, pkce().challenge, { redirect_uri: 'https://evil.example/cb' }));
    expect(b.status).toBe(400);
    expect(b.headers.get('location')).toBeNull();
  });
  it('缺 PKCE、plain、错 resource、错 response_type：带 error 和 iss 跳回应用', async () => {
    const cases: [Record<string, string | undefined>, string][] = [
      [{ code_challenge: undefined }, 'invalid_request'],
      [{ code_challenge_method: 'plain' }, 'invalid_request'],
      [{ resource: 'https://other.example/mcp' }, 'invalid_target'],
      [{ response_type: 'token' }, 'unsupported_response_type'],
    ];
    for (const [o, err] of cases) {
      const r = await call(env, authorizeUrl(clientId, pkce().challenge, o));
      expect(r.status, err).toBe(303);
      const loc = new URL(r.headers.get('location')!);
      expect(loc.origin + loc.pathname).toBe(CLAUDE_CB);
      expect(loc.searchParams.get('error')).toBe(err);
      expect(loc.searchParams.get('state')).toBe('st-123');
      expect(loc.searchParams.get('iss')).toBe(ORIGIN);
    }
  });
  it('同意页：显示应用名和回调主机，CSP 只允许提交回本站和回调站，不能被嵌入', async () => {
    const r = await call(env, authorizeUrl(clientId, pkce().challenge));
    const html = await r.text();
    expect(html).toContain('「Claude」想连接你的博客');
    expect(html).toContain('claude.ai');
    expect(html).toContain('name="password"');
    expect(html).not.toContain('name="code"'); // 没开二次验证
    expect(html).toContain('value="admin" checked');
    const csp = r.headers.get('content-security-policy')!;
    expect(csp).toContain("form-action 'self' https://claude.ai");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('cache-control')).toContain('no-store');
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });
  it('只请求 read-public 时页面上没有更高的选项', async () => {
    const html = await (await call(env, authorizeUrl(clientId, pkce().challenge, { scope: 'read-public' }))).text();
    expect(html).toContain('value="read-public" checked');
    expect(html).not.toContain('value="admin"');
  });
  it('本机回环回调显示警告', async () => {
    const id = (await J(await register({ redirect_uris: ['http://localhost/callback'] }))).client_id;
    const html = await (await call(env, authorizeUrl(id, pkce().challenge, { redirect_uri: 'http://localhost:51234/callback' }))).text();
    expect(html).toContain('回调地址是这台电脑本机');
  });
});

describe('同意页提交', () => {
  let clientId: string;
  beforeAll(async () => {
    clientId = (await J(await register())).client_id;
  });
  it('密码错 → 401 页面、记一次失败、写安全记录；不跳转', async () => {
    const r = await consent(clientId, pkce().challenge, { password: 'wrong password' });
    expect(r.status).toBe(401);
    expect(r.headers.get('location')).toBeNull();
    expect(await r.text()).toContain('密码不对');
    const ev = await env.DB.prepare("SELECT detail FROM security_events WHERE kind = 'admin_login_failed' ORDER BY id DESC LIMIT 1").first<{ detail: string }>();
    expect(ev?.detail).toBe('oauth');
  });
  it('同一 IP 连续 5 次密码错 → 429', async () => {
    const challenge = pkce().challenge;
    const page = await call(env, authorizeUrl(clientId, challenge));
    const req = unesc(reqOf(await page.text()));
    const st: number[] = [];
    for (let i = 0; i < 6; i++) st.push((await form('/api/oauth/authorize', { req, password: 'nope', action: 'allow' }, { 'cf-connecting-ip': '10.92.240.1' })).status);
    expect(st.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(st[5]).toBe(429);
    // 正确密码也被挡住（防爆破）
    expect((await form('/api/oauth/authorize', { req, password: ADMIN_PASSWORD, action: 'allow' }, { 'cf-connecting-ip': '10.92.240.1' })).status).toBe(429);
  });
  it('篡改签名参数 / 跨站来源 / 错 Content-Type 都被拒', async () => {
    const page = await call(env, authorizeUrl(clientId, pkce().challenge));
    const req = unesc(reqOf(await page.text()));
    const [p, sig] = req.split('.');
    const forged = JSON.parse(Buffer.from(p!, 'base64url').toString());
    forged.r = 'https://evil.example/cb';
    const forgedReq = `${Buffer.from(JSON.stringify(forged)).toString('base64url')}.${sig}`;
    const f = await form('/api/oauth/authorize', { req: forgedReq, password: ADMIN_PASSWORD, action: 'allow' });
    expect(f.status).toBe(400);
    expect(f.headers.get('location')).toBeNull();
    expect((await form('/api/oauth/authorize', { req, password: ADMIN_PASSWORD, action: 'allow' }, { origin: 'https://evil.example' })).status).toBe(403);
    const js = await call(env, '/api/oauth/authorize', { method: 'POST', body: { req, password: ADMIN_PASSWORD }, headers: { 'cf-connecting-ip': ip() } });
    expect(js.status).toBe(415);
  });
  it('拒绝 → access_denied 跳回应用，写安全记录', async () => {
    const r = await consent(clientId, pkce().challenge, { action: 'deny', password: '' });
    expect(r.status).toBe(303);
    const loc = new URL(r.headers.get('location')!);
    expect(loc.searchParams.get('error')).toBe('access_denied');
    expect(loc.searchParams.get('iss')).toBe(ORIGIN);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM security_events WHERE kind = 'oauth_denied'").first('n')).toBeGreaterThan(0);
  });
  it('不能把权限提高到请求以上', async () => {
    const p = pkce();
    const code = await codeFor(clientId, p.challenge, { url: { scope: 'read-public' }, scope: 'admin' });
    const t = await J(await exchange(clientId, code, p.verifier));
    expect(t.scope).toBe('read-public');
  });
});

describe('令牌：兑换、使用、轮换、重放、受众', () => {
  it('完整流程：授权码 → 令牌 → /mcp 站长工具；写 oauth_audit 和安全记录', async () => {
    const t = await fullFlow();
    expect(t.access_token).toMatch(/^oat_/);
    expect(t.refresh_token).toMatch(/^ort_/);
    expect(t).toMatchObject({ scope: 'admin', expires_in: 3600 });
    const tools = await listTools(t.access_token);
    expect(tools).toContain('create_post');
    expect(tools).toContain('publish_post');
    const r = await mcp(env, 'tools/call', { name: 'list_posts', arguments: {} }, t.access_token);
    expect(r.status).toBe(200);
    expect(r.body.result.isError).toBeFalsy();
    const grant = await env.DB.prepare('SELECT id FROM oauth_grants WHERE client_id = ?').bind(t.clientId).first<{ id: number }>();
    const audit = await env.DB.prepare('SELECT tool, ok FROM oauth_audit WHERE grant_id = ?').bind(grant!.id).all<{ tool: string; ok: number }>();
    expect(audit.results.some((a) => a.tool === 'list_posts' && a.ok === 1)).toBe(true);
    const ev = await env.DB.prepare("SELECT detail FROM security_events WHERE kind = 'oauth_authorized' ORDER BY id DESC LIMIT 1").first<{ detail: string }>();
    expect(ev?.detail).toContain('Claude → claude.ai · admin');
    // 数据库里只存哈希
    const raw = await env.DB.prepare('SELECT access_hash, refresh_hash FROM oauth_grants WHERE id = ?').bind(grant!.id).first<{ access_hash: string; refresh_hash: string }>();
    expect(raw!.access_hash).not.toContain(t.access_token);
    expect(raw!.access_hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it('服务端说明会提醒：发布等操作要先征得 Winston 同意', async () => {
    const t = await fullFlow();
    const r = await mcp(env, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }, t.access_token);
    expect(r.body.result.instructions).toContain('等他明确同意');
    const legacy = await mcp(env, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(legacy.body.result.instructions).not.toContain('OAuth');
  });
  it('只读授权：看不到写工具，调用返回 insufficient_scope', async () => {
    const t = await fullFlow({ scope: 'read-public' });
    const tools = await listTools(t.access_token);
    expect(tools).not.toContain('create_post');
    const r = await mcp(env, 'tools/call', { name: 'create_post', arguments: { title: 'x', slug: 'oauth-x', contentMd: 'x' } }, t.access_token);
    expect(JSON.stringify(r.body)).toContain('insufficient_scope');
  });
  it('PKCE 错 / client_id 错 / redirect_uri 错 / resource 错 → invalid_grant 或 invalid_target，且授权码作废', async () => {
    const clientId = (await J(await register())).client_id;
    const p = pkce();
    const bad: [Record<string, string>, string][] = [
      [{ code_verifier: pkce().verifier }, 'invalid_grant'],
      [{ client_id: 'dcr_other' }, 'invalid_grant'],
      [{ redirect_uri: 'https://claude.ai/other' }, 'invalid_grant'],
      [{ resource: 'https://other.example/mcp' }, 'invalid_target'],
    ];
    for (const [extra, err] of bad) {
      const code = await codeFor(clientId, p.challenge);
      const r = await exchange(clientId, code, p.verifier, extra);
      expect(r.status, err).toBe(400);
      expect((await J(r)).error).toBe(err);
      expect((await J(await exchange(clientId, code, p.verifier))).error).toBe('invalid_grant');
    }
  });
  it('授权码过期', async () => {
    const clientId = (await J(await register())).client_id;
    const p = pkce();
    const code = await codeFor(clientId, p.challenge);
    await env.DB.prepare('UPDATE oauth_codes SET expires_at = 1 WHERE client_id = ?').bind(clientId).run();
    expect((await J(await exchange(clientId, code, p.verifier))).error).toBe('invalid_grant');
  });
  it('授权码重复兑换 → 吊销由它发出的令牌', async () => {
    const clientId = (await J(await register())).client_id;
    const p = pkce();
    const code = await codeFor(clientId, p.challenge);
    const t = await J(await exchange(clientId, code, p.verifier));
    expect(await listTools(t.access_token)).toBeTruthy();
    expect((await J(await exchange(clientId, code, p.verifier))).error).toBe('invalid_grant');
    expect((await mcp(env, 'tools/list', {}, t.access_token)).status).toBe(401);
    expect((await J(await refresh(clientId, t.refresh_token))).error).toBe('invalid_grant');
  });
  it('刷新：轮换出新的一对令牌；旧刷新令牌再用 → 整条授权吊销并记安全事件', async () => {
    const t = await fullFlow();
    const r1 = await refresh(t.clientId, t.refresh_token);
    expect(r1.status).toBe(200);
    expect(r1.headers.get('cache-control')).toContain('no-store');
    const t1 = await J(r1);
    expect(t1.refresh_token).not.toBe(t.refresh_token);
    expect(t1.scope).toBe('admin');
    expect(await listTools(t1.access_token)).toContain('create_post');
    expect((await mcp(env, 'tools/list', {}, t.access_token)).status).toBe(401); // 旧访问令牌随之失效
    // 不能扩大作用域
    const t2 = await J(await refresh(t.clientId, t1.refresh_token, { scope: 'read-public' }));
    expect(t2.access_token).toBeTruthy();
    // 重放旧刷新令牌
    expect((await J(await refresh(t.clientId, t1.refresh_token))).error).toBe('invalid_grant');
    expect((await mcp(env, 'tools/list', {}, t2.access_token)).status).toBe(401);
    expect((await J(await refresh(t.clientId, t2.refresh_token))).error).toBe('invalid_grant');
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM security_events WHERE kind = 'oauth_token_reuse'").first('n')).toBeGreaterThan(0);
  });
  it('刷新时 client_id 不对 / 过期 → invalid_grant；不支持的 grant_type', async () => {
    const t = await fullFlow();
    expect((await J(await refresh('dcr_other', t.refresh_token))).error).toBe('invalid_grant');
    await env.DB.prepare('UPDATE oauth_grants SET refresh_expires_at = 1 WHERE client_id = ?').bind(t.clientId).run();
    expect((await J(await refresh(t.clientId, t.refresh_token))).error).toBe('invalid_grant');
    expect((await J(await form('/api/oauth/token', { grant_type: 'client_credentials' }))).error).toBe('unsupported_grant_type');
    const json = await call(env, '/api/oauth/token', { body: { grant_type: 'refresh_token' }, headers: { 'cf-connecting-ip': ip() } });
    expect((await J(json)).error).toBe('invalid_request');
  });
  it('访问令牌过期、或者发给别的资源（受众不对）都不认', async () => {
    const a = await fullFlow();
    await env.DB.prepare('UPDATE oauth_grants SET access_expires_at = 1 WHERE client_id = ?').bind(a.clientId).run();
    expect((await mcp(env, 'tools/list', {}, a.access_token)).status).toBe(401);
    const b = await fullFlow();
    await env.DB.prepare("UPDATE oauth_grants SET resource = 'https://other.example/mcp' WHERE client_id = ?").bind(b.clientId).run();
    expect((await mcp(env, 'tools/list', {}, b.access_token)).status).toBe(401);
  });
  it('OAuth 令牌不能当后台会话或站长 API 令牌用', async () => {
    const t = await fullFlow();
    expect((await call(env, '/api/admin/posts', { token: t.access_token })).status).toBe(401);
  });
  it('应用自己断开（RFC 7009）：回 200，令牌立即失效', async () => {
    const t = await fullFlow();
    const r = await form('/api/oauth/revoke', { token: t.refresh_token, client_id: t.clientId });
    expect(r.status).toBe(200);
    expect((await mcp(env, 'tools/list', {}, t.access_token)).status).toBe(401);
    expect((await form('/api/oauth/revoke', { token: 'oat_unknown' })).status).toBe(200);
  });
});

describe('站长后台：查看与撤销', () => {
  const adm = (path: string, method = 'GET') => call(env, path, { method, cookie: admin.cookie, csrf: admin.csrf, headers: { 'cf-connecting-ip': '10.92.250.1' } });
  it('列出授权（不含令牌），撤销一个，再全部撤销；写安全记录', async () => {
    const t = await fullFlow();
    const list = await J(await adm('/api/admin/oauth/grants'));
    expect(list.endpoint).toBe(RESOURCE);
    const g = list.grants.find((x: any) => x.active && x.clientName === 'Claude');
    expect(g).toMatchObject({ redirectHost: 'claude.ai', scope: 'admin', scopeLabel: '站长（全部工具）' });
    expect(JSON.stringify(list)).not.toMatch(/oat_|ort_|access_hash|refresh_hash/);
    const mine = list.grants.find((x: any) => x.active && x.id === Math.max(...list.grants.filter((y: any) => y.active).map((y: any) => y.id)));
    expect((await J(await adm(`/api/admin/oauth/grants/${mine.id}`, 'DELETE'))).revoked).toBe(true);
    expect((await mcp(env, 'tools/list', {}, t.access_token)).status).toBe(401);
    expect((await J(await adm(`/api/admin/oauth/grants/${mine.id}`, 'DELETE'))).revoked).toBe(false);
    expect((await adm('/api/admin/oauth/grants/999999', 'DELETE')).status).toBe(404);
    const t2 = await fullFlow();
    const all = await J(await adm('/api/admin/oauth/grants/revoke-all', 'POST'));
    expect(all.revoked).toBeGreaterThan(0);
    expect((await mcp(env, 'tools/list', {}, t2.access_token)).status).toBe(401);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM security_events WHERE kind = 'oauth_revoked'").first('n')).toBeGreaterThan(0);
  });
  it('没登录后台不能看', async () => {
    expect((await call(env, '/api/admin/oauth/grants')).status).toBe(401);
  });
});

describe('客户端元数据文档（CIMD，Claude Code 用）', () => {
  const CID = 'https://claude.ai/oauth/claude-code-client-metadata';
  const doc = { client_id: CID, client_name: 'Claude Code', redirect_uris: ['http://localhost/callback', 'http://127.0.0.1/callback'], token_endpoint_auth_method: 'none' };
  it('取文档、不跟随跳转，回环端口不限，走完整流程', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      expect(String(input instanceof Request ? input.url : input)).toBe(CID);
      expect(init?.redirect).toBe('manual');
      return new Response(JSON.stringify(doc), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    const p = pkce();
    const cb = 'http://localhost:40123/callback';
    const page = await call(env, authorizeUrl(CID, p.challenge, { redirect_uri: cb }));
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain('「Claude Code」想连接你的博客');
    expect(html).toContain('元数据文档证明');
    const r = await form('/api/oauth/authorize', { req: unesc(reqOf(html)), password: ADMIN_PASSWORD, action: 'allow' });
    expect(r.status).toBe(303);
    const loc = new URL(r.headers.get('location')!);
    expect(loc.origin).toBe('http://localhost:40123');
    const t = await form('/api/oauth/token', { grant_type: 'authorization_code', client_id: CID, code: loc.searchParams.get('code')!, code_verifier: p.verifier, redirect_uri: cb });
    expect((await J(t)).access_token).toMatch(/^oat_/);
    expect(spy).toHaveBeenCalledTimes(1); // 24 小时内用缓存
  });
  it('文档里的 client_id 不一致、跳转、内网地址、机密客户端都不认', async () => {
    await env.DB.prepare('DELETE FROM oauth_clients WHERE kind = ?').bind('cimd').run();
    const bad = [
      new Response(JSON.stringify({ ...doc, client_id: 'https://evil.example/x' }), { status: 200 }),
      new Response(null, { status: 302, headers: { location: 'https://evil.example/doc' } }),
      new Response(JSON.stringify({ ...doc, token_endpoint_auth_method: 'client_secret_basic' }), { status: 200 }),
      new Response(JSON.stringify({ ...doc, redirect_uris: ['http://evil.example/cb'] }), { status: 200 }),
    ];
    for (const res of bad) {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(res);
      const r = await call(env, authorizeUrl(CID, pkce().challenge, { redirect_uri: 'http://localhost:1/callback' }));
      expect(r.status).toBe(400);
      expect(r.headers.get('location')).toBeNull();
      vi.restoreAllMocks();
    }
    const spy = vi.spyOn(globalThis, 'fetch');
    const r = await call(env, authorizeUrl('https://10.0.0.1/client.json', pkce().challenge, { redirect_uri: 'http://localhost:1/callback' }));
    expect(r.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('开了二次验证时，同意页还要验证码', () => {
  const step = () => Math.floor(Date.now() / 1000 / 30);
  let secret: Uint8Array;
  beforeAll(async () => {
    const adm = (path: string, body: unknown) => call(env, path, { method: 'POST', cookie: admin.cookie, csrf: admin.csrf, body, headers: { 'cf-connecting-ip': '10.92.250.1' } });
    secret = base32Decode((await J(await adm('/api/admin/security/2fa/setup', {}))).secret);
    expect((await adm('/api/admin/security/2fa/confirm', { code: await hotp(secret, step()) })).status).toBe(200);
  });
  afterAll(async () => {
    await env.DB.prepare('DELETE FROM admin_totp').run();
    await env.DB.prepare("DELETE FROM rate_limits WHERE bucket LIKE 'totp-%'").run();
  });
  it('页面有验证码框；只给密码 / 错码 → 401；正确的码 → 发授权码；同一个码不能再用', async () => {
    const clientId = (await J(await register())).client_id;
    const p = pkce();
    const html = await (await call(env, authorizeUrl(clientId, p.challenge))).text();
    expect(html).toContain('name="code"');
    expect((await consent(clientId, p.challenge, { code: '' })).status).toBe(401);
    expect((await consent(clientId, p.challenge, { code: '000000' })).status).toBe(401);
    const s0 = step();
    await env.DB.prepare('UPDATE admin_totp SET last_step = ? WHERE id = 1').bind(s0).run();
    const ok = await consent(clientId, p.challenge, { code: await hotp(secret, s0 + 1) });
    expect(ok.status).toBe(303);
    expect(new URL(ok.headers.get('location')!).searchParams.get('code')).toMatch(/^oac_/);
    expect((await consent(clientId, p.challenge, { code: await hotp(secret, s0 + 1) })).status).toBe(401);
  });
});
