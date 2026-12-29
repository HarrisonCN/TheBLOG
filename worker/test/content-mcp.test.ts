// 1.63 通用内容后台：69 个内容栏目（1.33–1.58、1.67、1.68、1.69、1.70、1.71、1.72、1.73、1.74、1.75、1.76、1.77、1.78、1.79、1.80、1.82、1.83、1.84、1.85、1.86、1.87、1.88、1.89、1.90、1.96、1.97、1.98、1.99、1.100、1.101、1.102、1.103、1.104、1.105、1.106、1.107、1.108、1.109、1.114、1.115、1.116、1.117、1.118、1.119）的站长接口表（@blog/core/content-sections）
// 与 MCP 内容工具 list / get / upsert / delete_content（只给站长令牌；内部走各栏目自己的 routeAdmin，与 /api/admin 同一份校验）。
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_SECTIONS, CONTENT_SECTION_KEYS } from '@blog/core/content-sections';
import { toolScope } from '@blog/core/open-core';
import { call, disposeEnv, login, mcp, setupEnv, tool } from './helpers';
import { listTools } from '../src/mcp';
import type { Env } from '../src/env';
import { CONTENT_ADMIN } from '../src/content-registry';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.63.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const term = (slug: string, status = 'draft') => ({
  slug,
  title: `术语 ${slug}`,
  reading: 'shuyu',
  aliases: ['别名'],
  category: 'light',
  summary: '一句话定义',
  body: ['正文'],
  related: [],
  date: '2026-11-29',
  status,
});

describe('内容栏目接口表（@blog/core/content-sections）', () => {
  it('69 个栏目，key 唯一，每个都接到了 routeAdmin', () => {
    expect(CONTENT_SECTIONS).toHaveLength(69);
    expect(new Set(CONTENT_SECTION_KEYS).size).toBe(69);
    expect(CONTENT_ADMIN.every((c) => typeof c.route === 'function')).toBe(true);
  });

  it('表里的 api / list / item 与各栏目 worker 源码一致（sub 路径与返回字段名）', () => {
    const src = readdirSync(join(__dirname, '../src')).map((f) => readFileSync(join(__dirname, '../src', f), 'utf8')).join('\n');
    for (const s of CONTENT_SECTIONS) {
      expect(src, s.key).toContain(`sub === '/${s.api}'`);
      expect(src, `${s.key} list`).toMatch(new RegExp(`ok\\(\\{ ${s.list}:`));
      expect(src, `${s.key} item`).toMatch(new RegExp(`ok\\(\\{ ${s.item}:`));
    }
  });

  it('HTTP 站长接口仍按表分发：GET /api/admin/<api> 对每个栏目都返回列表', async () => {
    for (const s of CONTENT_SECTIONS) {
      const r = await call(env, `/api/admin/${s.api}`, { cookie: admin.cookie });
      expect(r.status, s.key).toBe(200);
      expect(Array.isArray(((await r.json()) as Record<string, unknown>)[s.list]), s.key).toBe(true);
    }
  });
});

describe('MCP 内容工具', () => {
  it('站长令牌能看到四个工具，section 参数是 69 个栏目的枚举', async () => {
    const tools = (await mcp(env, 'tools/list')).body.result.tools as { name: string; inputSchema: any }[];
    for (const n of ['list_content', 'get_content', 'upsert_content', 'delete_content']) expect(tools.map((t) => t.name)).toContain(n);
    expect(tools.find((t) => t.name === 'list_content')!.inputSchema.properties.section.enum).toEqual(CONTENT_SECTION_KEYS);
  });

  it('upsert → list → get → delete（术语表）', async () => {
    const up = await tool(env, 'upsert_content', { section: 'glossary', item: term('mcp-term') });
    expect(up.isError, JSON.stringify(up.content)).toBe(false);
    expect(up.structuredContent.item.slug).toBe('mcp-term');
    const list = await tool(env, 'list_content', { section: 'glossary', status: 'draft' });
    expect(list.structuredContent.items.map((x: { slug: string }) => x.slug)).toContain('mcp-term');
    expect((await tool(env, 'list_content', { section: 'glossary', status: 'published' })).structuredContent.items.map((x: { slug: string }) => x.slug)).not.toContain('mcp-term');
    const got = await tool(env, 'get_content', { section: 'glossary', slug: 'mcp-term' });
    expect(got.structuredContent.item.reading).toBe('shuyu');
    // HTTP 站长接口读到的是同一份
    const http = await call(env, '/api/admin/glossary/mcp-term', { cookie: admin.cookie });
    expect(((await http.json()) as any).term.title).toBe('术语 mcp-term');
    const del = await tool(env, 'delete_content', { section: 'glossary', slug: 'mcp-term' });
    expect(del.structuredContent.deleted).toBe(true);
    expect((await tool(env, 'get_content', { section: 'glossary', slug: 'mcp-term' })).isError).toBe(true);
  });

  it('校验失败返回 isError + 逐项问题（与 HTTP 同一份校验）；未知栏目 / 非法 slug 被参数校验挡住', async () => {
    const bad = await tool(env, 'upsert_content', { section: 'glossary', item: { ...term('bad-term'), reading: '' } });
    expect(bad.isError).toBe(true);
    expect(bad.content[0]!.text).toMatch(/validation_error/);
    expect(bad.content[0]!.text).toMatch(/reading/);
    expect((await tool(env, 'list_content', { section: 'nope' })).isError).toBe(true);
    expect((await tool(env, 'get_content', { section: 'glossary', slug: 'Bad_Slug' })).isError).toBe(true);
    const noSlug = await tool(env, 'upsert_content', { section: 'glossary', item: { title: 'x' } });
    expect(noSlug.isError).toBe(true);
  });

  it('只给站长：作用域是 admin，作者 / 审核员令牌的 tools/list 里没有', () => {
    for (const n of ['list_content', 'get_content', 'upsert_content', 'delete_content']) {
      expect(toolScope(n), n).toBe('admin');
      for (const scope of ['read-public', 'author', 'moderator'] as const) expect(listTools(scope).map((t) => t.name), `${scope} ${n}`).not.toContain(n);
    }
  });
});
