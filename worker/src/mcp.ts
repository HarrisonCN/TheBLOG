/**
 * 极简但符合规范的 MCP 服务端（Streamable HTTP，无状态，JSON 响应），同时服务两个协议时代：
 * - 2026-07-28 修订（无状态核心）：没有 initialize 握手；每个请求在 params._meta 里带
 *   io.modelcontextprotocol/protocolVersion 与 clientCapabilities，HTTP 上必须带 MCP-Protocol-Version、
 *   Mcp-Method（tools/call 还要 Mcp-Name）；server/discover 列出支持的修订与能力；每个结果带
 *   resultType: "complete" 与 _meta.serverInfo，tools/list / server/discover 带 ttlMs + cacheScope。
 * - 2025 年的握手修订（2024-11-05 … 2025-11-25）：initialize → tools/list / tools/call，与以前一样。
 * 按请求体分流（和官方 TypeScript SDK v2 的 createMcpHandler 同一套规则）：带 _meta 版本声明的请求走 2026，
 * 其余走 2025。
 * - POST /mcp：JSON-RPC 请求 / 通知 / 批量（批量只限 2025）；请求返回 application/json，通知返回 202。
 * - GET /mcp：不提供服务端推送流，返回 405（2025 规范允许；2026 已删掉 GET 端点）。
 * - 不分配 Mcp-Session-Id（2025 规范允许无状态服务端；2026 已删掉会话）。
 * 1.64 起的扩展（两个时代都提供，确认只在 2026）：
 * - 删除 / 覆盖类工具（destructiveHint）先请用户确认：2026 客户端声明了 elicitation 能力时，tools/call 返回
 *   resultType: "input_required" + inputRequests.confirm（elicitation/create 表单），客户端带 inputResponses 重试；
 *   拒绝或取消 → 不执行，返回 cancelled。没有这项能力的客户端（含 2025 修订）照旧直接执行，由宿主按注解确认。
 * - MCP Apps（io.modelcontextprotocol/ui）：get_post / get_content / upsert_content 的工具 _meta.ui.resourceUri
 *   指向预览视图 ui://winston-blog/preview.html，resources/read 返回它（text/html;profile=mcp-app）。
 * - Skills（io.modelcontextprotocol/skills）：skills/list、skills/get 列出技能 blog-content，文件走 resources/read。
 */
import { z } from 'zod';
import type { Env } from './env';
import { HttpError, json } from './http';
import { b64Decode } from './crypto';
import { storeImage, MAX_IMAGE_BYTES } from './images';
import * as svc from './service';
import { decodeCursor } from '@blog/core/post-page-core';
import { COMMUNITY_TOOLS } from './community-mcp';
import { OPEN_TOOLS } from './open-mcp';
import { CONTENT_TOOLS } from './content-mcp';
import { DEVLOG_TOOLS } from './devlog';
import { SKILLS_EXTENSION, SKILL_URI, listResources, readResource, siteLink, skillEntry, skillsVisible } from './mcp-skills';
import { MCP_UI_EXTENSION, PREVIEW_URI } from '@blog/core/mcp-app-preview';
import { scopeAllows, toolScope, SCOPE_LABEL, type McpScope } from '@blog/core/open-core';
import { auditMcp, type McpAuth } from './open';
import { CONTENT_KEYS, SECTION_KEYS, albumSchema, favoriteSchema, friendSchema, guestbookModerateSchema, listQuerySchema, postCreateSchema, postUpdateSchema, profilePatchSchema, settingsPatchSchema, slugSchema } from './schema';

