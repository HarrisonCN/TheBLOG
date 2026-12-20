import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_TOKEN, call, disposeEnv, mcp, setupEnv, tool } from './helpers';
import type { Env } from '../src/env';
import { OPEN_TOOLS } from '../src/open-mcp';

let env: Env;
beforeAll(async () => {
  env = await setupEnv();
});
afterAll(async () => {
  // 测试库在各测试文件之间共用：把 update_section 写进去的「此刻」栏目恢复为空（api.test.ts 断言默认是空的）
  await tool(env, 'update_section', { key: 'now', items: [] }).catch(() => undefined);
  await disposeEnv();
});

const EXPECTED_TOOLS = [
  'list_posts', 'get_post', 'create_post', 'update_post', 'delete_post', 'publish_post',
  'get_profile', 'update_profile', 'get_settings', 'update_settings', 'upload_image',
  'list_categories', 'get_site_content', 'update_friends', 'update_gallery', 'update_favorites', 'update_section', 'list_guestbook', 'moderate_guestbook',
  'list_members', 'grant_badge', 'revoke_badge', 'list_sticky_notes', 'moderate_sticky_note', 'list_inbox', 'moderate_inbox', 'get_festivals', 'set_festivals', 'get_festival_calendar', 'set_festival_calendar', 'set_projects', 'update_topic',
  // 1.63 内容栏目
  'list_content', 'get_content', 'upsert_content', 'delete_content',
  // L112 自动开发日志
  'list_devlog_releases', 'sync_devlogs', 'draft_devlog',
];

