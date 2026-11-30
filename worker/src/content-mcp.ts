/**
 * 1.63：内容栏目的 MCP 工具（只给站长令牌：toolScope 对未登记的工具默认 admin）。
 * 26 个内容栏目（1.33–1.58）共用四个工具，按 section 选栏目；内部直接调用各栏目的 routeAdmin，
 * 与 HTTP 站长接口（/api/admin/<api>…）走同一份校验与存储逻辑。
 */
import { z } from 'zod';
import { ADMIN_SLUG_RE, CONTENT_SECTIONS, CONTENT_SECTION_KEYS, contentPath, type ContentSectionKey } from '@blog/core/content-sections';
import { PREVIEW_URI } from '@blog/core/mcp-app-preview';
import { siteLink } from './mcp-skills';
import type { Env } from './env';
import { HttpError } from './http';
import type { ToolDef } from './mcp';
import { CONTENT_ADMIN } from './content-registry';

const SECTION_HELP = CONTENT_SECTIONS.map((s) => `${s.key}=${s.label}`).join('，');
const section = z.enum(CONTENT_SECTION_KEYS as [ContentSectionKey, ...ContentSectionKey[]]).describe(`内容栏目：${SECTION_HELP}`);
const slug = z.string().regex(ADMIN_SLUG_RE).describe('条目地址（slug）');

/** 以站长身份调用某个栏目的 routeAdmin，返回 JSON；错误照原样抛出（HttpError 带校验问题列表）。 */
async function call(env: Env, key: ContentSectionKey, method: 'GET' | 'PUT' | 'DELETE', rest = '', body?: unknown): Promise<Record<string, unknown>> {
  const c = CONTENT_ADMIN.find((s) => s.key === key)!;
  const sub = `/${c.api}${rest}`;
  const res = await c.route(new Request(`https://mcp.internal/api/admin${sub}`, { method }), env, sub, async () => body);
  if (!res) throw new HttpError(404, 'not_found', '内容不存在');
  return (await res.json()) as Record<string, unknown>;
}
const meta = (key: ContentSectionKey) => CONTENT_SECTIONS.find((s) => s.key === key)!;
/** 1.64：结果里带栏目名，已发布的条目带公开链接（预览视图用）。 */
function withLinks(env: Env, key: ContentSectionKey, item: unknown): Record<string, unknown> {
  const it = (item ?? {}) as { slug?: unknown; status?: unknown };
  const url = it.status === 'published' && typeof it.slug === 'string' ? siteLink(env, contentPath(key, it.slug)) : undefined;
  return { section: key, label: meta(key).label, item, ...(url ? { url } : {}) };
}

export const CONTENT_TOOLS: ToolDef[] = [
  {
    name: 'list_content',
    title: '列出内容栏目的条目',
    description: `列出某个内容栏目的全部条目摘要（含草稿），可按状态筛选。${SECTION_HELP}。`,
    input: z.object({ section, status: z.enum(['all', 'published', 'draft']).optional().describe('默认 all') }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async (env, a: { section: ContentSectionKey; status?: 'all' | 'published' | 'draft' }) => {
      const m = meta(a.section);
      const list = ((await call(env, a.section, 'GET'))[m.list] ?? []) as { status?: string }[];
      const items = a.status && a.status !== 'all' ? list.filter((x) => x.status === a.status) : list;
      return { section: a.section, label: m.label, count: items.length, items };
    },
  },
  {
    name: 'get_content',
    title: '读取内容栏目的一个条目',
    description: '按地址读取一个条目的完整 JSON（含草稿）。改动时先读出来，改好后整份交给 upsert_content。',
    input: z.object({ section, slug }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    ui: PREVIEW_URI,
    run: async (env, a: { section: ContentSectionKey; slug: string }) => {
      const m = meta(a.section);
      return withLinks(env, a.section, (await call(env, a.section, 'GET', `/${a.slug}`))[m.item]);
    },
  },
  {
    name: 'upsert_content',
    title: '新建或整份更新一个条目',
    description:
      '整份写入一个条目（按 item.slug 新建或覆盖）。用各栏目自己的校验规则（与站长后台、/api/admin 接口相同）；校验失败时返回 validation_error 和逐项问题（path + message）。新条目建议先存为 status: "draft"。',
    input: z.object({ section, item: z.record(z.string(), z.unknown()).describe('完整条目 JSON（字段见 get_content 读出的示例）') }),
    ui: PREVIEW_URI,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: async (env, a: { section: ContentSectionKey; item: Record<string, unknown> }) => {
      const s = a.item.slug;
      if (typeof s !== 'string' || !ADMIN_SLUG_RE.test(s)) throw new HttpError(400, 'validation_error', '参数校验失败', {}, [{ path: 'slug', message: '地址只能用小写字母、数字和连字符（1–60 个字符）' }]);
      const m = meta(a.section);
      return withLinks(env, a.section, (await call(env, a.section, 'PUT', `/${s}`, a.item))[m.item]);
    },
  },
  {
    name: 'delete_content',
    title: '删除一个条目',
    description: '按地址永久删除一个条目。',
    input: z.object({ section, slug }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a: { section: ContentSectionKey; slug: string }) => `永久删除「${meta(a.section).label}」里的「${a.slug}」？删除后不能恢复。`,
    run: async (env, a: { section: ContentSectionKey; slug: string }) => {
      await call(env, a.section, 'DELETE', `/${a.slug}`);
      return { section: a.section, slug: a.slug, deleted: true };
    },
  },
];
