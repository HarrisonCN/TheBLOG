/**
 * 1.64：MCP Skills 扩展（io.modelcontextprotocol/skills，SEP-2640）与 MCP Apps 视图资源。
 *
 * 技能 blog-content：告诉代理怎样用文章工具与 1.63 的内容栏目工具把内容一次写对——先读后写、草稿优先、
 * 整份写回、按校验问题逐条修正。SKILL.md 之外，每个内容栏目一份 references/<栏目>.md，字段从同一份来源生成：
 * 有 content-kit 字段表的栏目用字段表（类型、长度、枚举、必填 / 可选），其余用新建模板（@blog/core/content-templates）。
 * 文件通过 resources/read 读取；skills/list 给出每个文件的 sha256 摘要与字节数，客户端据此校验。
 * 技能只对站长令牌（admin 作用域）列出——它讲的都是站长工具。
 */
import { CONTENT_SECTIONS, type ContentSectionKey } from '@blog/core/content-sections';
import { CONTENT_TEMPLATES } from '@blog/core/content-templates';
import { BASE, type Field, type Schema } from '@blog/core/content-kit';
import { MCP_APP_MIME, PREVIEW_URI, previewAppHtml, previewResourceDomains } from '@blog/core/mcp-app-preview';
import { SCHEMA as circles } from '@blog/core/circles-core';
import { SCHEMA as qa } from '@blog/core/qa-core';
import { SCHEMA as polls } from '@blog/core/polls-core';
import { SCHEMA as activity } from '@blog/core/activity-core';
import { SCHEMA as relay } from '@blog/core/relay-core';
import { SCHEMA as meetups } from '@blog/core/meetups-core';
import { SCHEMA as bookclub } from '@blog/core/bookclub-core';
import { SCHEMA as threads } from '@blog/core/threads-core';
import { SCHEMA as profiles } from '@blog/core/profiles-core';
import { SCHEMA as weekly } from '@blog/core/weekly-core';
import { SCHEMA as bookmarks } from '@blog/core/bookmarks-core';
import { SCHEMA as treehole } from '@blog/core/treehole-core';
import { SCHEMA as swap } from '@blog/core/swap-core';
import { SCHEMA as life } from '@blog/core/life-core';
import { SCHEMA as guidelines } from '@blog/core/guidelines-core';
import { SCHEMA as habits } from '@blog/core/habits-core';
import { SCHEMA as wiki } from '@blog/core/wiki-core';
import { SCHEMA as local } from '@blog/core/local-core';
import { SCHEMA as prompts } from '@blog/core/prompts-core';
import { SCHEMA as lists } from '@blog/core/lists-core';
import { SCHEMA as capsule } from '@blog/core/capsule-core';
import { SCHEMA as explore } from '@blog/core/explore-core';
import { SCHEMA as penpals } from '@blog/core/penpals-core';
import { SCHEMA as watchlog } from '@blog/core/watchlog-core';
import { SCHEMA as squads } from '@blog/core/squads-core';
import { SCHEMA as wishes } from '@blog/core/wishes-core';
import { SCHEMA as study } from '@blog/core/study-core';
import { SCHEMA as quiz } from '@blog/core/quiz-core';
import { SCHEMA as debate } from '@blog/core/debate-core';
import { SCHEMA as welcome } from '@blog/core/welcome-core';
import { SCHEMA as year } from '@blog/core/year-core';
import { SCHEMA as bookdrift } from '@blog/core/bookdrift-core';
import { SCHEMA as shopnotes } from '@blog/core/shopnotes-core';
import { SCHEMA as retro } from '@blog/core/retro-core';
import { SCHEMA as howto } from '@blog/core/howto-core';
import { SCHEMA as milestones } from '@blog/core/milestones-core';
import { SCHEMA as studybuddy } from '@blog/core/studybuddy-core';
import { SCHEMA as playlists } from '@blog/core/playlists-core';
import { SCHEMA as trips } from '@blog/core/trips-core';
import { SCHEMA as fitness } from '@blog/core/fitness-core';
import { SCHEMA as pets } from '@blog/core/pets-core';
import { SCHEMA as poems } from '@blog/core/poems-core';
import { SCHEMA as volunteer } from '@blog/core/volunteer-core';
import { SCHEMA as careers } from '@blog/core/careers-core';
import { SCHEMA as pickup } from '@blog/core/pickup-core';
import { SCHEMA as snippets } from '@blog/core/snippets-core';
import { SCHEMA as til } from '@blog/core/til-core';
import { SCHEMA as uses } from '@blog/core/uses-core';
import { SCHEMA as postmortems } from '@blog/core/postmortems-core';
import { SCHEMA as goodfirst } from '@blog/core/goodfirst-core';
import { SCHEMA as papers } from '@blog/core/papers-core';
import type { McpScope } from '@blog/core/open-core';
import type { Env } from './env';

