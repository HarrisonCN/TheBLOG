/**
 * 1.92 MCP OAuth 2.1 授权服务器（和 /mcp 同一个 Worker、同一个域名）。
 *
 * 为什么要有：Claude（网页、桌面、手机、Cowork）的自定义连接器只填一个服务器地址，不能填自定义的 Authorization 头，
 * 它按 MCP 授权规范走 OAuth：/mcp 回 401 + WWW-Authenticate(resource_metadata) → 受保护资源元数据（RFC 9728）
 * → 授权服务器元数据（RFC 8414）→ 动态客户端注册（RFC 7591）或客户端元数据文档（CIMD）→ 授权码 + PKCE(S256)
 * + resource（RFC 8707）→ 访问令牌 / 刷新令牌。
 *
 * 安全取舍：
 * - 只有站长能授权：同意页本身就要输入后台密码（和后台登录同一套按 IP 限流），开了二次验证还要验证码
 *   （同一套限流 + 防重放）。不依赖后台 Cookie（SameSite=Strict 的 Cookie 在从 claude.ai 跳过来时不会带上）。
 * - 同意页的参数先在 GET 时校验，再签名放进隐藏字段；POST 只认签名过的参数，篡改无效。
 * - 回调地址：只允许 https，以及 RFC 8252 的本机回环 http（localhost / 127.0.0.1 / [::1]，端口不限，给 Claude Code 用）。
 *   必须和注册（或元数据文档）里的地址完全一致；client_id 或回调不对时只显示错误页，绝不跳转（防开放重定向）。
 * - 令牌只存 SHA-256；访问令牌 1 小时，刷新令牌 30 天不用就失效，每次刷新都轮换；旧刷新令牌或用过的授权码
 *   再被使用 → 直接吊销整条授权（OAuth 2.1 的重放检测）。访问令牌绑定 resource（本站 /mcp），别的资源不认。
 * - 作用域沿用 L20 的分级：read-public / moderator / admin（站长登录没有会员身份，「作者」级只对会员令牌有意义，所以不提供）。
 *   默认请求 admin：连接 Claude 的目的就是写文章、管网站，这些工具都要站长权限；同意页上可以降级。
 * - 后台「二次验证」页能看到并撤销所有授权；授权、拒绝、撤销、重放都写进后台安全记录，工具调用写 oauth_audit。
 */
import type { Env } from './env';
import { HttpError, json } from './http';
import { b64urlEncode, b64urlDecode, randomToken, sha256Hex, timingSafeEqual, verifyPassword } from './crypto';
import { checkRateLimit, clientIp, recordFailure } from './auth';
import { adminAudit, adminTotpEnabled, verifyAdminSecondFactor } from './security';
import { ipKey, rateLimit } from './community';
import { isPrivateHost, SCOPE_LABEL, type McpScope } from '@blog/core/open-core';
import type { McpAuth } from './open';

// ============================================================ 常量
/** OAuth 授权能给出的作用域（低 → 高）。 */
export const OAUTH_SCOPES = ['read-public', 'moderator', 'admin'] as const satisfies readonly McpScope[];
export type OAuthScope = (typeof OAUTH_SCOPES)[number];
/** 同意页上的说明（站长授权，没有会员身份，所以和会员令牌的说明不同）。 */
const OAUTH_NOTE: Record<OAuthScope, string> = {
  admin: '全部站长工具：写文章、发布、改设置、管理站点内容和社区。',
  moderator: '只能查看审核队列，处理作品 / 评论 / Webmention；不能写文章或改设置。',
  'read-public': '只能读取公开文章、作品、话题和主页；不能写入任何东西。',
};
/** 401 质询里请求的作用域：连接 Claude 的目的就是写文章、管网站。 */
export const DEFAULT_SCOPE: OAuthScope = 'admin';
export const ACCESS_TTL = 3600;
export const REFRESH_IDLE_TTL = 30 * 86_400;
export const CODE_TTL = 120;
const REQ_TTL = 600;
const CIMD_CACHE = 86_400;
const CIMD_MAX_BYTES = 64 * 1024;
const MAX_REDIRECTS = 5;

const NO_STORE = { 'cache-control': 'no-store', pragma: 'no-cache' };
const nowSec = () => Math.floor(Date.now() / 1000);
const enc = new TextEncoder();

export const issuerOf = (url: URL) => url.origin;
/** 本站 MCP 服务器的规范 URI（RFC 8707 / RFC 9728 的 resource）。 */
export const resourceOf = (url: URL) => `${url.origin}/mcp`;
export const prmUrlOf = (url: URL) => `${url.origin}/.well-known/oauth-protected-resource/mcp`;

const scopeRank = (s: OAuthScope) => OAUTH_SCOPES.indexOf(s);
/** 解析 scope 参数：忽略 offline_access 和不认识的值，取认识的里面最高的一级；一个都没有 → null。 */
export function parseScope(raw: string | null | undefined): OAuthScope | null {
  let best: OAuthScope | null = null;
  for (const s of (raw ?? '').split(/\s+/)) {
    if ((OAUTH_SCOPES as readonly string[]).includes(s) && (!best || scopeRank(s as OAuthScope) > scopeRank(best))) best = s as OAuthScope;
  }
  return best;
}

