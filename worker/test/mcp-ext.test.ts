/**
 * 1.64：MCP 扩展能力
 * - 删除 / 覆盖前确认（2026 多轮请求 + elicitation）：声明了表单 elicitation 的客户端先收到 input_required，
 *   带 inputResponses 重试才执行；拒绝 / 取消 / 没勾选都不执行；没有这项能力（含 2025 修订）照旧直接执行。
 * - MCP Apps：get_post / get_content / upsert_content 的 _meta.ui.resourceUri；resources/read 返回自包含的预览视图。
 * - Skills：skills/list / skills/get 列出 blog-content；每个文件的摘要与字节数和 resources/read 读到的一致；
 *   26 个栏目各有一份字段说明；只对站长令牌可见。
 */
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API_TOKEN, call, disposeEnv, mcp, setupEnv, tool } from './helpers';
import type { Env } from '../src/env';
import { TOOLS, confirmMessage, supportsFormElicitation } from '../src/mcp';
import { SKILL_NAME, SKILL_URI, SECTION_SCHEMAS, listResources, readResource, skillEntry, skillsVisible } from '../src/mcp-skills';
import { CONTENT_SECTIONS } from '@blog/core/content-sections';
import { CONTENT_TEMPLATES } from '@blog/core/content-templates';
import { MCP_APP_MIME, PREVIEW_URI } from '@blog/core/mcp-app-preview';

const SITE = 'https://blog.example/';
let env: Env;
beforeAll(async () => {
  env = await setupEnv({ SITE_URL: SITE });
});
afterAll(disposeEnv);

const MODERN = '2026-07-28';
let rid = 5000;
async function modern(method: string, params: Record<string, unknown> = {}, caps: Record<string, unknown> = {}) {
  const headers: Record<string, string> = { accept: 'application/json, text/event-stream', 'mcp-protocol-version': MODERN, 'mcp-method': method };
  if (method === 'tools/call') headers['mcp-name'] = String(params.name);
  if (method === 'resources/read') headers['mcp-name'] = String(params.uri);
  const _meta = { 'io.modelcontextprotocol/protocolVersion': MODERN, 'io.modelcontextprotocol/clientCapabilities': caps, 'io.modelcontextprotocol/clientInfo': { name: 'vitest', version: '1' } };
  const res = await call(env, '/mcp', { token: API_TOKEN, body: { jsonrpc: '2.0', id: ++rid, method, params: { ...params, _meta } }, headers });
  return { status: res.status, body: (await res.json()) as any };
}
const ELICIT = { elicitation: { form: {} } };
const sha256 = (t: string) => `sha256:${createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex')}`;

describe('能力声明', () => {
  it('server/discover 与 initialize 都声明 resources 与两个扩展（MCP Apps、Skills）', async () => {
    const d = (await modern('server/discover')).body.result;
    expect(d.capabilities.resources).toBeDefined();
    expect(Object.keys(d.capabilities.extensions).sort()).toEqual(['io.modelcontextprotocol/skills', 'io.modelcontextprotocol/ui']);
    const i = (await mcp(env, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 't', version: '1' } })).body.result;
    expect(i.capabilities.extensions['io.modelcontextprotocol/ui']).toEqual({});
    expect(i.serverInfo.version).toBe('0.4.0');
  });
});

