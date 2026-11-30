/**
 * 1.65：按 AI 爬虫策略（ai-policy.ts）生成给爬虫 / AI 读的文件：robots.txt、Markdown 副本、llms.txt。
 * 只有预渲染（web/src/agent-files.ts）与后台的 robots.txt 预览用，不进前台首屏。纯函数、零依赖。
 */
import { LABELS } from './content-labels';
import type { AiPolicy } from './ai-policy';

export interface CrawlerInfo {
  agent: string;
  operator: string;
  note: string;
}
/** 训练（或训练用途的控制令牌）。 */
export const AI_TRAINING_CRAWLERS: readonly CrawlerInfo[] = [
  { agent: 'GPTBot', operator: 'OpenAI', note: '模型训练' },
  { agent: 'ClaudeBot', operator: 'Anthropic', note: '模型训练' },
  { agent: 'Google-Extended', operator: 'Google', note: 'Gemini 训练与 grounding 的控制令牌（不影响 Google 搜索）' },
  { agent: 'Applebot-Extended', operator: 'Apple', note: 'Apple 生成式模型训练的控制令牌（不影响 Applebot 搜索）' },
  { agent: 'CCBot', operator: 'Common Crawl', note: '公开语料库，常被用来训练模型' },
  { agent: 'Meta-ExternalAgent', operator: 'Meta', note: '模型训练' },
  { agent: 'Bytespider', operator: 'ByteDance', note: '模型训练' },
];
/** 问答 / 搜索 / 用户发起的抓取（会在回答里引用、带链接）。 */
export const AI_ANSWER_CRAWLERS: readonly CrawlerInfo[] = [
  { agent: 'OAI-SearchBot', operator: 'OpenAI', note: 'ChatGPT 搜索索引' },
  { agent: 'ChatGPT-User', operator: 'OpenAI', note: '用户在 ChatGPT 里让它打开网页' },
  { agent: 'Claude-SearchBot', operator: 'Anthropic', note: 'Claude 搜索索引' },
  { agent: 'Claude-User', operator: 'Anthropic', note: '用户在 Claude 里让它打开网页' },
  { agent: 'PerplexityBot', operator: 'Perplexity', note: 'Perplexity 搜索索引' },
  { agent: 'Perplexity-User', operator: 'Perplexity', note: '用户发起的抓取' },
  { agent: 'DuckAssistBot', operator: 'DuckDuckGo', note: 'DuckAssist 回答' },
  { agent: 'MistralAI-User', operator: 'Mistral', note: '用户在 Le Chat 里让它打开网页' },
];

const yn = (b: boolean) => (b ? 'yes' : 'no');

/** robots.txt 全文。base 是站点部署前缀（/ 或 /TheBLOG/），sitemap 是绝对地址（没有时不写）。 */
export function robotsTxt(policy: AiPolicy, o: { base: string; sitemap?: string }): string {
  const base = o.base.endsWith('/') ? o.base : `${o.base}/`;
  const group = (title: string, list: readonly CrawlerInfo[]) => [`# ${title}`, ...list.map((c) => `User-agent: ${c.agent}`), `Disallow: ${base}`, ''];
  return [
    '# 由站点设置生成（后台「展示设置 → AI 与爬虫」）。',
    '# Content Signals：search = 搜索索引；ai-input = AI 实时问答 / 引用；ai-train = 训练模型。',
    '',
    'User-agent: *',
    `Content-Signal: search=yes, ai-input=${yn(policy.answer)}, ai-train=${yn(policy.train)}`,
    `Allow: ${base}`,
    `Disallow: ${base}admin/`,
    '',
    ...(policy.train ? [] : group('AI 训练：不允许', AI_TRAINING_CRAWLERS)),
    ...(policy.answer ? [] : group('AI 问答 / 搜索：不允许', AI_ANSWER_CRAWLERS)),
    ...(o.sitemap ? [`Sitemap: ${o.sitemap}`, ''] : []),
  ].join('\n');
}

// ------------------------------------------------------------ Markdown 副本
const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const label = (k: string) => LABELS[k] ?? k;

export interface PostForMarkdown {
  title: string;
  summary?: string;
  contentMd: string;
  date?: string | null;
  category?: string | null;
  tags?: string[];
  url?: string;
  cover?: string;
}

export function postMarkdown(p: PostForMarkdown): string {
  const meta = [
    p.date ? `- 日期：${p.date.slice(0, 10)}` : '',
    p.category ? `- 分类：${p.category}` : '',
    p.tags?.length ? `- 标签：${p.tags.join('、')}` : '',
    p.url ? `- 原文：${p.url}` : '',
  ].filter(Boolean);
  return [`# ${oneLine(p.title)}`, '', ...(p.summary ? [`> ${oneLine(p.summary)}`, ''] : []), ...(meta.length ? [...meta, ''] : []), ...(p.cover ? [`![](${p.cover})`, ''] : []), p.contentMd.trim(), ''].join('\n');
}

