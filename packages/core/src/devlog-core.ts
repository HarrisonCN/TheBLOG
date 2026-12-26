/**
 * L112 自动开发日志：Motionary / Sigilrail 每发一个 GitHub Release，Worker 的定时任务就按这里的规则
 * 生成一篇「开发日志」草稿（只存草稿，发布永远由站长自己点）。纯函数，worker 与 web（后台面板 / 测试）共用。
 *
 * - 没配 AI：中文开头（哪天发的、接在哪一版之后、有没有不兼容改动、新增了哪些组件）+ 按小节整理的更新要点
 *   （要点保留发布说明原文，不机器翻译，免得改错意思）+ 原文链接。
 * - 配了 AI（AI_PROVIDER=openai-compatible）：正文交给模型写成中文，标题 / 摘要 / 标签 / 链接仍由这里生成；
 *   模型输出不合格时退回上面的确定性版本。
 */

export interface DevlogSource {
  /** GitHub 仓库 owner/name */
  repo: string;
  /** 文章里的项目名 */
  project: string;
  /** 草稿 slug 前缀：devlog-<prefix>-<版本> */
  slugPrefix: string;
  tags: string[];
}

/** 默认关注的仓库（迁移 0091 写进 devlog_sources；这里留一份给后台面板和测试） */
export const DEVLOG_DEFAULT_SOURCES: DevlogSource[] = [
  { repo: 'HarrisonCN/Motionary', project: 'Motionary', slugPrefix: 'motionary', tags: ['Motionary', '动效', '开源', '版本更新'] },
  { repo: 'HarrisonCN/sigilrail', project: 'Sigilrail', slugPrefix: 'sigilrail', tags: ['Sigilrail', 'MCP', 'AI 安全', '版本更新'] },
];

export const DEVLOG_CATEGORY = '开发日志';
export const DEVLOG_SERIES = '开发日志';
/** 每个仓库每小时最多看一次 GitHub（cron 每 15 分钟一次，靠这个间隔限速） */
export const DEVLOG_INTERVAL_MS = 55 * 60_000;
/** 一次定时任务里每个仓库最多生成几篇（一口气补发很多 Release 时，剩下的下个小时接着生成） */
export const DEVLOG_MAX_PER_RUN = 3;

export interface DevlogRelease {
  id: number;
  tag: string;
  name: string;
  body: string;
  url: string;
  publishedAt: string;
  prerelease: boolean;
  draft: boolean;
}

/** GitHub REST 的 release 对象 → 只留用得到的字段；不像 release 的返回 null */
export function normalizeRelease(j: unknown): DevlogRelease | null {
  const o = (j ?? {}) as Record<string, unknown>;
  if (typeof o.tag_name !== 'string' || !o.tag_name) return null;
  return {
    id: typeof o.id === 'number' ? o.id : 0,
    tag: o.tag_name,
    name: typeof o.name === 'string' ? o.name : '',
    body: typeof o.body === 'string' ? o.body.replace(/\r\n?/g, '\n') : '',
    url: typeof o.html_url === 'string' ? o.html_url : '',
    publishedAt: typeof o.published_at === 'string' ? o.published_at : typeof o.created_at === 'string' ? o.created_at : '',
    prerelease: o.prerelease === true,
    draft: o.draft === true,
  };
}

/** 正式版：不是草稿、不是预发布（rc / beta），标签里也没有预发布后缀 */
export const isStable = (r: DevlogRelease) => !r.draft && !r.prerelease && !/-(?:rc|alpha|beta|pre|next|canary)\b/i.test(r.tag);

/** v18.6.0 → 18.6.0 */
export const versionOf = (tag: string) => tag.trim().replace(/^v(?=\d)/i, '');

/** devlog-motionary-18-6-0（符合文章 slug 规则：小写字母数字和单个连字符，最长 80） */
export function devlogSlug(prefix: string, tag: string): string {
  const v = versionOf(tag)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const p = prefix.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
  return `devlog-${p}-${v || 'release'}`.slice(0, 80).replace(/-+$/, '');
}

/** 按发布时间从旧到新 */
export const byPublished = (a: DevlogRelease, b: DevlogRelease) => (a.publishedAt < b.publishedAt ? -1 : a.publishedAt > b.publishedAt ? 1 : a.id - b.id);