describe('MCP Apps 预览视图', () => {
  it('get_post / get_content / upsert_content 指向预览视图，其余工具没有 _meta.ui', async () => {
    const tools = (await modern('tools/list')).body.result.tools as any[];
    const withUi = tools.filter((t) => t._meta?.ui?.resourceUri).map((t) => t.name).sort();
    expect(withUi).toEqual(['get_content', 'get_post', 'upsert_content']);
    for (const n of withUi) expect(tools.find((t) => t.name === n)._meta.ui.resourceUri).toBe(PREVIEW_URI);
  });

  it('resources/list（两个时代）列出预览视图；resources/read 返回自包含 HTML 与 CSP', async () => {
    const list = (await modern('resources/list')).body.result;
    expect(list.resultType).toBe('complete');
    expect(list.cacheScope).toBe('private');
    const ui = (list.resources as any[]).find((r) => r.uri === PREVIEW_URI);
    expect(ui.mimeType).toBe(MCP_APP_MIME);
    const legacy = (await mcp(env, 'resources/list')).body.result.resources as any[];
    expect(legacy.map((r) => r.uri)).toEqual((list.resources as any[]).map((r) => r.uri));

    const read = (await modern('resources/read', { uri: PREVIEW_URI })).body.result;
    const c = read.contents[0];
    expect(c.mimeType).toBe(MCP_APP_MIME);
    expect(c._meta.ui.csp.resourceDomains.sort()).toEqual(['http://blog.test', 'https://blog.example'].sort());
    expect(c._meta.ui.prefersBorder).toBe(true);
    const html = c.text as string;
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("'ui/initialize'");
    expect(html).toContain("'ui/notifications/tool-result'");
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href=/i);
    expect(html).not.toContain('innerHTML');
  });

  it('不存在的资源 → -32002；2026 的 resources/read 要带 Mcp-Name（值等于 uri）', async () => {
    const r = await modern('resources/read', { uri: 'ui://winston-blog/nope.html' });
    expect(r.body.error.code).toBe(-32002);
    const res = await call(env, '/mcp', {
      token: API_TOKEN,
      headers: { accept: 'application/json, text/event-stream', 'mcp-protocol-version': MODERN, 'mcp-method': 'resources/read' },
      body: { jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: PREVIEW_URI, _meta: { 'io.modelcontextprotocol/protocolVersion': MODERN, 'io.modelcontextprotocol/clientCapabilities': {} } } },
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as any).error.code).toBe(-32020);
  });

  it('get_content / upsert_content 带栏目名；已发布的带公开链接（SITE_URL + 栏目路径），草稿没有', async () => {
    const term = { slug: 'ext-term', title: '预览术语', en: 'Preview term', reading: 'yu lan', aliases: [], category: 'post', summary: '预览用的术语。', body: [], related: [], date: '2026-11-30', status: 'published' };
    const up = await tool(env, 'upsert_content', { section: 'glossary', item: term });
    expect(up.isError).toBe(false);
    expect(up.structuredContent.label).toBe('术语表');
    expect(up.structuredContent.url).toBe('https://blog.example/glossary/ext-term/');
    const draft = await tool(env, 'upsert_content', { section: 'glossary', item: { ...term, status: 'draft' } });
    expect(draft.structuredContent.url).toBeUndefined();
    const got = await tool(env, 'get_content', { section: 'glossary', slug: 'ext-term' });
    expect(got.structuredContent).toMatchObject({ section: 'glossary', label: '术语表', item: { slug: 'ext-term', status: 'draft' } });
    await tool(env, 'delete_content', { section: 'glossary', slug: 'ext-term' });
  });

  it('get_post：已发布的文章带公开链接', async () => {
    await tool(env, 'create_post', { title: '预览文章', slug: 'ext-preview-post', contentMd: '正文', status: 'published' });
    const r = await tool(env, 'get_post', { slug: 'ext-preview-post' });
    expect(r.structuredContent.url).toBe('https://blog.example/posts/ext-preview-post/');
    await tool(env, 'delete_post', { slug: 'ext-preview-post' });
  });
});