const SKIP = new Set(['slug', 'title', 'summary', 'status', 'fictional', 'date']);
const TITLE_KEYS = ['title', 'name', 'question', 'label', 'heading', 'person', 'text'];
const titleOf = (o: Record<string, unknown>) => {
  for (const k of TITLE_KEYS) if (typeof o[k] === 'string' && (o[k] as string).trim()) return oneLine(o[k] as string);
  return '';
};
const isImage = (o: Record<string, unknown>) => typeof o.src === 'string' && /\.(?:avif|webp|png|jpe?g|gif)(?:[?#].*)?$/i.test(o.src);
const long = (s: string) => s.length > 80 || s.includes('\n');

/** 一个对象的字段 → Markdown 行；depth 控制标题级别（## / ### / ####）。 */
function fieldsToMd(o: Record<string, unknown>, depth: number, abs: (src: string) => string, skip: Set<string>): string[] {
  const h = '#'.repeat(Math.min(depth, 6));
  const short: string[] = [];
  const blocks: string[] = [];
  for (const [k, v] of Object.entries(o)) {
    if (skip.has(k) || v === null || v === undefined || v === '') continue;
    if (typeof v === 'string') {
      if (long(v)) blocks.push(`${h} ${label(k)}`, '', v.trim(), '');
      else short.push(`- ${label(k)}：${v}`);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      short.push(`- ${label(k)}：${typeof v === 'boolean' ? (v ? '是' : '否') : v}`);
    } else if (Array.isArray(v)) {
      if (!v.length) continue;
      if (v.every((x) => typeof x === 'string' || typeof x === 'number')) {
        const strs = v.map(String);
        if (strs.some(long)) blocks.push(`${h} ${label(k)}`, '', ...strs.flatMap((s) => [s.trim(), '']));
        else short.push(`- ${label(k)}：${strs.join('、')}`);
      } else {
        blocks.push(`${h} ${label(k)}`, '');
        v.forEach((x, i) => {
          if (isObj(x) && isImage(x)) blocks.push(`![${oneLine(String(x.alt ?? ''))}](${abs(String(x.src))})`, '');
          else if (isObj(x)) {
            const t = titleOf(x);
            blocks.push(`${'#'.repeat(Math.min(depth + 1, 6))} ${t || `${label(k)} ${i + 1}`}`, '', ...fieldsToMd(x, depth + 2, abs, new Set(t ? TITLE_KEYS.filter((tk) => x[tk] !== undefined && oneLine(String(x[tk])) === t) : [])));
          } else if (Array.isArray(x)) blocks.push(`- ${x.map(String).join('、')}`, '');
        });
      }
    } else if (isObj(v)) {
      if (isImage(v)) blocks.push(`![${oneLine(String(v.alt ?? ''))}](${abs(String(v.src))})`, '');
      else {
        const inner = fieldsToMd(v, depth + 1, abs, new Set());
        if (inner.length) blocks.push(`${h} ${label(k)}`, '', ...inner);
      }
    }
  }
  return [...(short.length ? [...short, ''] : []), ...blocks];
}

export interface ItemForMarkdown {
  /** 栏目名 */
  label: string;
  url?: string;
  item: Record<string, unknown>;
  /** 站内相对图片地址 → 绝对地址 */
  abs?: (src: string) => string;
}

/** 内容栏目条目 → Markdown（通用：标题、简介、栏目 / 日期 / 原文，其余字段按类型展开，图片转成绝对地址）。 */
export function itemMarkdown(x: ItemForMarkdown): string {
  const it = x.item;
  const abs = x.abs ?? ((s: string) => s);
  const title = typeof it.title === 'string' ? it.title : typeof it.name === 'string' ? it.name : String(it.slug ?? '');
  const meta = [`- 栏目：${x.label}`, typeof it.date === 'string' ? `- 日期：${it.date}` : '', x.url ? `- 原文：${x.url}` : ''].filter(Boolean);
  return [`# ${oneLine(title)}`, '', ...(typeof it.summary === 'string' && it.summary ? [`> ${oneLine(it.summary)}`, ''] : []), ...meta, '', ...fieldsToMd(it, 2, abs, SKIP)].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

// ------------------------------------------------------------ llms.txt
export interface LlmsLink {
  title: string;
  url: string;
  summary?: string;
}
export interface LlmsInput {
  title: string;
  description: string;
  siteUrl: string;
  posts: LlmsLink[];
  sections: { label: string; url: string; items: LlmsLink[] }[];
  optional?: LlmsLink[];
}

const linkLine = (l: LlmsLink) => `- [${oneLine(l.title).replace(/[[\]]/g, '')}](${l.url})${l.summary ? `: ${oneLine(l.summary)}` : ''}`;

/** llms.txt（llmstxt.org）：H1 站名、引用块简介、H2 分组的链接列表；可跳过的放在 Optional。 */
export function llmsTxt(i: LlmsInput): string {
  const out = [`# ${oneLine(i.title)}`, '', `> ${oneLine(i.description || i.title)}`, '', `站点：${i.siteUrl}。下面的链接都指向页面的 Markdown 副本（页面地址后加 index.md）；页面本身是给人看的 HTML。`, ''];
  if (i.posts.length) out.push('## 文章', '', ...i.posts.map(linkLine), '');
  for (const s of i.sections) if (s.items.length) out.push(`## ${s.label}`, '', `栏目首页：${s.url}`, '', ...s.items.map(linkLine), '');
  if (i.optional?.length) out.push('## Optional', '', ...i.optional.map(linkLine), '');
  return out.join('\n');
}