/** 规范化 resource：小写 scheme / host，去掉末尾斜杠。 */
export function normResource(s: string): string | null {
  try {
    const u = new URL(s);
    if (u.hash) return null;
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}${u.search}`.toLowerCase();
  } catch {
    return null;
  }
}

// ============================================================ 回调地址
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
export function isLoopback(u: URL): boolean {
  return u.protocol === 'http:' && LOOPBACK.has(u.hostname);
}
/** 注册时允许的回调：https（非内网主机），或本机回环 http；不能带 fragment / 用户信息。 */
export function validRedirectUri(s: unknown): s is string {
  if (typeof s !== 'string' || s.length > 512) return false;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return false;
  }
  if (u.hash || u.username || u.password || s.includes('#')) return false;
  if (u.protocol === 'https:') return !!u.hostname && !isPrivateHost(u.hostname);
  return isLoopback(u);
}
/** 请求里的回调必须和登记的完全一致；本机回环地址按 RFC 8252 §7.3 不比较端口。 */
export function redirectMatches(registered: string[], given: string): boolean {
  if (registered.includes(given)) return true;
  let g: URL;
  try {
    g = new URL(given);
  } catch {
    return false;
  }
  if (!isLoopback(g) || g.hash || g.username || g.password) return false;
  return registered.some((r) => {
    try {
      const u = new URL(r);
      return isLoopback(u) && u.hostname === g.hostname && u.pathname === g.pathname && u.search === g.search;
    } catch {
      return false;
    }
  });
}

// ============================================================ 客户端
interface ClientRow { client_id: string; kind: 'dcr' | 'cimd'; client_name: string; client_uri: string; redirect_uris: string; created_at: number; fetched_at: number | null; last_used_at: number | null }
export interface OAuthClient { clientId: string; kind: 'dcr' | 'cimd'; name: string; redirectUris: string[] }
const toClient = (r: ClientRow): OAuthClient => ({ clientId: r.client_id, kind: r.kind, name: r.client_name, redirectUris: JSON.parse(r.redirect_uris) as string[] });

const cleanName = (s: unknown, fallback: string) =>
  (typeof s === 'string' ? s : '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .slice(0, 80) || fallback;

/** CIMD：client_id 是 https 地址（要有路径），不跟随跳转，不访问内网。 */
export function isCimdClientId(id: string): boolean {
  if (!id.startsWith('https://') || id.length > 512) return false;
  try {
    const u = new URL(id);
    return u.href === id && u.pathname !== '/' && !u.hash && !u.username && !u.password && !/\/\.\.?(\/|$)/.test(u.pathname);
  } catch {
    return false;
  }
}

async function fetchCimd(env: Env, clientId: string): Promise<OAuthClient | null> {
  const u = new URL(clientId);
  if (isPrivateHost(u.hostname) && env.WEBMENTION_ALLOW_PRIVATE !== 'true') return null;
  let res: Response;
  try {
    res = await fetch(clientId, { redirect: 'manual', signal: AbortSignal.timeout(5000), headers: { accept: 'application/json' } });
  } catch {
    return null;
  }
  if (res.status !== 200) {
    await res.body?.cancel().catch(() => undefined);
    return null;
  }
  const buf = await res.arrayBuffer().catch(() => null);
  if (!buf || buf.byteLength > CIMD_MAX_BYTES) return null;
  let doc: Record<string, unknown>;
  try {
    doc = JSON.parse(new TextDecoder().decode(buf)) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!doc || typeof doc !== 'object' || doc.client_id !== clientId) return null;
  const uris = doc.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > MAX_REDIRECTS * 2 || !uris.every(validRedirectUri)) return null;
  const auth = doc.token_endpoint_auth_method;
  if (auth !== undefined && auth !== 'none') return null; // 只支持公共客户端（PKCE）
  const name = cleanName(doc.client_name, u.host);
  const clientUri = typeof doc.client_uri === 'string' ? doc.client_uri.slice(0, 300) : '';
  const t = nowSec();
  await env.DB.prepare(
    `INSERT INTO oauth_clients (client_id, kind, client_name, client_uri, redirect_uris, created_at, fetched_at) VALUES (?, 'cimd', ?, ?, ?, ?, ?)
     ON CONFLICT(client_id) DO UPDATE SET client_name = excluded.client_name, client_uri = excluded.client_uri, redirect_uris = excluded.redirect_uris, fetched_at = excluded.fetched_at`,
  )
    .bind(clientId, name, clientUri, JSON.stringify(uris), t, t)
    .run();
  return { clientId, kind: 'cimd', name, redirectUris: uris as string[] };
}

export async function resolveClient(env: Env, clientId: string): Promise<OAuthClient | null> {
  if (!clientId || clientId.length > 512) return null;
  const row = await env.DB.prepare('SELECT * FROM oauth_clients WHERE client_id = ?').bind(clientId).first<ClientRow>();
  if (isCimdClientId(clientId)) {
    if (row && row.kind === 'cimd' && row.fetched_at && nowSec() - row.fetched_at < CIMD_CACHE) return toClient(row);
    return fetchCimd(env, clientId);
  }
  return row && row.kind === 'dcr' ? toClient(row) : null;
}

/** POST /api/oauth/register（RFC 7591）：只登记公共客户端。 */
export async function registerClient(req: Request, env: Env): Promise<Response> {
  await rateLimit(env, 'oauth-register', await ipKey(req, env), 20, 3600, '注册太频繁，请稍后再试');
  await rateLimit(env, 'oauth-register-all', 'all', 300, 86_400, '今天注册的应用太多了');
  const ct = (req.headers.get('content-type') ?? '').toLowerCase();
  const text = await req.text();
  if (!ct.includes('application/json') || text.length > 16 * 1024) return regError('invalid_client_metadata', '请求体必须是不超过 16 KB 的 JSON');
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return regError('invalid_client_metadata', 'JSON 格式错误');
  }
  if (!b || typeof b !== 'object') return regError('invalid_client_metadata', 'JSON 格式错误');
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > MAX_REDIRECTS || !uris.every(validRedirectUri)) {
    return regError('invalid_redirect_uri', `redirect_uris 必须是 1–${MAX_REDIRECTS} 个 https 地址（或本机回环 http 地址）`);
  }
  const grants = b.grant_types ?? ['authorization_code'];
  if (!Array.isArray(grants) || !grants.every((g) => g === 'authorization_code' || g === 'refresh_token')) return regError('invalid_client_metadata', 'grant_types 只支持 authorization_code / refresh_token');
  const rtypes = b.response_types ?? ['code'];
  if (!Array.isArray(rtypes) || !rtypes.every((r) => r === 'code')) return regError('invalid_client_metadata', 'response_types 只支持 code');
  const t = nowSec();
  // 顺手清掉注册后 7 天都没用过的客户端
  await env.DB.prepare("DELETE FROM oauth_clients WHERE kind = 'dcr' AND last_used_at IS NULL AND created_at < ?").bind(t - 7 * 86_400).run();
  const clientId = `dcr_${randomToken(24)}`;
  const name = cleanName(b.client_name, '未命名应用');
  const clientUri = typeof b.client_uri === 'string' && b.client_uri.startsWith('https://') ? b.client_uri.slice(0, 300) : '';
  await env.DB.prepare("INSERT INTO oauth_clients (client_id, kind, client_name, client_uri, redirect_uris, created_at) VALUES (?, 'dcr', ?, ?, ?, ?)")
    .bind(clientId, name, clientUri, JSON.stringify(uris), t)
    .run();
  return json(
    {
      client_id: clientId,
      client_id_issued_at: t,
      client_name: name,
      ...(clientUri ? { client_uri: clientUri } : {}),
      redirect_uris: uris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    { status: 201, headers: NO_STORE },
  );
}
const regError = (error: string, desc: string) => json({ error, error_description: desc }, { status: 400, headers: NO_STORE });

// ============================================================ 元数据
export function protectedResourceMetadata(url: URL) {
  return {
    resource: resourceOf(url),
    authorization_servers: [issuerOf(url)],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ['header'],
    resource_name: 'Winston 的博客',
    resource_documentation: 'https://github.com/HarrisonCN/theblog/blob/main/docs/mcp-oauth.md',
  };
}
export function authorizationServerMetadata(url: URL) {
  const o = issuerOf(url);
  return {
    issuer: o,
    authorization_endpoint: `${o}/api/oauth/authorize`,
    token_endpoint: `${o}/api/oauth/token`,
    registration_endpoint: `${o}/api/oauth/register`,
    revocation_endpoint: `${o}/api/oauth/revoke`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [...OAUTH_SCOPES, 'offline_access'],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
    service_documentation: 'https://github.com/HarrisonCN/theblog/blob/main/docs/mcp-oauth.md',
  };
}
/** /mcp 的 401 / 403 质询头。 */
export function bearerChallenge(url: URL, error?: 'invalid_token' | 'insufficient_scope'): string {
  return [`Bearer resource_metadata="${prmUrlOf(url)}"`, `scope="${DEFAULT_SCOPE}"`, ...(error ? [`error="${error}"`] : [])].join(', ');
}

// ============================================================ 同意页参数签名
interface AuthzReq { c: string; r: string; cc: string; s: string; sc: OAuthScope; res: string; exp: number }
async function hmac(env: Env, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(`${env.JWT_SECRET}|oauth-authorize`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64urlEncode(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}
async function signReq(env: Env, r: AuthzReq): Promise<string> {
  const p = b64urlEncode(enc.encode(JSON.stringify(r)));
  return `${p}.${await hmac(env, p)}`;
}
async function verifyReq(env: Env, token: string): Promise<AuthzReq | null> {
  const [p, sig] = token.split('.');
  if (!p || !sig || token.length > 4096) return null;
  if (!timingSafeEqual(sig, await hmac(env, p))) return null;
  try {
    const r = JSON.parse(new TextDecoder().decode(b64urlDecode(p))) as AuthzReq;
    return typeof r.exp === 'number' && r.exp > nowSec() ? r : null;
  } catch {
    return null;
  }
}

// ============================================================ 授权端点
function redirectWith(base: string, params: Record<string, string | undefined>): Response {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') u.searchParams.set(k, v);
  return new Response(null, { status: 303, headers: { location: u.href, ...NO_STORE } });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const PAGE_CSS = `:root{color-scheme:light dark;--bg:#f8f9fb;--fg:#0f1115;--mut:#5b6170;--card:#fff;--line:#e3e6ec;--acc:#1f5cff;--warn:#9a5b00;--warnbg:#fff4e0;--err:#b42318;--errbg:#fdecea}
@media (prefers-color-scheme:dark){:root{--bg:#050608;--fg:#eef0f4;--mut:#9aa1af;--card:#0e1014;--line:#23262d;--acc:#6b9bff;--warn:#f3b65b;--warnbg:#2a1f0d;--err:#ff8a80;--errbg:#2c1212}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font:15px/1.6 Inter,"SF Pro Text",system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px}
main{width:100%;max-width:460px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:28px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 12px 40px rgba(0,0,0,.06)}
h1{font-size:20px;line-height:1.35;margin:0 0 6px}p{margin:0 0 12px}.mut{color:var(--mut);font-size:13px}
.kv{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:16px 0;padding:14px;border:1px solid var(--line);border-radius:12px;font-size:14px}.kv b{font-weight:600;word-break:break-all}.kv span{color:var(--mut)}
.host{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:15px}
fieldset{border:0;padding:0;margin:16px 0}legend{font-weight:600;margin-bottom:8px}
label.opt{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;margin-bottom:8px;cursor:pointer}label.opt small{grid-column:2;color:var(--mut);font-size:12.5px}
label.f{display:block;font-weight:600;margin:14px 0 6px}input[type=password],input[type=text]{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:transparent;color:inherit}
input:focus-visible,button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.btns{display:flex;gap:10px;margin-top:20px}button{flex:1;font:inherit;font-weight:600;padding:11px 14px;border-radius:12px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}button.pri{background:var(--acc);border-color:var(--acc);color:#fff}
.warn{background:var(--warnbg);color:var(--warn);border-radius:10px;padding:10px 12px;font-size:13.5px}.err{background:var(--errbg);color:var(--err);border-radius:10px;padding:10px 12px;font-size:14px}`;

function page(title: string, body: string, status = 200, formTarget?: string): Response {
  const formAction = ["'self'", ...(formTarget ? [formTarget] : [])].join(' ');
  return new Response(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${PAGE_CSS}</style></head><body><main>${body}</main></body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; form-action ${formAction}; frame-ancestors 'none'; base-uri 'none'`,
      ...NO_STORE,
    },
  });
}
const errorPage = (msg: string, status = 400) => page('无法连接', `<h1>无法连接博客</h1><p class="err" role="alert">${esc(msg)}</p><p class="mut">请回到发起连接的应用重新连接。这个页面不会跳转到别处。</p>`, status);

interface ConsentOpts { client: OAuthClient; r: AuthzReq; reqToken: string; totp: boolean; error?: string }
function consentPage(o: ConsentOpts, status = 200): Response {
  const ru = new URL(o.r.r);
  const host = ru.host;
  const loop = isLoopback(ru);
  const who = o.client.kind === 'cimd' ? `应用身份由 <b class="host">${esc(new URL(o.client.clientId).host)}</b> 上的元数据文档证明` : '应用名称是它自己报的，无法核实；请以下面的「完成后返回」地址为准';
  const levels = OAUTH_SCOPES.filter((s) => scopeRank(s) <= scopeRank(o.r.sc)).reverse();
  const opts = levels
    .map((s) => `<label class="opt"><input type="radio" name="scope" value="${s}"${s === o.r.sc ? ' checked' : ''}><span>${esc(SCOPE_LABEL[s])}</span><small>${esc(OAUTH_NOTE[s])}</small></label>`)
    .join('');
  const body = `<h1>「${esc(o.client.name)}」想连接你的博客</h1>
<p class="mut">${who}。</p>
<div class="kv"><span>完成后返回</span><b class="host">${esc(host)}</b><span>连接到</span><b class="host">${esc(new URL(o.r.res).host)}/mcp</b></div>
${loop ? '<p class="warn" role="note">回调地址是这台电脑本机（localhost）。任何本机程序都能冒充这个应用：只有你刚刚在自己电脑上用 Claude Code 之类的工具发起连接时才允许。</p>' : ''}
${o.error ? `<p class="err" role="alert">${esc(o.error)}</p>` : ''}
<form method="post" action="/api/oauth/authorize" autocomplete="off">
<input type="hidden" name="req" value="${esc(o.reqToken)}">
<fieldset><legend>给它的权限</legend>${opts}</fieldset>
<p class="mut">访问令牌 1 小时有效、自动续期；30 天不用自动失效。随时可以在后台「二次验证」页撤销。删除类操作仍会先请你确认（如果应用支持）。</p>
<label class="f" for="pw">后台密码</label><input id="pw" type="password" name="password" autocomplete="current-password" required maxlength="256" autofocus>
${o.totp ? '<label class="f" for="otp">二次验证码（或恢复码）</label><input id="otp" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" required maxlength="20">' : ''}
<div class="btns"><button type="submit" name="action" value="deny" formnovalidate>拒绝</button><button class="pri" type="submit" name="action" value="allow">允许连接</button></div>
</form>`;
  return page('连接 Winston 的博客', body, status, ru.origin);
}

/** GET /api/oauth/authorize */
export async function authorizeGet(req: Request, env: Env, url: URL): Promise<Response> {
  if (!env.JWT_SECRET || !env.ADMIN_PASSWORD_HASH) return errorPage('服务端还没有配置后台密码，暂时不能授权。', 503);
  const q = url.searchParams;
  const clientId = q.get('client_id') ?? '';
  const client = await resolveClient(env, clientId);
  if (!client) return errorPage('不认识这个应用（client_id 无效或元数据文档取不到）。');
  let redirect = q.get('redirect_uri') ?? '';
  if (!redirect && client.redirectUris.length === 1) redirect = client.redirectUris[0]!;
  if (!redirect || !redirectMatches(client.redirectUris, redirect)) return errorPage('回调地址和这个应用登记的不一致。');
  const state = q.get('state') ?? undefined;
  const iss = issuerOf(url);
  const fail = (error: string, desc: string) => redirectWith(redirect, { error, error_description: desc, state, iss });
  if (q.get('response_type') !== 'code') return fail('unsupported_response_type', 'only response_type=code is supported');
  const cc = q.get('code_challenge') ?? '';
  if (q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(cc)) return fail('invalid_request', 'PKCE with code_challenge_method=S256 is required');
  const resource = resourceOf(url);
  const askedRes = q.get('resource');
  if (askedRes && normResource(askedRes) !== normResource(resource)) return fail('invalid_target', `resource must be ${resource}`);
  if ((state?.length ?? 0) > 1024) return fail('invalid_request', 'state too long');
  const r: AuthzReq = { c: client.clientId, r: redirect, cc, s: state ?? '', sc: parseScope(q.get('scope')) ?? DEFAULT_SCOPE, res: resource, exp: nowSec() + REQ_TTL };
  return consentPage({ client, r, reqToken: await signReq(env, r), totp: await adminTotpEnabled(env) });
}

/** POST /api/oauth/authorize：同意页提交（密码 + 二次验证码 + 选择的权限）。 */
export async function authorizePost(req: Request, env: Env, url: URL): Promise<Response> {
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return errorPage('请求来源不对。', 403);
  if (!(req.headers.get('content-type') ?? '').toLowerCase().includes('application/x-www-form-urlencoded')) return errorPage('请求格式不对。', 415);
  const text = await req.text();
  if (text.length > 8192) return errorPage('请求太大。', 413);
  const f = new URLSearchParams(text);
  const reqToken = f.get('req') ?? '';
  const r = await verifyReq(env, reqToken);
  if (!r) return errorPage('这个授权页面已经过期，请回到 Claude 重新连接。');
  const client = await resolveClient(env, r.c);
  if (!client || !redirectMatches(client.redirectUris, r.r)) return errorPage('不认识这个应用。');
  const iss = issuerOf(url);
  const audit = adminAudit(req, env);
  const label = `${client.name} → ${new URL(r.r).host}`;
  if (f.get('action') !== 'allow') {
    await audit('oauth_denied', label);
    return redirectWith(r.r, { error: 'access_denied', error_description: 'the site owner denied the request', state: r.s, iss });
  }
  const totp = await adminTotpEnabled(env);
  const again = (error: string, status: number) => consentPage({ client, r, reqToken, totp, error }, status);
  // 第一步：后台密码（和后台登录同一张按 IP 的失败计数表）
  const now = nowSec();
  const ip = clientIp(req);
  try {
    await checkRateLimit(env, ip, now);
  } catch (e) {
    if (e instanceof HttpError) return again(e.message, e.status);
    throw e;
  }
  const password = f.get('password') ?? '';
  if (!password || password.length > 256 || !(await verifyPassword(password, env.ADMIN_PASSWORD_HASH))) {
    await recordFailure(env, ip, now);
    await audit('admin_login_failed', 'oauth');
    return again('密码不对。', 401);
  }
  // 第二步：二次验证（开启时）
  try {
    const used = await verifyAdminSecondFactor(req, env, f.get('code') ?? '');
    if (!used) {
      await audit('admin_2fa_failed', 'oauth');
      return again('二次验证码或恢复码不对。', 401);
    }
    if (used === 'recovery') await audit('admin_recovery_used', 'oauth');
  } catch (e) {
    if (e instanceof HttpError) return again(e.message, e.status);
    throw e;
  }
  await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
  const chosen = f.get('scope');
  const scope = (OAUTH_SCOPES as readonly string[]).includes(chosen ?? '') && scopeRank(chosen as OAuthScope) <= scopeRank(r.sc) ? (chosen as OAuthScope) : r.sc;
  const code = `oac_${randomToken(32)}`;
  const t = nowSec();
  await env.DB.prepare('DELETE FROM oauth_codes WHERE expires_at < ?').bind(t - 86_400).run();
  await env.DB.prepare('INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, code_challenge, scope, resource, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(await sha256Hex(code), client.clientId, r.r, r.cc, scope, r.res, t, t + CODE_TTL)
    .run();
  await audit('oauth_authorized', `${label} · ${scope}`);
  return redirectWith(r.r, { code, state: r.s, iss });
}

// ============================================================ 令牌端点
const tokenError = (error: string, desc: string, status = 400) => json({ error, error_description: desc }, { status, headers: NO_STORE });

interface GrantRow { id: number; client_id: string; client_name: string; redirect_host: string; scope: OAuthScope; resource: string; access_hash: string | null; access_expires_at: number | null; refresh_hash: string | null; prev_refresh_hash: string | null; refresh_expires_at: number | null; created_at: number; last_used_at: number | null; revoked_at: number | null; revoked_reason: string }

async function issuePair(): Promise<{ access: string; refresh: string; accessHash: string; refreshHash: string }> {
  const access = `oat_${randomToken(32)}`;
  const refresh = `ort_${randomToken(32)}`;
  return { access, refresh, accessHash: await sha256Hex(access), refreshHash: await sha256Hex(refresh) };
}
const tokenBody = (p: { access: string; refresh: string }, scope: string) => ({ access_token: p.access, token_type: 'Bearer', expires_in: ACCESS_TTL, refresh_token: p.refresh, scope });

async function revokeGrantRow(env: Env, id: number, reason: string): Promise<boolean> {
  const r = await env.DB.prepare('UPDATE oauth_grants SET revoked_at = ?, revoked_reason = ?, access_hash = NULL, refresh_hash = NULL WHERE id = ? AND revoked_at IS NULL').bind(nowSec(), reason, id).run();
  return !!r.meta.changes;
}

/** PKCE S256：BASE64URL(SHA256(code_verifier)) == code_challenge */
async function pkceOk(verifier: string, challenge: string): Promise<boolean> {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(verifier)));
  return timingSafeEqual(b64urlEncode(d), challenge);
}