describe('Skills：blog-content', () => {
  it('skills/list：一个技能，名称与目录一致，文件 = SKILL.md + 26 份栏目说明，带缓存提示', async () => {
    const r = (await modern('skills/list')).body.result;
    expect(r.resultType).toBe('complete');
    expect(Number.isInteger(r.ttlMs)).toBe(true);
    expect(r.cacheScope).toBe('private');
    expect(r.skills).toHaveLength(1);
    const s = r.skills[0];
    expect(s.uri).toBe(SKILL_URI);
    expect(s.uri.endsWith(`/${SKILL_NAME}/SKILL.md`)).toBe(true);
    expect(s.frontmatter.name).toMatch(/^[\da-z]+(?:-[\da-z]+)*$/);
    expect([...s.frontmatter.description].length).toBeLessThanOrEqual(1024);
    expect(s.resources).toHaveLength(1 + CONTENT_SECTIONS.length);
    const legacy = (await mcp(env, 'skills/list')).body.result;
    expect(legacy.skills).toEqual(r.skills);
    const got = (await modern('skills/get', { uri: SKILL_URI })).body.result;
    expect(got.skill).toEqual(s);
    expect((await modern('skills/get', { uri: 'skill://winston-blog/nope/SKILL.md' })).body.error.code).toBe(-32002);
  });

  it('每个文件的摘要与字节数和 resources/read 读到的一致；SKILL.md 的 frontmatter 与条目一致', async () => {
    const s = await skillEntry();
    for (const f of s.resources) {
      const c = (await modern('resources/read', { uri: f.uri })).body.result.contents[0];
      expect(c.mimeType, f.uri).toBe('text/markdown');
      expect(sha256(c.text), f.uri).toBe(f.digest);
      expect(Buffer.byteLength(c.text, 'utf8'), f.uri).toBe(f.size);
    }
    const md = readResource(SKILL_URI, 'admin', env, new Request('http://blog.test/mcp'))!.contents[0]!.text as string;
    expect(md.startsWith(`---\nname: ${SKILL_NAME}\ndescription: ${s.frontmatter.description}\n---\n`)).toBe(true);
    expect(s.frontmatter.description).not.toMatch(/: | #|^[\s'"[{>|*&!%@`-]/);
    for (const t of ['list_content', 'get_content', 'upsert_content', 'delete_content', 'create_post', 'publish_post', 'validation_error', 'draft']) expect(md, t).toContain(t);
    for (const sec of CONTENT_SECTIONS) expect(md, sec.key).toContain(`references/${sec.key}.md`);
  });

  it('栏目说明：section 参数、公开路径、每个顶层字段都写到了（字段表栏目连同长度 / 枚举）', async () => {
    const req = new Request('http://blog.test/mcp');
    for (const sec of CONTENT_SECTIONS) {
      const text = readResource(`skill://winston-blog/${SKILL_NAME}/references/${sec.key}.md`, 'admin', env, req)!.contents[0]!.text as string;
      expect(text, sec.key).toContain(`section: "${sec.key}"`);
      expect(text, sec.key).toContain(`${sec.path}<slug>/`);
      const schema = SECTION_SCHEMAS[sec.key];
      expect(!!schema, sec.key).toBe(sec.schema);
      const keys = schema ? ['slug', 'title', 'summary', ...Object.keys(schema), 'date', 'status', 'fictional'] : Object.keys(CONTENT_TEMPLATES[sec.key].shape);
      for (const k of keys) expect(text, `${sec.key}.${k}`).toContain(`\`${k}\``);
      if (schema) for (const [k, f] of Object.entries(schema)) if (f.k === 'e') for (const v of f.vals) expect(text, `${sec.key}.${k}=${v}`).toContain(`\`${v}\``);
    }
  });

  it('只对站长令牌可见：其他作用域的 resources/list 只有预览视图，技能文件读不到', () => {
    const req = new Request('http://blog.test/mcp');
    expect(skillsVisible('admin')).toBe(true);
    for (const scope of ['read-public', 'author', 'moderator'] as const) {
      expect(skillsVisible(scope)).toBe(false);
      expect(listResources(scope).map((r) => r.uri)).toEqual([PREVIEW_URI]);
      expect(readResource(SKILL_URI, scope, env, req)).toBeNull();
      expect(readResource(PREVIEW_URI, scope, env, req)).not.toBeNull();
    }
  });
});

describe('删除 / 覆盖前确认（2026 多轮请求）', () => {
  const exists = async (slug: string) => !(await tool(env, 'get_post', { slug })).isError;

  it('声明了表单 elicitation：先返回 input_required，确认后才删除', async () => {
    await tool(env, 'create_post', { title: '待删', slug: 'ext-confirm-1', contentMd: 'x' });
    const args = { name: 'delete_post', arguments: { slug: 'ext-confirm-1' } };
    const first = (await modern('tools/call', args, ELICIT)).body.result;
    expect(first.resultType).toBe('input_required');
    expect(first._meta['io.modelcontextprotocol/serverInfo'].name).toBe('winston-blog');
    const q = first.inputRequests.confirm;
    expect(q.method).toBe('elicitation/create');
    expect(q.params.mode).toBe('form');
    expect(q.params.message).toContain('ext-confirm-1');
    expect(q.params.requestedSchema.properties.confirm.type).toBe('boolean');
    expect(await exists('ext-confirm-1')).toBe(true);

    const done = (await modern('tools/call', { ...args, inputResponses: { confirm: { action: 'accept', content: { confirm: true } } } }, ELICIT)).body.result;
    expect(done.resultType).toBe('complete');
    expect(done.isError).toBe(false);
    expect(await exists('ext-confirm-1')).toBe(false);
  });

  it('拒绝、取消、没勾选：不执行，返回 cancelled', async () => {
    await tool(env, 'create_post', { title: '留着', slug: 'ext-confirm-2', contentMd: 'x' });
    const args = { name: 'delete_post', arguments: { slug: 'ext-confirm-2' } };
    for (const answer of [{ action: 'decline' }, { action: 'cancel' }, { action: 'accept', content: { confirm: false } }]) {
      const r = (await modern('tools/call', { ...args, inputResponses: { confirm: answer } }, ELICIT)).body.result;
      expect(r.resultType, JSON.stringify(answer)).toBe('complete');
      expect(r.structuredContent.cancelled).toBe(true);
      expect(r.isError).toBe(false);
      expect(await exists('ext-confirm-2')).toBe(true);
    }
    await tool(env, 'delete_post', { slug: 'ext-confirm-2' });
  });

  it('没有表单 elicitation 能力（含只支持 URL 模式）、2025 修订：照旧直接执行', async () => {
    for (const [i, caps] of [{}, { elicitation: { url: {} } }].entries()) {
      const slug = `ext-direct-${i}`;
      await tool(env, 'create_post', { title: '直接删', slug, contentMd: 'x' });
      const r = (await modern('tools/call', { name: 'delete_post', arguments: { slug } }, caps)).body.result;
      expect(r.resultType).toBe('complete');
      expect(await exists(slug)).toBe(false);
    }
    await tool(env, 'create_post', { title: '旧客户端', slug: 'ext-direct-legacy', contentMd: 'x' });
    expect((await tool(env, 'delete_post', { slug: 'ext-direct-legacy' })).isError).toBe(false);
    expect(await exists('ext-direct-legacy')).toBe(false);
  });

  it('只读工具、参数错误、无关动作不确认；delete_content 按栏目名提示', async () => {
    const ro = (await modern('tools/call', { name: 'get_profile', arguments: {} }, ELICIT)).body.result;
    expect(ro.resultType).toBe('complete');
    const bad = (await modern('tools/call', { name: 'delete_post', arguments: { slug: 'Bad Slug!' } }, ELICIT)).body.result;
    expect(bad.resultType).toBe('complete');
    expect(bad.isError).toBe(true);
    const del = (await modern('tools/call', { name: 'delete_content', arguments: { section: 'glossary', slug: 'aperture' } }, ELICIT)).body.result;
    expect(del.resultType).toBe('input_required');
    expect(del.inputRequests.confirm.params.message).toContain('术语表');
    const t = (n: string) => TOOLS.find((x) => x.name === n)!;
    expect(confirmMessage(t('moderate_guestbook'), { id: 3, action: 'approve' })).toBeNull();
    expect(confirmMessage(t('moderate_guestbook'), { id: 3, action: 'delete' })).toContain('#3');
    expect(confirmMessage(t('moderate_sticky_note'), { id: 2, action: 'show' })).toBeNull();
    expect(confirmMessage(t('update_friends'), { items: [1, 2] })).toContain('2 项');
  });

  it('每个 destructiveHint 的工具都有确认提示；只读工具都没有', () => {
    for (const t of TOOLS) {
      if (t.annotations.destructiveHint) {
        const sample = { slug: 'x', section: 'glossary', items: [], key: 'now', id: 1, action: 'delete', kind: 'files', memberId: 1, code: 'X' };
        expect(confirmMessage(t, sample), t.name).toBeTruthy();
      }
      if (t.annotations.readOnlyHint) expect(confirmMessage(t, {}), t.name).toBeNull();
    }
  });

  it('supportsFormElicitation：空对象 = 表单；只有 url = 不支持表单', () => {
    expect(supportsFormElicitation({ elicitation: {} })).toBe(true);
    expect(supportsFormElicitation({ elicitation: { form: {} } })).toBe(true);
    expect(supportsFormElicitation({ elicitation: { form: {}, url: {} } })).toBe(true);
    expect(supportsFormElicitation({ elicitation: { url: {} } })).toBe(false);
    expect(supportsFormElicitation({})).toBe(false);
    expect(supportsFormElicitation(undefined)).toBe(false);
  });
});