export const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills';
export const SKILL_NAME = 'blog-content';
const SKILL_ROOT = `skill://winston-blog/${SKILL_NAME}`;
export const SKILL_URI = `${SKILL_ROOT}/SKILL.md`;
const refUri = (key: string) => `${SKILL_ROOT}/references/${key}.md`;

/** 有字段表的 8 个栏目（1.51 起）；字段表就是校验规则本身。 */
export const SECTION_SCHEMAS: Partial<Record<ContentSectionKey, Schema>> = { circles, qa, polls, activity, relay, meetups, bookclub, threads, profiles, weekly, bookmarks, treehole, swap, life, guidelines, habits, wiki, local, prompts, lists, capsule, explore, penpals, watchlog, squads, wishes, study, quiz, debate, welcome, year, bookdrift, shopnotes, retro, howto, milestones, studybuddy, playlists, trips, fitness, pets, poems, volunteer, careers, pickup, snippets, til, uses, postmortems, goodfirst, papers };

const DESCRIPTION =
  '管理 Winston 博客的文章和 26 个内容栏目（术语表、视觉杂志、问答区、话题广场……）：先读后写、新内容先存草稿、整份写回、按校验问题逐条修正。用户要新建、修改、发布或删除博客内容时使用；配合 list_content / get_content / upsert_content / delete_content 与文章工具。';

// ------------------------------------------------------------ 字段说明
function describeField(f: Field): string {
  switch (f.k) {
    case 's':
      return `字符串，≤ ${f.max} 字`;
    case 'p':
      return `段落数组，${f.min}–${f.max} 段，每段 ≤ ${f.len} 字`;
    case 'i':
      return `整数，${f.lo}–${f.hi}`;
    case 'e':
      return `只能是 ${f.vals.map((v) => `\`${v}\``).join(' / ')}`;
    case 'd':
      return '日期 YYYY-MM-DD';
    case 'dt':
      return '日期时间 YYYY-MM-DDTHH:MM（北京时间）';
    case 'u':
      return '链接，必须是 https:// 地址（≤ 300 字符）';
    case 'b':
      return 'true / false';
    case 't':
      return `标签数组，最多 ${f.max} 个，每个 ≤ ${f.len} 字`;
    case 'l':
      return `对象数组，${f.min}–${f.max} 项，每项字段见下`;
  }
}

function schemaLines(schema: Schema, prefix = '', depth = 0): string[] {
  const pad = '  '.repeat(depth);
  return Object.entries(schema).flatMap(([k, f]) => {
    const opt = 'opt' in f && f.opt ? '可选' : '必填';
    const line = `${pad}- \`${prefix}${k}\`（${f.label}，${opt}）：${describeField(f)}`;
    return f.k === 'l' ? [line, ...schemaLines(f.of, `${prefix}${k}[].`, depth + 1)] : [line];
  });
}

function typeOfTemplate(v: unknown): string {
  if (Array.isArray(v)) return v.length && v[0] && typeof v[0] === 'object' ? '对象数组' : '数组（字符串或数字）';
  if (v && typeof v === 'object') return '对象';
  if (typeof v === 'number') return '数字';
  if (typeof v === 'boolean') return 'true / false';
  return '字符串';
}