export const SERVER_INFO = { name: 'winston-blog', title: 'Winston 的博客', version: '0.4.0' };
/** 2025 年的握手修订：在 initialize 里协商。 */
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
/** 2026-07-28 起的无状态修订：每个请求自带版本，server/discover 只列这些。 */
export const MODERN_PROTOCOL_VERSIONS = ['2026-07-28'];
const LATEST = SUPPORTED_PROTOCOL_VERSIONS[0]!;
/** 修订号是 ISO 日期，按字符串比较即按时间先后。 */
const isModernVersion = (v: string) => v >= '2026-07-28';
const META_VERSION = 'io.modelcontextprotocol/protocolVersion';
const META_CLIENT_CAPS = 'io.modelcontextprotocol/clientCapabilities';
const META_CLIENT_INFO = 'io.modelcontextprotocol/clientInfo';
const META_SERVER_INFO = 'io.modelcontextprotocol/serverInfo';
/** 2026-07-28 新增的错误码（-32020…-32099 归规范保留）。 */
export const HEADER_MISMATCH = -32020;
export const UNSUPPORTED_PROTOCOL_VERSION = -32022;
/** tools/list 与 server/discover 的缓存提示：内容随令牌作用域不同 → private；工具表只随部署变化。 */
export const CACHE_HINT = { ttlMs: 300_000, cacheScope: 'private' as const };

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  run: (env: Env, args: any, ctx: McpCtx) => Promise<unknown>;
  /** 1.64 MCP Apps：结果用哪个 ui:// 视图显示 */
  ui?: string;
  /** 1.64：执行前请用户确认的提示（返回 null = 这次不用确认）；不写时 destructiveHint 的工具用通用提示 */
  confirm?: (args: any) => string | null;
}
/** L20：调用上下文 = 令牌的作用域与所属会员（站长环境令牌 memberId = null） */
export interface McpCtx extends McpAuth { req: Request }

const slugArg = z.object({ slug: slugSchema.describe('文章 slug') });