describe('MCP 传输层', () => {
  it('无 token / 错误 token 返回 401 + WWW-Authenticate', async () => {
    const r = await call(env, '/mcp', { body: { jsonrpc: '2.0', id: 1, method: 'ping' } });
    expect(r.status).toBe(401);
    expect(r.headers.get('www-authenticate')).toContain('Bearer');
    expect((await mcp(env, 'ping', undefined, 'wrong-token-wrong-token')).status).toBe(401);
  });

  it('非法 Origin 被拒（防 DNS rebinding）', async () => {
    const r = await call(env, '/mcp', { token: API_TOKEN, body: { jsonrpc: '2.0', id: 1, method: 'ping' }, headers: { origin: 'https://evil.example' } });
    expect(r.status).toBe(403);
  });

  it('initialize 协商协议版本', async () => {
    const r = await mcp(env, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(r.status).toBe(200);
    expect(r.body.result.protocolVersion).toBe('2025-06-18');
    expect(r.body.result.capabilities.tools).toBeTruthy();
    expect(r.body.result.serverInfo.name).toBe('winston-blog');
    const future = await mcp(env, 'initialize', { protocolVersion: '2099-01-01', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(future.body.result.protocolVersion).toBe('2025-11-25');
  });

  it('通知返回 202，未知方法 -32601，坏 JSON -32700，批量请求', async () => {
    const n = await call(env, '/mcp', { token: API_TOKEN, body: { jsonrpc: '2.0', method: 'notifications/initialized' } });
    expect(n.status).toBe(202);
    expect((await mcp(env, 'foo/bar')).body.error.code).toBe(-32601);
    const bad = await call(env, '/mcp', { token: API_TOKEN, raw: '{oops', headers: { 'content-type': 'application/json' } });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as any).error.code).toBe(-32700);
    const batch = await call(env, '/mcp', { token: API_TOKEN, body: [{ jsonrpc: '2.0', id: 'a', method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }] });
    const arr = (await batch.json()) as any[];
    expect(arr).toHaveLength(1);
    expect(arr[0].id).toBe('a');
  });

  it('GET /mcp 返回 405；不支持的 MCP-Protocol-Version 返回 400', async () => {
    expect((await call(env, '/mcp', { token: API_TOKEN })).status).toBe(405);
    const r = await call(env, '/mcp', { token: API_TOKEN, body: { jsonrpc: '2.0', id: 1, method: 'ping' }, headers: { 'mcp-protocol-version': '1999-01-01' } });
    expect(r.status).toBe(400);
  });

  it('tools/list（站长令牌）列出全部工具（含 L20 开放工具），inputSchema 为 object', async () => {
    const r = await mcp(env, 'tools/list');
    const tools = r.body.result.tools as any[];
    expect(tools.map((t) => t.name).sort()).toEqual([...EXPECTED_TOOLS, ...OPEN_TOOLS.map((t) => t.name)].sort());
    for (const t of tools) {
      expect(t.inputSchema.type).toBe('object');
      expect(t.inputSchema.$schema).toBeUndefined();
    }
    expect(tools.find((t) => t.name === 'delete_post').annotations.destructiveHint).toBe(true);
    expect(tools.find((t) => t.name === 'create_post').inputSchema.required).toEqual(['title']);
  });
});

// 1.59：MCP 协议修订 2026-07-28（无状态核心：没有 initialize 握手，每个请求在 params._meta 里带版本与客户端能力，
// HTTP 上必须带 MCP-Protocol-Version / Mcp-Method / Mcp-Name 标准请求头）。2025 年的握手修订照旧服务。
describe('MCP 2026-07-28（无状态核心）', () => {
  const MODERN = '2026-07-28';
  const ENVELOPE = {
    'io.modelcontextprotocol/protocolVersion': MODERN,
    'io.modelcontextprotocol/clientCapabilities': {},
    'io.modelcontextprotocol/clientInfo': { name: 'vitest', version: '1' },
  };
  let rid = 1000;
  /** 按规范组装一个 2026 请求；headers 里值为 null 的头会被去掉，meta 可整体替换。 */
  async function modern(method: string, params: Record<string, unknown> = {}, o: { headers?: Record<string, string | null>; meta?: Record<string, unknown> | null } = {}) {
    const auto: Record<string, string> = { accept: 'application/json, text/event-stream', 'mcp-protocol-version': MODERN, 'mcp-method': method };
    if (method === 'tools/call' && typeof params.name === 'string') auto['mcp-name'] = params.name;
    const merged: Record<string, string | null> = { ...auto, ...(o.headers ?? {}) };
    const headers = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== null)) as Record<string, string>;
    const meta = o.meta === undefined ? ENVELOPE : o.meta;
    const body = { jsonrpc: '2.0', id: ++rid, method, params: meta === null ? params : { ...params, _meta: meta } };
    const res = await call(env, '/mcp', { token: API_TOKEN, body, headers });
    return { status: res.status, body: (await res.json()) as any };
  }

  it('server/discover：只列 2026 修订、能力、说明与缓存提示，_meta 里带 serverInfo', async () => {
    const r = await modern('server/discover');
    expect(r.status).toBe(200);
    const res = r.body.result;
    expect(res.resultType).toBe('complete');
    expect(res.supportedVersions).toEqual([MODERN]);
    expect(res.capabilities.tools).toBeDefined();
    expect(typeof res.instructions).toBe('string');
    expect(Number.isInteger(res.ttlMs) && res.ttlMs >= 0).toBe(true);
    expect(res.cacheScope).toBe('private');
    expect(res._meta['io.modelcontextprotocol/serverInfo'].name).toBe('winston-blog');
  });

  it('tools/list：resultType + ttlMs + cacheScope，工具与 2025 修订一致', async () => {
    const r = await modern('tools/list');
    expect(r.status).toBe(200);
    const res = r.body.result;
    expect(res.resultType).toBe('complete');
    expect(Number.isInteger(res.ttlMs)).toBe(true);
    expect(res.cacheScope).toBe('private');
    expect((res.tools as any[]).map((t) => t.name).sort()).toEqual([...EXPECTED_TOOLS, ...OPEN_TOOLS.map((t) => t.name)].sort());
    expect(res._meta['io.modelcontextprotocol/serverInfo'].name).toBe('winston-blog');
  });

  it('tools/call：正常调用；Mcp-Name 支持 =?base64?…?= 编码；未知工具 -32602（HTTP 200）', async () => {
    const ok = await modern('tools/call', { name: 'get_profile', arguments: {} });
    expect(ok.status).toBe(200);
    expect(ok.body.result.resultType).toBe('complete');
    expect(ok.body.result.isError).toBe(false);
    expect(ok.body.result._meta['io.modelcontextprotocol/serverInfo'].name).toBe('winston-blog');
    const b64 = await modern('tools/call', { name: 'get_profile', arguments: {} }, { headers: { 'mcp-name': `=?base64?${btoa('get_profile')}?=` } });
    expect(b64.body.result.isError).toBe(false);
    const unknown = await modern('tools/call', { name: 'nope', arguments: {} });
    expect(unknown.status).toBe(200);
    expect(unknown.body.error.code).toBe(-32602);
  });

  it('标准请求头缺失或与请求体不一致 → HTTP 400 + -32020（HeaderMismatch）', async () => {
    const cases: [string, Record<string, unknown>, Record<string, string | null>][] = [
      ['tools/list', {}, { 'mcp-protocol-version': null }],
      ['tools/list', {}, { 'mcp-protocol-version': '2025-11-25' }],
      ['tools/list', {}, { 'mcp-method': null }],
      ['tools/list', {}, { 'mcp-method': 'tools/call' }],
      ['tools/call', { name: 'get_profile', arguments: {} }, { 'mcp-name': null }],
      ['tools/call', { name: 'get_profile', arguments: {} }, { 'mcp-name': 'get_settings' }],
      ['tools/call', { name: 'get_profile', arguments: {} }, { 'mcp-name': '=?base64?not*base64?=' }],
    ];
    for (const [method, params, headers] of cases) {
      const r = await modern(method, params, { headers });
      expect(r.status, JSON.stringify(headers)).toBe(400);
      expect(r.body.error.code, JSON.stringify(headers)).toBe(-32020);
    }
  });

  it('不支持的修订 → 400 + -32022，data 列出 supported / requested', async () => {
    const r = await modern('tools/list', {}, { headers: { 'mcp-protocol-version': '2099-01-01' }, meta: { ...ENVELOPE, 'io.modelcontextprotocol/protocolVersion': '2099-01-01' } });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe(-32022);
    expect(r.body.error.data.supported).toEqual([MODERN]);
    expect(r.body.error.data.requested).toBe('2099-01-01');
  });

  it('信封不完整、只有 2026 请求头没有信封 → 400 + -32602', async () => {
    const noCaps = await modern('tools/list', {}, { meta: { 'io.modelcontextprotocol/protocolVersion': MODERN } });
    expect(noCaps.status).toBe(400);
    expect(noCaps.body.error.code).toBe(-32602);
    const headerOnly = await modern('tools/list', {}, { meta: null });
    expect(headerOnly.status).toBe(400);
    expect(headerOnly.body.error.code).toBe(-32602);
  });

  it('2026 修订里删掉的方法（initialize / ping）→ -32601；带 2026 请求头的 initialize → 400 + -32020', async () => {
    expect((await modern('initialize', { protocolVersion: MODERN, capabilities: {}, clientInfo: { name: 't', version: '1' } })).body.error.code).toBe(-32601);
    expect((await modern('ping')).body.error.code).toBe(-32601);
    const r = await call(env, '/mcp', {
      token: API_TOKEN,
      body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 't', version: '1' } } },
      headers: { 'mcp-protocol-version': MODERN },
    });
    expect(r.status).toBe(400);
    expect(((await r.json()) as any).error.code).toBe(-32020);
  });

  it('批量里不能有 2026 请求（400 + -32600）；带信封的通知返回 202', async () => {
    const batch = await call(env, '/mcp', { token: API_TOKEN, body: [{ jsonrpc: '2.0', id: 'a', method: 'tools/list', params: { _meta: ENVELOPE } }] });
    expect(batch.status).toBe(400);
    expect(((await batch.json()) as any).error.code).toBe(-32600);
    const n = await call(env, '/mcp', { token: API_TOKEN, body: { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1, _meta: ENVELOPE } }, headers: { 'mcp-protocol-version': MODERN, 'mcp-method': 'notifications/cancelled' } });
    expect(n.status).toBe(202);
  });

  it('2025 握手修订不受影响：initialize 仍只协商 2025 修订', async () => {
    const r = await mcp(env, 'initialize', { protocolVersion: MODERN, capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(r.status).toBe(200);
    expect(r.body.result.protocolVersion).toBe('2025-11-25');
    expect(r.body.result.resultType).toBeUndefined();
  });
});