/** 公共客户端：client_id 在表单里，或者在 Basic 头的用户名里（密码忽略）。 */
function clientIdFrom(req: Request, f: URLSearchParams): string {
  const body = f.get('client_id');
  if (body) return body;
  const m = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(req.headers.get('authorization') ?? '');
  if (!m) return '';
  try {
    return decodeURIComponent(atob(m[1]!).split(':')[0] ?? '');
  } catch {
    return '';
  }
}

/** POST /api/oauth/token */
export async function tokenEndpoint(req: Request, env: Env, url: URL): Promise<Response> {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().includes('application/x-www-form-urlencoded')) return tokenError('invalid_request', 'Content-Type must be application/x-www-form-urlencoded');
  await rateLimit(env, 'oauth-token', await ipKey(req, env), 60, 60, 'too many token requests');
  const text = await req.text();
  if (text.length > 8192) return tokenError('invalid_request', 'request too large');
  const f = new URLSearchParams(text);
  const clientId = clientIdFrom(req, f);
  const grantType = f.get('grant_type');
  const t = nowSec();
  const askedRes = f.get('resource');
  const audit = adminAudit(req, env);

  if (grantType === 'authorization_code') {
    const code = f.get('code') ?? '';
    if (!code.startsWith('oac_') || code.length > 100) return tokenError('invalid_grant', 'invalid authorization code');
    const hash = await sha256Hex(code);
    const row = await env.DB.prepare('SELECT * FROM oauth_codes WHERE code_hash = ?').bind(hash).first<{ client_id: string; redirect_uri: string; code_challenge: string; scope: OAuthScope; resource: string; expires_at: number; used_at: number | null; grant_id: number | null }>();
    if (!row) return tokenError('invalid_grant', 'invalid authorization code');
    if (row.used_at) {
      // 授权码被重复兑换：可能被截获 → 吊销由它产生的授权
      if (row.grant_id && (await revokeGrantRow(env, row.grant_id, 'code_reuse'))) await audit('oauth_token_reuse', 'code');
      return tokenError('invalid_grant', 'authorization code already used');
    }
    // 先作废（原子）再校验：校验失败的授权码也不能再试
    const used = await env.DB.prepare('UPDATE oauth_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL').bind(t, hash).run();
    if (!used.meta.changes) return tokenError('invalid_grant', 'authorization code already used');
    if (row.expires_at < t) return tokenError('invalid_grant', 'authorization code expired');
    if (!clientId || clientId !== row.client_id) return tokenError('invalid_grant', 'client_id does not match');
    if ((f.get('redirect_uri') ?? '') !== row.redirect_uri) return tokenError('invalid_grant', 'redirect_uri does not match');
    if (!(await pkceOk(f.get('code_verifier') ?? '', row.code_challenge))) return tokenError('invalid_grant', 'PKCE verification failed');
    if (askedRes && normResource(askedRes) !== normResource(row.resource)) return tokenError('invalid_target', 'resource does not match');
    const client = await resolveClient(env, row.client_id);
    const p = await issuePair();
    const g = await env.DB.prepare(
      `INSERT INTO oauth_grants (client_id, client_name, redirect_host, scope, resource, access_hash, access_expires_at, refresh_hash, refresh_expires_at, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
      .bind(row.client_id, client?.name ?? '', new URL(row.redirect_uri).host, row.scope, row.resource, p.accessHash, t + ACCESS_TTL, p.refreshHash, t + REFRESH_IDLE_TTL, t, t)
      .first<{ id: number }>();
    await env.DB.batch([
      env.DB.prepare('UPDATE oauth_codes SET grant_id = ? WHERE code_hash = ?').bind(g!.id, hash),
      env.DB.prepare('UPDATE oauth_clients SET last_used_at = ? WHERE client_id = ?').bind(t, row.client_id),
    ]);
    return json(tokenBody(p, row.scope), { headers: NO_STORE });
  }

  if (grantType === 'refresh_token') {
    const rt = f.get('refresh_token') ?? '';
    if (!rt.startsWith('ort_') || rt.length > 100) return tokenError('invalid_grant', 'invalid refresh token');
    const hash = await sha256Hex(rt);
    const g = await env.DB.prepare('SELECT * FROM oauth_grants WHERE refresh_hash = ?').bind(hash).first<GrantRow>();
    if (!g) {
      // 已轮换掉的旧刷新令牌又出现了：可能被盗 → 吊销整条授权
      const old = await env.DB.prepare('SELECT id FROM oauth_grants WHERE prev_refresh_hash = ? AND revoked_at IS NULL').bind(hash).first<{ id: number }>();
      if (old && (await revokeGrantRow(env, old.id, 'refresh_reuse'))) await audit('oauth_token_reuse', 'refresh');
      return tokenError('invalid_grant', 'invalid refresh token');
    }
    if (g.revoked_at || !g.refresh_expires_at || g.refresh_expires_at < t) return tokenError('invalid_grant', 'refresh token expired or revoked');
    if (!clientId || clientId !== g.client_id) return tokenError('invalid_grant', 'client_id does not match');
    if (askedRes && normResource(askedRes) !== normResource(g.resource)) return tokenError('invalid_target', 'resource does not match');
    const asked = parseScope(f.get('scope'));
    if (asked && scopeRank(asked) > scopeRank(g.scope)) return tokenError('invalid_scope', 'cannot widen scope on refresh');
    const p = await issuePair();
    const r = await env.DB.prepare(
      'UPDATE oauth_grants SET access_hash = ?, access_expires_at = ?, prev_refresh_hash = refresh_hash, refresh_hash = ?, refresh_expires_at = ?, last_used_at = ? WHERE id = ? AND refresh_hash = ? AND revoked_at IS NULL',
    )
      .bind(p.accessHash, t + ACCESS_TTL, p.refreshHash, t + REFRESH_IDLE_TTL, t, g.id, hash)
      .run();
    if (!r.meta.changes) return tokenError('invalid_grant', 'invalid refresh token');
    return json(tokenBody(p, g.scope), { headers: NO_STORE });
  }

  return tokenError('unsupported_grant_type', 'grant_type must be authorization_code or refresh_token');
}

/** POST /api/oauth/revoke（RFC 7009）：不管令牌是否有效都回 200。 */
export async function revokeEndpoint(req: Request, env: Env): Promise<Response> {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().includes('application/x-www-form-urlencoded')) return tokenError('invalid_request', 'Content-Type must be application/x-www-form-urlencoded');
  await rateLimit(env, 'oauth-revoke', await ipKey(req, env), 60, 60, 'too many requests');
  const text = await req.text();
  if (text.length > 8192) return tokenError('invalid_request', 'request too large');
  const f = new URLSearchParams(text);
  const tok = f.get('token') ?? '';
  const clientId = clientIdFrom(req, f);
  if (/^o[ar]t_/.test(tok) && tok.length <= 100) {
    const h = await sha256Hex(tok);
    const g = await env.DB.prepare('SELECT id, client_id, client_name, redirect_host FROM oauth_grants WHERE (access_hash = ? OR refresh_hash = ?) AND revoked_at IS NULL').bind(h, h).first<{ id: number; client_id: string; client_name: string; redirect_host: string }>();
    if (g && (!clientId || clientId === g.client_id) && (await revokeGrantRow(env, g.id, 'client'))) await adminAudit(req, env)('oauth_revoked', `${g.client_name} → ${g.redirect_host}（应用自己断开）`);
  }
  return new Response(null, { status: 200, headers: NO_STORE });
}

// ============================================================ /mcp：校验访问令牌
/** 访问令牌（oat_…）→ McpAuth；无效、过期、已撤销、或不是发给本站 /mcp 的 → null。 */
export async function verifyOAuthToken(req: Request, env: Env, url: URL): Promise<McpAuth | null> {
  const m = /^Bearer\s+(oat_[A-Za-z0-9_-]{32,64})$/i.exec(req.headers.get('authorization') ?? '');
  if (!m) return null;
  let g: Pick<GrantRow, 'id' | 'scope' | 'resource' | 'access_expires_at' | 'last_used_at'> | null;
  try {
    g = await env.DB.prepare('SELECT id, scope, resource, access_expires_at, last_used_at FROM oauth_grants WHERE access_hash = ? AND revoked_at IS NULL').bind(await sha256Hex(m[1]!)).first();
  } catch {
    return null; // 迁移前没有表
  }
  const t = nowSec();
  if (!g || !g.access_expires_at || g.access_expires_at <= t) return null;
  if (normResource(g.resource) !== normResource(resourceOf(url))) return null;
  if (!(OAUTH_SCOPES as readonly string[]).includes(g.scope)) return null;
  if (!g.last_used_at || t - g.last_used_at >= 60) await env.DB.prepare('UPDATE oauth_grants SET last_used_at = ? WHERE id = ?').bind(t, g.id).run();
  return { scope: g.scope, memberId: null, tokenId: null, grantId: g.id };
}

// ============================================================ 后台：查看 / 撤销授权
export interface GrantView { id: number; clientName: string; clientKind: 'dcr' | 'cimd' | null; clientId: string; redirectHost: string; scope: OAuthScope; scopeLabel: string; createdAt: number; lastUsedAt: number | null; refreshExpiresAt: number | null; active: boolean; revokedAt: number | null; revokedReason: string; calls: number }

export async function listGrants(env: Env): Promise<{ grants: GrantView[]; endpoint: string | null }> {
  const t = nowSec();
  const { results } = await env.DB.prepare(
    `SELECT g.*, c.kind AS client_kind, (SELECT COUNT(*) FROM oauth_audit a WHERE a.grant_id = g.id) AS calls
     FROM oauth_grants g LEFT JOIN oauth_clients c ON c.client_id = g.client_id
     WHERE g.revoked_at IS NULL OR g.revoked_at > ? ORDER BY g.id DESC LIMIT 50`,
  )
    .bind(t - 30 * 86_400)
    .all<GrantRow & { client_kind: 'dcr' | 'cimd' | null; calls: number }>();
  return {
    grants: results.map((g) => ({
      id: g.id,
      clientName: g.client_name || '未命名应用',
      clientKind: g.client_kind,
      clientId: g.client_kind === 'cimd' ? g.client_id : '',
      redirectHost: g.redirect_host,
      scope: g.scope,
      scopeLabel: SCOPE_LABEL[g.scope] ?? g.scope,
      createdAt: g.created_at,
      lastUsedAt: g.last_used_at,
      refreshExpiresAt: g.refresh_expires_at,
      active: !g.revoked_at && !!g.refresh_expires_at && g.refresh_expires_at > t,
      revokedAt: g.revoked_at,
      revokedReason: g.revoked_reason,
      calls: g.calls,
    })),
    endpoint: null,
  };
}

export async function adminRevokeGrant(req: Request, env: Env, id: number): Promise<{ ok: true; revoked: boolean }> {
  const g = await env.DB.prepare('SELECT client_name, redirect_host FROM oauth_grants WHERE id = ?').bind(id).first<{ client_name: string; redirect_host: string }>();
  if (!g) throw new HttpError(404, 'not_found', '授权不存在');
  const revoked = await revokeGrantRow(env, id, 'admin');
  if (revoked) await adminAudit(req, env)('oauth_revoked', `${g.client_name} → ${g.redirect_host}`);
  return { ok: true, revoked };
}

export async function adminRevokeAll(req: Request, env: Env): Promise<{ ok: true; revoked: number }> {
  const r = await env.DB.prepare("UPDATE oauth_grants SET revoked_at = ?, revoked_reason = 'admin_all', access_hash = NULL, refresh_hash = NULL WHERE revoked_at IS NULL").bind(nowSec()).run();
  const n = r.meta.changes ?? 0;
  if (n) await adminAudit(req, env)('oauth_revoked', `全部（${n} 个）`);
  return { ok: true, revoked: n };
}

/** 后台路由（已通过 requireAdmin）：sub = /oauth/… */
export async function routeAdminOAuth(req: Request, env: Env, sub: string, url: URL): Promise<Response | null> {
  if (!sub.startsWith('/oauth/')) return null;
  const m = req.method;
  let mt: RegExpExecArray | null;
  if (sub === '/oauth/grants' && m === 'GET') {
    const out = await listGrants(env);
    return json({ ...out, endpoint: resourceOf(url) }, { headers: NO_STORE });
  }
  if (sub === '/oauth/grants/revoke-all' && m === 'POST') return json(await adminRevokeAll(req, env), { headers: NO_STORE });
  if ((mt = /^\/oauth\/grants\/(\d{1,12})$/.exec(sub)) && m === 'DELETE') return json(await adminRevokeGrant(req, env, Number(mt[1])), { headers: NO_STORE });
  return null;
}

// ============================================================ 公开路由
/** /.well-known/oauth-* 与 /api/oauth/*；不是这些路径 → null。 */
export async function routeOAuth(req: Request, env: Env, path: string, url: URL): Promise<Response | null> {
  const m = req.method;
  const meta = (data: unknown) => json(data, { headers: { 'cache-control': 'public, max-age=300' } });
  if (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/mcp') {
    if (m !== 'GET' && m !== 'HEAD') throw new HttpError(405, 'method_not_allowed', '只支持 GET');
    return meta(protectedResourceMetadata(url));
  }
  if (path === '/.well-known/oauth-authorization-server') {
    if (m !== 'GET' && m !== 'HEAD') throw new HttpError(405, 'method_not_allowed', '只支持 GET');
    return meta(authorizationServerMetadata(url));
  }
  if (!path.startsWith('/api/oauth/')) return null;
  if (path === '/api/oauth/authorize') {
    if (m === 'GET') return authorizeGet(req, env, url);
    if (m === 'POST') return authorizePost(req, env, url);
  }
  if (path === '/api/oauth/token' && m === 'POST') return tokenEndpoint(req, env, url);
  if (path === '/api/oauth/register' && m === 'POST') return registerClient(req, env);
  if (path === '/api/oauth/revoke' && m === 'POST') return revokeEndpoint(req, env);
  throw new HttpError(404, 'not_found', '接口不存在');
}

/** 定时清理：过期授权码、撤销 / 失效超过 90 天的授权、180 天前的审计。 */
export async function scheduledOAuth(env: Env): Promise<void> {
  const t = nowSec();
  try {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM oauth_codes WHERE expires_at < ?').bind(t - 86_400),
      env.DB.prepare('DELETE FROM oauth_grants WHERE (revoked_at IS NOT NULL AND revoked_at < ?) OR (refresh_expires_at IS NOT NULL AND refresh_expires_at < ?)').bind(t - 90 * 86_400, t - 90 * 86_400),
      env.DB.prepare('DELETE FROM oauth_audit WHERE created_at < ?').bind(t - 180 * 86_400),
    ]);
  } catch {
    /* 迁移前没有表：忽略 */
  }
}