function templateLines(shape: unknown, optional: ReadonlySet<string>, prefix = '', depth = 0): string[] {
  if (!shape || typeof shape !== 'object' || Array.isArray(shape)) return [];
  const pad = '  '.repeat(depth);
  return Object.entries(shape as Record<string, unknown>).flatMap(([k, v]) => {
    const path = `${prefix}${k}`;
    const line = `${pad}- \`${path}\`：${typeOfTemplate(v)}${optional.has(path) ? '（可选，不用时整个字段省略，不要给空值）' : ''}`;
    if (Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object') return [line, ...templateLines(v[0], optional, `${path}[].`, depth + 1)];
    if (v && typeof v === 'object' && !Array.isArray(v)) return [line, ...templateLines(v, optional, `${path}.`, depth + 1)];
    return [line];
  });
}

function referenceFor(s: (typeof CONTENT_SECTIONS)[number]): string {
  const schema = SECTION_SCHEMAS[s.key];
  const t = CONTENT_TEMPLATES[s.key];
  const fields = schema
    ? [
        '字段表就是这个栏目的校验规则（content-kit）：',
        '',
        ...schemaLines({ ...BASE, ...schema }),
        '- `fictional`（虚构声明，必填）：必须为 `true`（演示站只收录虚构内容）',
        '- `date`（日期，必填）：YYYY-MM-DD',
        '- `status`（状态，必填）：`published` / `draft`',
      ]
    : [
        '这个栏目没有字段表，下面是它的数据结构（类型来自现有条目；长度、取值范围等以校验返回的问题为准）：',
        '',
        ...templateLines(t.shape, new Set(t.optional)),
      ];
  return [
    `# ${s.label}（\`${s.key}\`）`,
    '',
    `- 工具参数：\`section: "${s.key}"\``,
    `- 公开详情页：\`${s.path}<slug>/\`（只有 \`status: "published"\` 的条目公开）`,
    `- 站长接口：\`/api/admin/${s.api}\`（列表键 \`${s.list}\`，单条键 \`${s.item}\`）`,
    `- 单条大小上限：${s.kb} KB`,
    `- 上线版本：${s.since}`,
    '',
    '## 字段',
    '',
    ...fields,
    '',
    '## 写之前',
    '',
    '先用 `get_content` 读一条现有条目当参照（字段的写法、顺序、取值风格），改好后整份交给 `upsert_content`。',
    '',
  ].join('\n');
}

function skillMd(): string {
  const rows = CONTENT_SECTIONS.map((s) => `| \`${s.key}\` | ${s.label} | \`${s.path}<slug>/\` | [references/${s.key}.md](references/${s.key}.md) |`);
  return [
    '---',
    `name: ${SKILL_NAME}`,
    `description: ${DESCRIPTION}`,
    '---',
    '',
    '# 管理博客内容',
    '',
    '这个博客有两类内容：**文章**（Markdown 正文，`list_posts` / `get_post` / `create_post` / `update_post` / `publish_post` / `delete_post`），',
    '和 1.33–1.58 的 **26 个内容栏目**（结构化 JSON，四个通用工具按 `section` 选栏目）。',
    '',
    '## 工作流程',
    '',
    '1. **先读**：`list_content`（`section`、可选 `status`）看现有条目；再用 `get_content` 读一条完整 JSON 当参照。文章用 `list_posts` / `get_post`。',
    '2. **整份写回**：`upsert_content` 按 `item.slug` 新建或覆盖整条，不是局部更新——改一个字段也要把读出来的整份带回去。',
    '3. **新内容先存草稿**：`status: "draft"`；用户确认后再改成 `"published"`（文章用 `publish_post`）。',
    '4. **地址（slug）**：小写字母、数字、连字符，1–60 个字符，开头结尾不能是连字符；同一栏目里不能重复。改地址等于新建一条再删旧的。',
    '5. **按校验问题修正**：写入失败会返回 `validation_error` 和逐项问题（`path` + `message`，如 `pages.2.title`）。逐条改正后重试，不要删字段或填空值绕过。',
    '6. **可选字段**：不用就整个省略，不要写空字符串、空数组或 `null`。',
    '7. **删除不可恢复**：`delete_content` / `delete_post` 以及整表替换的工具（`update_friends` 等）会先请用户确认（支持确认的客户端）；用户拒绝时不会执行。',
    '8. **预览**：`get_post`、`get_content`、`upsert_content` 的结果在支持 MCP Apps 的客户端里会显示成预览卡片；已发布的条目带公开链接。',
    '',
    '## 日期与状态',
    '',
    '- `date`：YYYY-MM-DD；日期时间字段：YYYY-MM-DDTHH:MM（北京时间）。',
    '- `status`：`published` 或 `draft`。',
    '- 1.51 起的栏目（有字段表）要求 `fictional: true`。',
    '',
    '## 栏目一览',
    '',
    '| section | 名称 | 公开页面 | 字段说明 |',
    '|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}

// ------------------------------------------------------------ 文件表 + 摘要
interface SkillFile {
  uri: string;
  name: string;
  text: string;
}
let files: SkillFile[] | undefined;
function skillFiles(): SkillFile[] {
  files ??= [{ uri: SKILL_URI, name: 'SKILL.md', text: skillMd() }, ...CONTENT_SECTIONS.map((s) => ({ uri: refUri(s.key), name: `references/${s.key}.md`, text: referenceFor(s) }))];
  return files;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
let entry: Promise<SkillEntry> | undefined;
export interface SkillEntry {
  uri: string;
  frontmatter: { name: string; description: string };
  resources: { uri: string; digest: string; size: number }[];
}
/** skills/list 与 skills/get 的条目（摘要按文件的 UTF-8 字节计算，部署内不变，缓存）。 */
export function skillEntry(): Promise<SkillEntry> {
  entry ??= (async () => ({
    uri: SKILL_URI,
    frontmatter: { name: SKILL_NAME, description: DESCRIPTION },
    resources: await Promise.all(
      skillFiles().map(async (f) => {
        const bytes = new TextEncoder().encode(f.text);
        return { uri: f.uri, digest: `sha256:${hex(await crypto.subtle.digest('SHA-256', bytes))}`, size: bytes.byteLength };
      }),
    ),
  }))();
  return entry;
}

export const skillsVisible = (scope: McpScope) => scope === 'admin';

// ------------------------------------------------------------ 资源（MCP Apps 视图 + 技能文件）
export interface ResourceInfo {
  uri: string;
  name: string;
  title?: string;
  description?: string;
  mimeType: string;
}

export function listResources(scope: McpScope): ResourceInfo[] {
  const ui: ResourceInfo = { uri: PREVIEW_URI, name: 'preview.html', title: '博客内容预览', description: 'get_post / get_content / upsert_content 结果的预览卡片（MCP Apps）', mimeType: MCP_APP_MIME };
  if (!skillsVisible(scope)) return [ui];
  return [ui, ...skillFiles().map((f) => ({ uri: f.uri, name: f.name, title: f.name === 'SKILL.md' ? '技能：管理博客内容' : undefined, mimeType: 'text/markdown' }))];
}

/** 站点上的公开链接（SITE_URL + 站内路径）；没配置 SITE_URL 时返回 undefined。 */
export function siteLink(env: Env, path: string): string | undefined {
  if (!env.SITE_URL) return undefined;
  try {
    const base = new URL(env.SITE_URL.replace(/\/?$/, '/'));
    if (base.protocol !== 'https:' && base.protocol !== 'http:') return undefined;
    return new URL(path.replace(/^\//, ''), base).href;
  } catch {
    return undefined;
  }
}

/** 视图与链接用的地址：站点（SITE_URL）与 Worker 自己的 origin（R2 图片在 /api/ 下）。 */
export function originsFor(env: Env, req: Request): { site?: string; api: string } {
  return { site: env.SITE_URL || undefined, api: new URL(req.url).origin };
}

/** resources/read：找不到（或令牌看不到）返回 null。 */
export function readResource(uri: string, scope: McpScope, env: Env, req: Request): { contents: Record<string, unknown>[] } | null {
  if (uri === PREVIEW_URI) {
    const o = originsFor(env, req);
    return {
      contents: [{ uri, mimeType: MCP_APP_MIME, text: previewAppHtml(o), _meta: { ui: { csp: { resourceDomains: previewResourceDomains(o) }, prefersBorder: true } } }],
    };
  }
  if (!skillsVisible(scope)) return null;
  const f = skillFiles().find((x) => x.uri === uri);
  return f ? { contents: [{ uri, mimeType: 'text/markdown', text: f.text }] } : null;
}