/** 还没处理过的正式版，从旧到新，最多 limit 个 */
export function pickNew(releases: DevlogRelease[], known: Set<string>, limit = DEVLOG_MAX_PER_RUN): DevlogRelease[] {
  return releases.filter((r) => isStable(r) && !known.has(r.tag)).sort(byPublished).slice(0, limit);
}

/** 同一仓库里，这一版之前最近的一个正式版（用来写「接在 x 之后」和对比链接） */
export function previousStable(all: DevlogRelease[], rel: DevlogRelease): DevlogRelease | null {
  const older = all.filter((r) => isStable(r) && r.tag !== rel.tag && byPublished(r, rel) < 0).sort(byPublished);
  return older.at(-1) ?? null;
}

// ============================================================ 发布说明解析
const SECTION_ZH: [RegExp, string][] = [
  [/^(breaking( changes?)?|不兼容.*)$/i, '不兼容改动'],
  [/^(added|new|features?|新增|新功能)$/i, '新增'],
  [/^(changed|changes|improved|improvements?|改动|改进)$/i, '改动'],
  [/^(fixed|fix(es)?|bug ?fixes|修复)$/i, '修复'],
  [/^(removed|移除|删除)$/i, '移除'],
  [/^(deprecated|弃用)$/i, '弃用'],
  [/^(security|安全)$/i, '安全'],
  [/^(performance|perf|性能)$/i, '性能'],
  [/^(docs?|documentation|文档)$/i, '文档'],
  [/^(tests?|testing|测试)$/i, '测试'],
  [/^(size|bundle size|体积)$/i, '体积'],
];
export function sectionTitleZh(raw: string): string {
  const t = raw.replace(/[#*_`:：]/g, '').trim();
  for (const [re, zh] of SECTION_ZH) if (re.test(t)) return zh;
  return t;
}

export interface NotesSection {
  /** 原文小节名 */
  title: string;
  /** 中文小节名（认不出的保留原文） */
  zh: string;
  items: string[];
  /** 小节里不是列表项的段落 */
  text: string[];
}
export interface ParsedNotes {
  /** 第一个小节标题之前的段落（多半是一句「这一版是什么」） */
  lead: string[];
  sections: NotesSection[];
}

/** 把发布说明拆成「开头段落 + 小节（### Added …）」；没有小节标题时，顶层列表归到一个「更新」小节 */
export function parseNotes(body: string): ParsedNotes {
  const lead: string[] = [];
  const sections: NotesSection[] = [];
  let cur: NotesSection | null = null;
  let para: string[] = [];
  const flush = () => {
    const p = para.join(' ').replace(/\s+/g, ' ').trim();
    para = [];
    if (!p) return;
    if (cur) cur.text.push(p);
    else lead.push(p);
  };
  const lines = (body ?? '').replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  let fence = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const h = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      cur = { title: h[1]!.trim(), zh: sectionTitleZh(h[1]!), items: [], text: [] };
      sections.push(cur);
      continue;
    }
    const li = /^\s{0,3}[-*+]\s+(.*)$/.exec(line);
    if (li) {
      flush();
      if (!cur) {
        cur = { title: 'Changes', zh: '更新', items: [], text: [] };
        sections.push(cur);
      }
      cur.items.push(li[1]!.trim());
      continue;
    }
    // 列表项的续行（缩进）并到上一项
    if (cur && cur.items.length && /^\s{2,}\S/.test(line) && !para.length) {
      cur.items[cur.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return { lead, sections: sections.filter((s) => s.items.length || s.text.length) };
}

/** 发布名里的代号：「Motionary 18.6.0 — Field kit」→「Field kit」 */
export function codenameOf(name: string, project: string, tag: string): string {
  let n = (name ?? '').trim();
  const v = versionOf(tag);
  const m = /\s[—–-]\s(.+)$/.exec(n) ?? /[:：]\s*(.+)$/.exec(n);
  if (m) return m[1]!.trim().slice(0, 60);
  n = n.replace(new RegExp(project.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').replace(new RegExp(`v?${v.replace(/\./g, '\\.')}`), '').trim();
  return n.slice(0, 60);
}

/** 新增小节里出现的 Web Components 名（<mo-compass>、<usa-card>…），去重保序 */
export function componentsIn(text: string): string[] {
  return [...new Set([...text.matchAll(/<((?:mo|usa)-[a-z0-9-]+)>/g)].map((m) => m[1]!))];
}

const ALL_TEXT = (p: ParsedNotes) => [...p.lead, ...p.sections.flatMap((s) => [s.title, ...s.items, ...s.text])].join('\n');

/** 几个能从英文发布说明里可靠读出来的事实（读不出就不写，宁可少说） */
export function notesFacts(p: ParsedNotes) {
  const all = ALL_TEXT(p);
  const head = [...p.lead, ...p.sections.slice(0, 1).flatMap((s) => s.text)].join(' ');
  const noBreaking = /\b(nothing|not|no|non)[ -](is )?breaking\b|\bnot breaking\b|\bno breaking changes?\b/i.test(all);
  const breaking = !noBreaking && (p.sections.some((s) => s.zh === '不兼容改动') || /\bBREAKING\b/.test(all));
  const githubOnly = /\bGitHub-only\b/i.test(head);
  const added = p.sections.filter((s) => s.zh === '新增');
  const comps = componentsIn(added.flatMap((s) => [...s.items, ...s.text]).join('\n'));
  const count = (zh: string) => p.sections.filter((s) => s.zh === zh).reduce((n, s) => n + s.items.length, 0);
  return { breaking, noBreaking, githubOnly, components: comps, added: count('新增'), fixed: count('修复'), changed: count('改动') };
}

// ============================================================ 生成草稿
export interface DevlogDraft {
  slug: string;
  title: string;
  summary: string;
  contentMd: string;
  tags: string[];
  category: string;
  series: string;
}

const pad = (n: number) => String(n);
/** 2026-12-17T13:18:10Z → 2026 年 12 月 17 日（按 UTC+8，与站点「今天」的默认时区一致） */
export function zhDate(iso: string, tzOffsetMin = 480): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t + tzOffsetMin * 60_000);
  return `${d.getUTCFullYear()} 年 ${pad(d.getUTCMonth() + 1)} 月 ${pad(d.getUTCDate())} 日`;
}

/** 正文里的一段发布说明：去掉可能闭合引用块 / 列表的换行，保持一行 */
const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();

/** 草稿的标题 / 摘要 / 标签（AI 只写正文，这些总由这里生成） */
export function devlogMeta(src: DevlogSource, rel: DevlogRelease) {
  const v = versionOf(rel.tag);
  const code = codenameOf(rel.name, src.project, rel.tag);
  const f = notesFacts(parseNotes(rel.body));
  const bits: string[] = [];
  if (f.components.length) bits.push(`新增 ${f.components.length} 个组件`);
  else if (f.added) bits.push(`新增 ${f.added} 项`);
  if (f.changed) bits.push(`${f.changed} 处改动`);
  if (f.fixed) bits.push(`修复 ${f.fixed} 个问题`);
  if (f.breaking) bits.push('有不兼容改动');
  else if (f.noBreaking) bits.push('没有不兼容改动');
  const title = `${src.project} ${v}${code ? `：${code}` : ' 发布'}`.slice(0, 200);
  const summary = `${src.project} ${v}${code ? `「${code}」` : ' '}${rel.publishedAt ? `在 ${zhDate(rel.publishedAt)}发布` : '发布了'}${bits.length ? `：${bits.join('，')}` : ''}。`.slice(0, 500);
  return { slug: devlogSlug(src.slugPrefix, rel.tag), title, summary, tags: [...new Set(src.tags)].slice(0, 20), category: DEVLOG_CATEGORY, series: DEVLOG_SERIES, version: v, codename: code };
}

/** 文末的链接段：Release 页面、与上一版的对比、仓库 */
export function devlogLinks(src: DevlogSource, rel: DevlogRelease, prev: DevlogRelease | null): string {
  const repoUrl = `https://github.com/${src.repo}`;
  const lines = ['## 链接', ''];
  if (rel.url) lines.push(`- 发布说明（英文原文）：[${rel.tag}](${rel.url})`);
  if (prev) lines.push(`- 和 ${versionOf(prev.tag)} 比改了什么：[${prev.tag}...${rel.tag}](${repoUrl}/compare/${encodeURIComponent(prev.tag)}...${encodeURIComponent(rel.tag)})`);
  lines.push(`- 仓库：[${src.repo}](${repoUrl})`);
  return lines.join('\n');
}

/** 没配 AI 时的确定性草稿 */
export function buildDevlog(src: DevlogSource, rel: DevlogRelease, prev: DevlogRelease | null): DevlogDraft {
  const meta = devlogMeta(src, rel);
  const p = parseNotes(rel.body);
  const f = notesFacts(p);
  const out: string[] = [];
  const open: string[] = [];
  open.push(`${src.project} ${meta.version}${rel.publishedAt ? ` 在 ${zhDate(rel.publishedAt)}发布` : ' 发布了'}${prev ? `，接在 ${versionOf(prev.tag)} 之后` : ''}。`);
  if (meta.codename) open.push(`这一版的名字叫「${meta.codename}」。`);
  if (f.breaking) open.push('这一版有不兼容的改动，升级前先看下面的「不兼容改动」。');
  else if (f.noBreaking) open.push('没有不兼容的改动，已有的用法照常工作。');
  if (f.githubOnly) open.push('这一版只在 GitHub 上发布。');
  out.push(open.join(''));
  if (f.components.length) {
    const shown = f.components.slice(0, 16).map((c) => `\`<${c}>\``).join('、');
    out.push(`这次新加了 ${f.components.length} 个组件：${shown}${f.components.length > 16 ? ' 等' : ''}。`);
  }
  if (p.lead.length) out.push(p.lead.map((l) => `> ${oneLine(l)}`).join('\n>\n'));
  if (p.sections.length) {
    out.push('## 这一版改了什么');
    const order = ['不兼容改动', '新增', '改动', '修复', '性能', '安全', '弃用', '移除', '文档', '测试', '体积'];
    const rank = (s: NotesSection) => {
      const i = order.indexOf(s.zh);
      return i < 0 ? order.length : i;
    };
    for (const s of [...p.sections].sort((a, b) => rank(a) - rank(b))) {
      const block = [`### ${s.zh}`, ''];
      for (const t of s.text) block.push(oneLine(t), '');
      for (const it of s.items) block.push(`- ${oneLine(it)}`);
      out.push(block.join('\n').trim());
    }
  } else if (!p.lead.length) {
    out.push('这一版的发布说明是空的，细节可以看下面的对比链接。');
  }
  out.push(devlogLinks(src, rel, prev));
  return { slug: meta.slug, title: meta.title, summary: meta.summary, contentMd: out.join('\n\n').slice(0, 200_000), tags: meta.tags, category: meta.category, series: meta.series };
}

/** 给 AI 的写作要求（模型只写正文，事实只能来自发布说明） */
export function devlogPrompt(src: DevlogSource, rel: DevlogRelease, prev: DevlogRelease | null): { system: string; user: string } {
  const system =
    '你替 Winston 写他个人博客「开发日志」系列的文章草稿。用简体中文，第一人称，平实、具体、不夸张；短段落；代码名、组件名、命令保持原样并用反引号。' +
    '只根据给你的发布说明写，不编造数字、日期、功能或计划；看不懂的就少写。不要写标题（第一行不要用 #），用 ## 分两三个小节。不要写链接段，链接会另外加。输出 Markdown 正文，不要别的。';
  const user = [
    `项目：${src.project}（${src.repo}）`,
    `版本：${rel.tag}${rel.name ? `，发布名「${rel.name}」` : ''}`,
    rel.publishedAt ? `发布时间：${zhDate(rel.publishedAt)}` : '',
    prev ? `上一个正式版：${prev.tag}` : '',
    '',
    '发布说明（英文原文）：',
    rel.body.slice(0, 12_000),
  ]
    .filter((l, i, a) => l || a[i - 1])
    .join('\n');
  return { system, user };
}

/** AI 写的正文能不能用：要有足够的中文、不能是标题开头、不能带脚本 */
export function acceptAiBody(md: string): string | null {
  const t = (md ?? '').replace(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i, '$1').trim();
  if (t.length < 120 || t.length > 60_000) return null;
  if ((t.match(/[\u4e00-\u9fff]/g) ?? []).length < 60) return null;
  if (/<\s*(script|iframe|object|embed|style)\b/i.test(t) || /javascript:/i.test(t)) return null;
  return t.replace(/^#\s+[^\n]*\n+/, '');
}

/** 用 AI 正文拼出草稿（标题、摘要、标签、链接仍是确定性的） */
export function withAiBody(src: DevlogSource, rel: DevlogRelease, prev: DevlogRelease | null, body: string): DevlogDraft {
  const base = buildDevlog(src, rel, prev);
  return { ...base, contentMd: `${body}\n\n${devlogLinks(src, rel, prev)}` };
}

// ============================================================ 状态（后台面板 / MCP）
export type DevlogStatus = 'baseline' | 'drafted' | 'exists' | 'failed';
export const DEVLOG_STATUS_LABEL: Record<DevlogStatus, string> = {
  baseline: '上线前就有，没生成',
  drafted: '已生成草稿',
  exists: '已有同名文章，跳过',
  failed: '生成失败',
};

// ============================================================ 1.112.1 GitHub 订阅源（Atom）
// Cloudflare Workers 出口 IP 是很多网站共用的，GitHub 公开 API 按 IP 每小时 60 次，常被别人用完（不是我们用的，我们每小时 2 次）。
// 这时改读 github.com/<owner>/<repo>/releases.atom：它不走 API 限额，不需要密钥；正文是渲染好的 HTML，这里转回 Markdown。

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
/** HTML 实体解码（命名的常用几个 + 十进制 / 十六进制） */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** GitHub 渲染出的发布说明 HTML → 能被 parseNotes 读的 Markdown（标题、列表、段落、代码、链接、加粗）；别的标签去掉 */
export function htmlToMd(html: string): string {
  const blocks: string[] = [];
  const keep = (s: string) => `\u0000${blocks.push(s) - 1}\u0000`;
  let s = (html ?? '').replace(/\r\n?/g, '\n');
  s = s.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, '');
  // 代码块先收起来，里面的内容原样保留
  s = s.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, body: string) => keep(`\n\n\`\`\`\n${decodeEntities(body.replace(/<[^>]+>/g, '')).replace(/\n+$/, '')}\n\`\`\`\n\n`));
  s = s.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, body: string) => keep(`\`${decodeEntities(body.replace(/<[^>]+>/g, '')).replace(/`/g, "'")}\``));
  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n: string, t: string) => `\n\n${'#'.repeat(Number(n))} ${t.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, t: string) => {
    const text = t.replace(/<[^>]+>/g, '').trim();
    const url = decodeEntities(href);
    return text ? (/^https:\/\//.test(url) ? `[${text}](${url})` : text) : '';
  });
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/li>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/?(p|div|ul|ol|blockquote|table|tr|hr)\b[^>]*>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  // 列表项里的换行并成一行；多余空行收紧
  s = s
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trimEnd())
    .join('\n')
    .replace(/\n- \s*\n+(?=\S)/g, '\n- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => blocks[Number(i)] ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

const tagText = (xml: string, name: string) => {
  const m = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i').exec(xml);
  if (!m) return '';
  const t = m[1]!.trim();
  const cdata = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(t);
  return cdata ? cdata[1]! : decodeEntities(t);
};

/** GitHub releases.atom → DevlogRelease[]（订阅源不标预发布，靠标签名判断；也没有 GitHub 上的草稿 Release） */
export function parseReleasesFeed(xml: string, repo: string): DevlogRelease[] {
  const out: DevlogRelease[] = [];
  for (const m of (xml ?? '').matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const e = m[1]!;
    const href = /<link\b[^>]*href="([^"]+)"/i.exec(e)?.[1] ?? '';
    const url = decodeEntities(href);
    const fromUrl = /\/releases\/tag\/([^/?#]+)/.exec(url)?.[1];
    const fromId = /\/([^/]+)$/.exec(tagText(e, 'id'))?.[1];
    let tag = '';
    try {
      tag = decodeURIComponent(fromUrl ?? fromId ?? '');
    } catch {
      tag = fromUrl ?? fromId ?? '';
    }
    if (!tag) continue;
    const okUrl = url.startsWith(`https://github.com/${repo}/`) ? url : `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`;
    out.push({ id: 0, tag, name: tagText(e, 'title'), body: htmlToMd(tagText(e, 'content')), url: okUrl, publishedAt: tagText(e, 'updated'), prerelease: false, draft: false });
  }
  return out;
}