export const TOOLS: ToolDef[] = [
  {
    name: 'list_posts',
    title: '列出文章',
    description: '列出文章（含草稿），可按状态、标签过滤并分页。返回摘要，不含正文；有下一页时返回 nextCursor，把它作为 cursor 传回即可取下一页。',
    input: listQuerySchema.extend({
      status: z.enum(['draft', 'published', 'all']).optional().describe('默认 all'),
      cursor: z.string().max(200).optional().describe('上一页返回的 nextCursor'),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env, a) => {
      const { cursor, ...q } = a;
      const c = cursor ? decodeCursor(cursor) : null;
      if (cursor && !c) throw new HttpError(400, 'validation_error', '分页游标无效');
      return svc.listPosts(env, { ...q, cursor: c, includeDrafts: true });
    },
  },
  {
    name: 'get_post',
    title: '获取文章',
    description: '按 slug 获取一篇文章（含草稿）的完整内容，包括 Markdown 正文。',
    input: slugArg,
    annotations: { readOnlyHint: true, openWorldHint: false },
    ui: PREVIEW_URI,
    run: async (env, a) => {
      const p = await svc.getPost(env, a.slug, { includeDrafts: true });
      const url = p.status === 'published' ? siteLink(env, `/posts/${p.slug}/`) : undefined;
      return url ? { ...p, url } : p;
    },
  },
  {
    name: 'create_post',
    title: '新建文章',
    description: '新建文章，默认保存为草稿；status 设为 published 则立即发布。',
    input: postCreateSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: (env, a) => svc.createPost(env, a),
  },
  {
    name: 'update_post',
    title: '修改文章',
    description: '按 slug 修改文章的标题、正文、摘要、标签、分类、置顶、封面或 slug。只需传要改的字段。',
    input: postUpdateSchema.extend({ slug: slugSchema.describe('要修改的文章 slug'), newSlug: slugSchema.optional().describe('新的 slug（重命名）') }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (env, a) => {
      const { slug, newSlug, ...rest } = a;
      return svc.updatePost(env, slug, { ...rest, ...(newSlug ? { slug: newSlug } : {}) });
    },
  },
  {
    name: 'delete_post',
    title: '删除文章',
    description: '按 slug 永久删除一篇文章。不可撤销。',
    input: slugArg,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => `永久删除文章「${a.slug}」？删除后不能恢复。`,
    run: (env, a) => svc.deletePost(env, a.slug),
  },
  {
    name: 'publish_post',
    title: '发布 / 撤回文章',
    description: '发布文章；published 设为 false 则撤回为草稿。',
    input: slugArg.extend({ published: z.boolean().optional().describe('默认 true') }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (env, a) => svc.setPublished(env, a.slug, a.published ?? true),
  },
  {
    name: 'get_profile',
    title: '获取个人资料',
    description: '获取「关于」页面使用的个人资料。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env) => svc.getProfile(env),
  },
  {
    name: 'update_profile',
    title: '修改个人资料',
    description: '修改个人资料（只需传要改的字段）：name、tagline（座右铭）、avatarUrl、bioMd、location、homeUrl（「前往小窝」按钮）、links（社交链接，可带 icon）。',
    input: profilePatchSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (env, a) => svc.updateProfile(env, a),
  },
  {
    name: 'get_settings',
    title: '获取展示设置',
    description: '获取站点展示设置：主题、显示哪些区块、精选文章、动效强度等。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env) => svc.getSettings(env),
  },
  {
    name: 'update_settings',
    title: '修改展示设置',
    description: '修改展示设置（只需传要改的字段）。theme: system|light|dark；animation: off|low|normal|high；sections 控制首页与侧栏区块；heroImage 横幅背景；heroSubtitles 打字机副标题；announcement 公告栏（Markdown）。ai 是 AI 爬虫策略：train 允许训练类爬虫、answer 允许问答 / 搜索类爬虫、llmsTxt 生成 llms.txt（下次构建写进 robots.txt）。',
    input: settingsPatchSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (env, a) => svc.updateSettings(env, a),
  },
  {
    name: 'upload_image',
    title: '上传图片',
    description: `上传图片到 R2（PNG/JPEG/WebP/GIF/AVIF，≤ ${MAX_IMAGE_BYTES / 1024 / 1024} MB），返回 URL 和可直接插入正文的 Markdown。`,
    input: z.object({
      dataBase64: z.string().min(4).max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 8).describe('图片内容（base64，不含 data: 前缀）'),
      contentType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']),
      alt: z.string().max(100).optional().describe('替代文本'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: async (env, a) => {
      let bytes: Uint8Array;
      try {
        bytes = b64Decode(a.dataBase64.replace(/\s+/g, ''));
      } catch {
        throw new HttpError(400, 'invalid_base64', 'dataBase64 不是合法的 base64');
      }
      return storeImage(env, bytes, a.contentType, a.alt ?? '');
    },
  },
  {
    name: 'list_categories',
    title: '列出分类与标签',
    description: '列出已发布文章的分类和标签及各自的文章数。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async (env) => ({ categories: await svc.listCategories(env), tags: await svc.listTags(env) }),
  },
  {
    name: 'get_site_content',
    title: '获取站点内容',
    description: '获取站点内容列表：友链 friends、画廊 gallery、收藏 favorites，以及扩展栏目 now（此刻）、works（作品集）、gear（器材）、shelf（书影音）、timeline（时间线）、changelog（更新日志）、repos（开源项目）。',
    input: z.object({ key: z.enum(CONTENT_KEYS).describe(CONTENT_KEYS.join(' | ')) }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async (env, a) => ({ key: a.key, items: await svc.getContent(env, a.key) }),
  },
  {
    name: 'update_friends',
    title: '更新友链',
    description: '用新列表整体替换友链。每项：name、url、avatar（可选）、description（可选）。',
    input: z.object({ items: z.array(friendSchema).max(100) }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => `用 ${a.items.length} 项新列表整体替换「友链」？原有内容会被覆盖。`,
    run: async (env, a) => ({ items: await svc.setContent(env, 'friends', a.items) }),
  },
  {
    name: 'update_gallery',
    title: '更新画廊',
    description: '用新列表整体替换画廊相册。每个相册：slug、title、description、cover、date、photos[{url, caption, width, height}]。',
    input: z.object({ items: z.array(albumSchema).max(50) }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => `用 ${a.items.length} 项新列表整体替换「画廊」？原有内容会被覆盖。`,
    run: async (env, a) => ({ items: await svc.setContent(env, 'gallery', a.items) }),
  },
  {
    name: 'update_favorites',
    title: '更新收藏',
    description: '用新列表整体替换「收藏」页（推荐的网站、工具、器材等）。每项：title、url、description、group。',
    input: z.object({ items: z.array(favoriteSchema).max(200) }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => `用 ${a.items.length} 项新列表整体替换「收藏」？原有内容会被覆盖。`,
    run: async (env, a) => ({ items: await svc.setContent(env, 'favorites', a.items) }),
  },
  {
    name: 'update_section',
    title: '更新扩展栏目',
    description: '用新列表整体替换一个扩展栏目：now（此刻）、works（作品集）、gear（器材）、shelf（书影音）、timeline（时间线）、changelog（更新日志）、repos（开源项目）。字段见 get_site_content 返回的现有条目；先读取再修改。',
    input: z.object({ key: z.enum(SECTION_KEYS), items: z.array(z.record(z.string(), z.unknown())).max(200) }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => `用 ${a.items.length} 项新列表整体替换扩展栏目「${a.key}」？原有内容会被覆盖。`,
    run: async (env, a) => ({ key: a.key, items: await svc.setContent(env, a.key, a.items) }),
  },
  {
    name: 'list_guestbook',
    title: '列出留言',
    description: '列出留言板留言，status 默认 pending（待审核）。',
    input: z.object({ status: z.enum(['pending', 'approved', 'hidden', 'all']).optional() }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env, a) => svc.listGuestbook(env, { status: a.status ?? 'pending', limit: 200 }),
  },
  {
    name: 'moderate_guestbook',
    title: '审核留言',
    description: '审核一条留言：approve 公开显示、hide 隐藏、delete 永久删除。',
    input: guestbookModerateSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => (a.action === 'delete' ? `永久删除留言 #${a.id}？删除后不能恢复。` : null),
    run: (env, a) => svc.moderateGuestbook(env, a),
  },
  ...COMMUNITY_TOOLS,
  ...OPEN_TOOLS,
  // 1.63：26 个内容栏目共用的四个工具（站长）
  ...CONTENT_TOOLS,
  // L112：自动开发日志（站长）
  ...DEVLOG_TOOLS,
];

function inputSchemaOf(t: ToolDef): Record<string, unknown> {
  const { $schema: _s, ...schema } = z.toJSONSchema(t.input, { io: 'input' }) as Record<string, unknown>;
  return { type: 'object', ...schema };
}

export function listTools(scope: McpScope = 'admin') {
  return TOOLS.filter((t) => scopeAllows(scope, toolScope(t.name))).map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: inputSchemaOf(t),
    annotations: t.annotations,
    ...(t.ui ? { _meta: { ui: { resourceUri: t.ui } } } : {}),
  }));
}

type Id = string | number;
interface RpcMessage {
  jsonrpc?: unknown;
  id?: Id | null;
  method?: unknown;
  params?: any;
  result?: unknown;
  error?: unknown;
}

const rpcError = (id: Id | null, code: number, message: string, data?: unknown) => ({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } });
const rpcResult = (id: Id, result: unknown) => ({ jsonrpc: '2.0', id, result });

/** 1.64：确认请求的键（inputRequests / inputResponses 里用同一个键） */
export const CONFIRM_KEY = 'confirm';
const CONFIRM_SCHEMA = { type: 'object', properties: { confirm: { type: 'boolean', title: '确认执行', description: '勾选表示确认；不勾选或取消都不会执行', default: false } }, required: ['confirm'] };

/** 2026 客户端是否支持表单式 elicitation（空对象 = 只支持表单，规范的向后兼容写法）。 */
export function supportsFormElicitation(caps: unknown): boolean {
  const el = isPlainObject(caps) ? caps.elicitation : undefined;
  if (!isPlainObject(el)) return false;
  return 'form' in el || !('url' in el);
}

/** 这次调用要不要确认：工具自己的 confirm 优先；没有时 destructiveHint 的工具用通用提示。 */
export function confirmMessage(tool: ToolDef, args: unknown): string | null {
  if (tool.confirm) return tool.confirm(args);
  return tool.annotations.destructiveHint ? `执行「${tool.title}」？这个操作会删除或覆盖数据，不能撤销。` : null;
}

/** 2026 修订的多轮请求材料：客户端能力与重试时带回的 inputResponses。 */
interface Mrtr {
  caps: unknown;
  inputResponses?: unknown;
}
type CallOutcome = { error: { code: number; message: string } } | { result: Record<string, unknown> } | { inputRequired: { inputRequests: Record<string, unknown> } };

async function callTool(env: Env, params: any, ctx: McpCtx, mrtr?: Mrtr): Promise<CallOutcome> {
  const name = params?.name;
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return { error: { code: -32602, message: `未知工具：${String(name)}` } };
  // L20 权限分层：令牌作用域不够 → 拒绝（审计里记 insufficient_scope）
  const need = toolScope(tool.name);
  if (!scopeAllows(ctx.scope, need)) {
    await auditMcp(env, ctx, 'tools/call', tool.name, false, 'insufficient_scope');
    return { result: { content: [{ type: 'text', text: `insufficient_scope: 工具 ${tool.name} 需要「${SCOPE_LABEL[need]}」（${need}）权限，当前令牌是「${SCOPE_LABEL[ctx.scope]}」（${ctx.scope}）` }], structuredContent: { error: 'insufficient_scope', required: need, scope: ctx.scope }, isError: true } };
  }
  const parsed = tool.input.safeParse(params?.arguments ?? {});
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
    return { result: { content: [{ type: 'text', text: `参数校验失败：${msg}` }], isError: true } };
  }
  const ask = mrtr && supportsFormElicitation(mrtr.caps) ? confirmMessage(tool, parsed.data) : null;
  if (ask) {
    const answer = isPlainObject(mrtr!.inputResponses) ? mrtr!.inputResponses[CONFIRM_KEY] : undefined;
    if (!isPlainObject(answer)) {
      return { inputRequired: { inputRequests: { [CONFIRM_KEY]: { method: 'elicitation/create', params: { mode: 'form', message: ask, requestedSchema: CONFIRM_SCHEMA } } } } };
    }
    const accepted = answer.action === 'accept' && isPlainObject(answer.content) && answer.content.confirm === true;
    if (!accepted) {
      const action = typeof answer.action === 'string' ? answer.action : 'unknown';
      await auditMcp(env, ctx, 'tools/call', tool.name, false, `not_confirmed:${action}`.slice(0, 40));
      return { result: { content: [{ type: 'text', text: `已取消：用户没有确认（${action}），「${tool.title}」没有执行。` }], structuredContent: { cancelled: true, action, tool: tool.name }, isError: false } };
    }
  }
  try {
    const out = await tool.run(env, parsed.data, ctx);
    await auditMcp(env, ctx, 'tools/call', tool.name, true, '');
    return { result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out as Record<string, unknown>, isError: false } };
  } catch (e) {
    await auditMcp(env, ctx, 'tools/call', tool.name, false, e instanceof HttpError ? e.code : 'internal');
    if (e instanceof HttpError) {
      const details = e.details ? ` ${JSON.stringify(e.details)}` : '';
      return { result: { content: [{ type: 'text', text: `${e.code}: ${e.message}${details}` }], isError: true } };
    }
    console.error('tool error', name, e);
    return { result: { content: [{ type: 'text', text: '工具执行失败（服务器内部错误）' }], isError: true } };
  }
}

const SERVER_CAPABILITIES = {
  tools: { listChanged: false },
  resources: { listChanged: false },
  extensions: { [MCP_UI_EXTENSION]: {}, [SKILLS_EXTENSION]: {} },
};

/** 1.64：resources/* 与 skills/*（两个时代共用；2026 的结果另加 resultType / _meta / 缓存提示）。 */
async function extensionMethod(env: Env, method: unknown, params: any, ctx: McpCtx): Promise<{ result: Record<string, unknown> } | { error: { code: number; message: string; data?: unknown } } | null> {
  switch (method) {
    case 'resources/list':
      return { result: { resources: listResources(ctx.scope) } };
    case 'resources/templates/list':
      return { result: { resourceTemplates: [] } };
    case 'resources/read': {
      const uri = params?.uri;
      if (typeof uri !== 'string') return { error: { code: -32602, message: 'resources/read 需要 uri' } };
      const r = readResource(uri, ctx.scope, env, ctx.req);
      return r ? { result: r } : { error: { code: -32002, message: `Resource not found: ${uri}`, data: { uri } } };
    }
    case 'skills/list':
      return { result: { skills: skillsVisible(ctx.scope) ? [await skillEntry()] : [], ...CACHE_HINT } };
    case 'skills/get': {
      const uri = params?.uri;
      if (typeof uri !== 'string') return { error: { code: -32602, message: 'skills/get 需要 uri' } };
      if (uri !== SKILL_URI || !skillsVisible(ctx.scope)) return { error: { code: -32002, message: `Skill not found: ${uri}`, data: { uri } } };
      return { result: { skill: await skillEntry(), ...CACHE_HINT } };
    }
    default:
      return null;
  }
}

function instructionsFor(ctx: McpCtx): string {
  return ctx.scope === 'admin'
    ? '这是 Winston 个人博客的管理接口。文章用 slug 标识；create_post 默认存为草稿，确认后用 publish_post 发布。正文为 Markdown。' +
        (ctx.grantId ? '你是通过 OAuth 连接器（例如 Claude）接入的：发布或撤回文章、删除内容、给读者或会员发消息、改站点设置之前，先把要做的事和全文告诉 Winston，等他明确同意再调用。' : '')
    : `这是 Winston 个人博客的 MCP 接口，当前令牌权限：${SCOPE_LABEL[ctx.scope]}（${ctx.scope}）。tools/list 只列出这个令牌能用的工具；作者工具只能操作令牌所属会员自己的作品，create_my_work 默认存为草稿。`;
}

/** 2026-07-28 修订的请求（已通过信封与标准请求头校验）。删掉的方法（initialize、ping…）按未知方法处理。 */
async function handleModernRequest(env: Env, msg: RpcMessage, ctx: McpCtx): Promise<object> {
  const id = msg.id as Id;
  const complete = (result: Record<string, unknown>) => rpcResult(id, { resultType: 'complete', ...result, _meta: { [META_SERVER_INFO]: SERVER_INFO } });
  switch (msg.method) {
    case 'server/discover':
      return complete({ supportedVersions: [...MODERN_PROTOCOL_VERSIONS], capabilities: SERVER_CAPABILITIES, instructions: instructionsFor(ctx), ...CACHE_HINT });
    case 'tools/list':
      return complete({ tools: listTools(ctx.scope), ...CACHE_HINT });
    case 'tools/call': {
      const meta = metaOf(msg.params) ?? {};
      const r = await callTool(env, msg.params, ctx, { caps: meta[META_CLIENT_CAPS], inputResponses: msg.params?.inputResponses });
      if ('error' in r) return rpcError(id, r.error.code, r.error.message);
      if ('inputRequired' in r) return rpcResult(id, { resultType: 'input_required', ...r.inputRequired, _meta: { [META_SERVER_INFO]: SERVER_INFO } });
      return complete(r.result);
    }
    default: {
      const ext = await extensionMethod(env, msg.method, msg.params, ctx);
      if (!ext) return rpcError(id, -32601, `Method not found: ${String(msg.method)}`);
      if ('error' in ext) return rpcError(id, ext.error.code, ext.error.message, ext.error.data);
      return complete({ ...CACHE_HINT, ...ext.result });
    }
  }
}

const isPlainObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v);
const metaOf = (params: unknown): Record<string, unknown> | undefined => (isPlainObject(params) && isPlainObject(params._meta) ? params._meta : undefined);
const hasClaim = (params: unknown) => {
  const meta = metaOf(params);
  return meta !== undefined && META_VERSION in meta;
};

/** 2026 信封必须有 protocolVersion（字符串）与 clientCapabilities（对象）；clientInfo 可选，给了就要是 {name, version}。 */
function envelopeIssue(meta: Record<string, unknown>): { key: string; problem: string } | undefined {
  if (typeof meta[META_VERSION] !== 'string') return { key: META_VERSION, problem: META_VERSION in meta ? 'expected a protocol version string' : 'missing' };
  if (!(META_CLIENT_CAPS in meta)) return { key: META_CLIENT_CAPS, problem: 'missing' };
  if (!isPlainObject(meta[META_CLIENT_CAPS])) return { key: META_CLIENT_CAPS, problem: 'expected an object' };
  const info = meta[META_CLIENT_INFO];
  if (info !== undefined && !(isPlainObject(info) && typeof info.name === 'string' && typeof info.version === 'string')) return { key: META_CLIENT_INFO, problem: 'expected {name, version}' };
  return undefined;
}

const B64_CANONICAL = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
/** Mcp-Name 等头可以用 =?base64?…?= 携带非 ASCII 值；编码不规范返回 undefined（必须拒绝）。 */
export function decodeHeaderValue(value: string): string | undefined {
  if (!(value.startsWith('=?base64?') && value.endsWith('?='))) return value;
  const b64 = value.slice(9, -2);
  if (!B64_CANONICAL.test(b64)) return undefined;
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  } catch {
    return undefined;
  }
}

/** 这些方法的 Mcp-Name 头要等于请求体里的对应字段（本服务端只有 tools/call）。 */
const MCP_NAME_SOURCE: Record<string, string> = { 'tools/call': 'name', 'prompts/get': 'name', 'resources/read': 'uri' };

interface Reject {
  kind: 'reject';
  status: number;
  code: number;
  message: string;
  data?: unknown;
}
type Route = { kind: 'legacy' } | { kind: 'modern-request'; msg: RpcMessage } | { kind: 'modern-notification' } | Reject;
const reject = (code: number, message: string, data?: unknown, status = 400): Reject => ({ kind: 'reject', status, code, message, data });
const mismatch = (header: string, body: string) => reject(HEADER_MISMATCH, `Bad Request: the request headers and body disagree: ${body}`, { mismatch: { header, body } });

interface StdHeaders {
  version?: string;
  method?: string;
  name?: string;
}

/** 按请求体分流（请求体为主，请求头只做交叉校验），规则与官方 SDK v2 的 classifyInboundRequest 一致。 */
export function classifyMcpBody(body: unknown, h: StdHeaders): Route {
  const headerModern = h.version !== undefined && isModernVersion(h.version);
  if (Array.isArray(body)) {
    if (body.some((m) => isPlainObject(m) && hasClaim(m.params))) return reject(-32600, 'Bad Request: JSON-RPC batches may not contain requests for protocol revision 2026-07-28 or later');
    return { kind: 'legacy' };
  }
  if (!isPlainObject(body) || typeof body.method !== 'string') return { kind: 'legacy' };
  const method = body.method;
  const params = body.params;
  const isRequest = body.id !== undefined && body.id !== null;
  const meta = metaOf(params);
  const claim = meta !== undefined && META_VERSION in meta;

  if (!isRequest) {
    if (claim) {
      const claimed = meta![META_VERSION];
      if (typeof claimed !== 'string') return reject(-32602, `Invalid _meta envelope for protocol revision 2026-07-28: ${META_VERSION}: expected a protocol version string`, { envelope: { key: META_VERSION, problem: 'expected a protocol version string' } });
      if (h.version !== undefined && h.version !== claimed) return mismatch(h.version, `the notification envelope names protocol version ${claimed} but the MCP-Protocol-Version header names ${h.version}`);
      if (isModernVersion(claimed) && h.method !== undefined && h.method !== method) return mismatch(h.method, `the notification body names method ${method} but the Mcp-Method header names ${h.method}`);
      return { kind: 'modern-notification' };
    }
    if (headerModern) {
      if (h.method !== undefined && h.method !== method) return mismatch(h.method, `the notification body names method ${method} but the Mcp-Method header names ${h.method}`);
      return { kind: 'modern-notification' };
    }
    return { kind: 'legacy' };
  }

  if (method === 'initialize' && !(claim && envelopeIssue(meta!) === undefined && isModernVersion(String(meta![META_VERSION])))) {
    if (headerModern) return mismatch(h.version!, 'an initialize request (legacy handshake) was sent with a modern MCP-Protocol-Version header');
    return { kind: 'legacy' };
  }
  if (claim) {
    const issue = envelopeIssue(meta!);
    if (issue) return reject(-32602, `Invalid _meta envelope for protocol revision 2026-07-28: ${issue.key}: ${issue.problem}`, { envelope: issue });
    const claimed = meta![META_VERSION] as string;
    if (h.version !== undefined && h.version !== claimed) return mismatch(h.version, `the body envelope names protocol version ${claimed} but the MCP-Protocol-Version header names ${h.version}`);
    if (h.method !== undefined && h.method !== method) return mismatch(h.method, `the body names method ${method} but the Mcp-Method header names ${h.method}`);
    if (!MODERN_PROTOCOL_VERSIONS.includes(claimed)) return reject(UNSUPPORTED_PROTOCOL_VERSION, `Unsupported protocol version: ${claimed}`, { supported: [...MODERN_PROTOCOL_VERSIONS], requested: claimed });
    // 标准请求头必须齐全（SEP-2243）
    if (h.version === undefined) return mismatch('(missing)', `the body envelope names protocol version ${claimed} but the required MCP-Protocol-Version header is absent`);
    if (h.method === undefined) return mismatch('(missing)', `the body names method ${method} but the required Mcp-Method header is absent`);
    const field = Object.hasOwn(MCP_NAME_SOURCE, method) ? MCP_NAME_SOURCE[method]! : undefined;
    const bodyValue = field && isPlainObject(params) && typeof params[field] === 'string' ? (params[field] as string) : undefined;
    if (field && bodyValue !== undefined) {
      if (h.name === undefined) return mismatch('(missing)', `the body carries params.${field}="${bodyValue}" but the required Mcp-Name header is absent`);
      const decoded = decodeHeaderValue(h.name);
      if (decoded === undefined) return mismatch(h.name, 'the Mcp-Name header carries an invalid Base64 sentinel value');
      if (decoded !== bodyValue) return mismatch(h.name, `the body carries params.${field}="${bodyValue}" but the Mcp-Name header names "${decoded}"`);
    }
    return { kind: 'modern-request', msg: body as RpcMessage };
  }
  if (headerModern) {
    const missing = meta === undefined ? ['_meta'] : [META_VERSION, ...(META_CLIENT_CAPS in meta ? [] : [META_CLIENT_CAPS])];
    return reject(-32602, `Invalid params: the MCP-Protocol-Version header names protocol revision ${h.version}, but the request is missing the required per-request envelope key(s): ${missing.join(', ')}`, { envelope: { missing } });
  }
  return { kind: 'legacy' };
}

async function handleMessage(env: Env, msg: RpcMessage, ctx: McpCtx): Promise<object | null> {
  const isRequest = msg && typeof msg === 'object' && 'id' in msg && msg.id !== undefined && msg.id !== null && typeof msg.method === 'string';
  const isNotification = msg && typeof msg === 'object' && typeof msg.method === 'string' && !('id' in msg && msg.id !== undefined);
  const isResponse = msg && typeof msg === 'object' && !('method' in msg) && ('result' in msg || 'error' in msg);
  if (isNotification || isResponse) return null;
  if (!isRequest || msg.jsonrpc !== '2.0') {
    const id = msg && typeof msg === 'object' && (typeof msg.id === 'string' || typeof msg.id === 'number') ? msg.id : null;
    return rpcError(id, -32600, 'Invalid Request');
  }
  const id = msg.id as Id;
  switch (msg.method) {
    case 'initialize': {
      const requested = msg.params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : LATEST;
      return rpcResult(id, {
        protocolVersion,
        capabilities: SERVER_CAPABILITIES,
        serverInfo: SERVER_INFO,
        instructions: instructionsFor(ctx),
      });
    }
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, { tools: listTools(ctx.scope) });
    case 'tools/call': {
      const r = await callTool(env, msg.params, ctx);
      return 'error' in r ? rpcError(id, r.error.code, r.error.message) : rpcResult(id, 'result' in r ? r.result : {});
    }
    default: {
      const ext = await extensionMethod(env, msg.method, msg.params, ctx);
      if (!ext) return rpcError(id, -32601, `Method not found: ${msg.method}`);
      return 'error' in ext ? rpcError(id, ext.error.code, ext.error.message, ext.error.data) : rpcResult(id, ext.result);
    }
  }
}

/** 调用前已完成鉴权与 Origin 校验。 */
export async function handleMcp(req: Request, env: Env, auth: McpAuth = { scope: 'admin', memberId: null, tokenId: null }): Promise<Response> {
  const ctx: McpCtx = { ...auth, req };
  const headers = { 'cache-control': 'no-store' };
  if (req.method === 'GET' || req.method === 'DELETE') {
    return new Response(null, { status: 405, headers: { ...headers, allow: 'POST' } });
  }
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, allow: 'POST' } });

  const pv = req.headers.get('mcp-protocol-version')?.trim() || undefined;
  const ct = (req.headers.get('content-type') ?? '').toLowerCase();
  if (!ct.includes('application/json')) {
    return json(rpcError(null, -32700, 'Content-Type 必须是 application/json'), { status: 415, headers });
  }
  const text = await req.text();
  if (text.length > 8 * 1024 * 1024) return json(rpcError(null, -32600, '请求体过大'), { status: 413, headers });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(rpcError(null, -32700, 'Parse error'), { status: 400, headers });
  }

  const route = classifyMcpBody(body, { version: pv, method: req.headers.get('mcp-method')?.trim() || undefined, name: req.headers.get('mcp-name')?.trim() || undefined });
  const bodyId = isPlainObject(body) && (typeof body.id === 'string' || typeof body.id === 'number') ? (body.id as Id) : null;
  if (route.kind === 'reject') return json(rpcError(bodyId, route.code, route.message, route.data), { status: route.status, headers });
  if (route.kind === 'modern-notification') return new Response(null, { status: 202, headers });
  if (route.kind === 'modern-request') return json(await handleModernRequest(env, route.msg, ctx), { headers });

  // 2025 握手修订
  if (pv && !SUPPORTED_PROTOCOL_VERSIONS.includes(pv)) {
    return json(rpcError(null, -32600, `Unsupported MCP-Protocol-Version: ${pv}`), { status: 400, headers });
  }
  if (Array.isArray(body)) {
    if (body.length === 0) return json(rpcError(null, -32600, 'Invalid Request'), { status: 400, headers });
    const out = (await Promise.all(body.map((m) => handleMessage(env, m as RpcMessage, ctx)))).filter(Boolean);
    return out.length ? json(out, { headers }) : new Response(null, { status: 202, headers });
  }
  const out = await handleMessage(env, body as RpcMessage, ctx);
  return out ? json(out, { headers }) : new Response(null, { status: 202, headers });
}