describe('MCP 工具', () => {
  it('update_section：整体替换扩展栏目并校验；get_site_content 读回', async () => {
    const r = await tool(env, 'update_section', { key: 'now', items: [{ kind: 'learning', title: 'WebGPU', progress: 30 }] });
    expect(r.isError).toBe(false);
    expect(r.structuredContent.items[0]).toEqual({ kind: 'learning', title: 'WebGPU', since: '', progress: 30, url: '', detail: '' });
    const g = await tool(env, 'get_site_content', { key: 'now' });
    expect(g.structuredContent.items).toHaveLength(1);
    const bad = await tool(env, 'update_section', { key: 'repos', items: [{ title: 'x', url: 'javascript:alert(1)' }] });
    expect(bad.isError).toBe(true);
    const unknown = await tool(env, 'update_section', { key: 'friends', items: [] });
    expect(unknown.isError).toBe(true);
  });
  it('create → get → update → publish → list → delete', async () => {
    const c = await tool(env, 'create_post', { title: 'MCP Post', slug: 'mcp-post', contentMd: '# 来自 MCP', tags: ['mcp'] });
    expect(c.isError).toBe(false);
    expect(c.structuredContent.status).toBe('draft');
    expect(JSON.parse(c.content[0]!.text).slug).toBe('mcp-post');

    const g = await tool(env, 'get_post', { slug: 'mcp-post' });
    expect(g.structuredContent.contentMd).toBe('# 来自 MCP');

    const u = await tool(env, 'update_post', { slug: 'mcp-post', title: 'MCP Post v2', newSlug: 'mcp-post-v2' });
    expect(u.structuredContent.title).toBe('MCP Post v2');
    expect(u.structuredContent.slug).toBe('mcp-post-v2');

    const p = await tool(env, 'publish_post', { slug: 'mcp-post-v2' });
    expect(p.structuredContent.status).toBe('published');
    expect((await call(env, '/api/posts/mcp-post-v2')).status).toBe(200);

    const l = await tool(env, 'list_posts', { tag: 'mcp' });
    expect(l.structuredContent.posts.map((x: any) => x.slug)).toContain('mcp-post-v2');

    const d = await tool(env, 'delete_post', { slug: 'mcp-post-v2' });
    expect(d.structuredContent.deleted).toBe(true);
    const gone = await tool(env, 'get_post', { slug: 'mcp-post-v2' });
    expect(gone.isError).toBe(true);
    expect(gone.content[0]!.text).toContain('not_found');
  });

  it('参数错误以 isError 结果返回；未知工具为 JSON-RPC 错误', async () => {
    const bad = await tool(env, 'create_post', { title: '' });
    expect(bad.isError).toBe(true);
    expect(bad.content[0]!.text).toContain('参数校验失败');
    const unknown = await mcp(env, 'tools/call', { name: 'rm_rf', arguments: {} });
    expect(unknown.body.error.code).toBe(-32602);
  });

  it('资料与设置', async () => {
    expect((await tool(env, 'get_profile')).structuredContent.name).toBe('Winston');
    const up = await tool(env, 'update_profile', { location: '长沙' });
    expect(up.structuredContent.location).toBe('长沙');
    const s = await tool(env, 'update_settings', { animation: 'high', featuredSlugs: ['welcome'] });
    expect(s.structuredContent.animation).toBe('high');
    expect((await tool(env, 'get_settings')).structuredContent.animation).toBe('high');
    const bad = await tool(env, 'update_settings', { theme: 'neon' });
    expect(bad.isError).toBe(true);
  });

  it('upload_image：base64 PNG 写入 R2；非图片拒绝', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString('base64');
    const r = await tool(env, 'upload_image', { dataBase64: png, contentType: 'image/png', alt: '测试' });
    expect(r.isError).toBe(false);
    expect(r.structuredContent.markdown).toMatch(/^!\[测试\]\(\/api\/images\//);
    expect((await call(env, r.structuredContent.url)).status).toBe(200);
    const txt = await tool(env, 'upload_image', { dataBase64: Buffer.from('hello world').toString('base64'), contentType: 'image/png' });
    expect(txt.isError).toBe(true);
  });
});

describe('MCP：分类 / 置顶 / 站点内容 / 留言', () => {
  it('create_post 支持 category + pinned；list_categories 统计', async () => {
    const r = await tool(env, 'create_post', { title: 'MCP Category', slug: 'mcp-category', category: '摄影', pinned: true, status: 'published', contentMd: '一二三四五' });
    expect(r.isError).toBe(false);
    expect(r.structuredContent).toMatchObject({ category: '摄影', pinned: true, wordCount: 5 });
    const c = await tool(env, 'list_categories');
    expect(c.structuredContent.categories).toEqual(expect.arrayContaining([{ category: '摄影', count: 1 }]));
    await tool(env, 'delete_post', { slug: 'mcp-category' });
  });

  it('update_friends / update_gallery / update_favorites + get_site_content', async () => {
    expect((await tool(env, 'update_friends', { items: [{ name: '朋友', url: 'https://example.com' }] })).isError).toBe(false);
    const g = await tool(env, 'update_gallery', { items: [{ slug: 'night', title: '夜色', photos: [{ url: 'https://example.com/a.jpg', caption: '街角' }] }] });
    expect(g.isError).toBe(false);
    expect((await tool(env, 'update_favorites', { items: [{ title: '工具', url: 'https://example.com', group: '效率' }] })).isError).toBe(false);
    const got = await tool(env, 'get_site_content', { key: 'gallery' });
    expect(got.structuredContent.items[0]).toMatchObject({ slug: 'night', cover: '', photos: [{ caption: '街角' }] });
    const bad = await tool(env, 'update_gallery', { items: [{ slug: 'a', title: 'x' }, { slug: 'a', title: 'y' }] });
    expect(bad.isError).toBe(true);
  });

  it('list_guestbook / moderate_guestbook', async () => {
    const res = await call(env, '/api/guestbook', { body: { name: '路人', content: 'MCP 审核测试' }, headers: { 'cf-connecting-ip': '203.0.113.95' } });
    const id = ((await res.json()) as any).id;
    const pending = await tool(env, 'list_guestbook');
    expect(pending.structuredContent.entries.some((e: any) => e.id === id)).toBe(true);
    expect((await tool(env, 'moderate_guestbook', { id, action: 'approve' })).isError).toBe(false);
    expect((await tool(env, 'moderate_guestbook', { id, action: 'delete' })).isError).toBe(false);
    expect((await tool(env, 'moderate_guestbook', { id, action: 'delete' })).isError).toBe(true);
  });
});

