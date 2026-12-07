/**
 * L75 / v1.75.0 社区维基（web = worker 逐字相同，纯函数）：词条的字段表（分类、标签、1–8 个修订版，每版有编号、日期、编辑者、修改说明和完整正文）、
 * 词条互链 [[地址]] / [[地址|显示文字]] 的解析与校验、两个修订版之间的逐段差异、被引用列表。
 * 当前版本 = 编号最大的修订版；校验用 content-kit 的字段表；演示站只收录虚构内容（fictional 必须为 true）。没有网络请求，没有计时器。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const TOPICS = { guide: '指南', tool: '工具', place: '地点', term: '名词' } as const;
export type Topic = keyof typeof TOPICS;
export interface Revision {
  rev: number;
  date: string;
  editor: string;
  note: string;
  body: string[];
}
export interface Item extends BaseSummary {
  fictional: true;
  topic: Topic;
  tags: string[];
  revisions: Revision[];
}
export interface Summary extends BaseSummary {
  topic: Topic;
  tags: string[];
  revs: number;
  editors: number;
  updated: string;
  links: number;
}
export const SCHEMA: Schema = {
  topic: { k: 'e', label: '分类', vals: Object.keys(TOPICS) },
  tags: { k: 't', label: '标签', max: 5, len: 12 },
  revisions: {
    k: 'l',
    label: '修订版',
    min: 1,
    max: 8,
    of: {
      rev: { k: 'i', label: '版本号', lo: 1, hi: 999 },
      date: { k: 'd', label: '修改日期' },
      editor: { k: 's', label: '编辑者', max: 20 },
      note: { k: 's', label: '修改说明', max: 60 },
      body: { k: 'p', label: '正文', min: 1, max: 12, len: 400 },
    },
  },
};
/** 词条互链：[[地址]] 或 [[地址|显示文字]] */
export const LINK_RE = /\[\[([a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?)(?:\|([^\]\[|]{1,30}))?\]\]/g;
export type Seg = { t: 'text'; s: string } | { t: 'link'; slug: string; label: string };
/** 把一段文字拆成普通文字和互链（视图逐段转义，不会产生 HTML） */
export function segments(text: string): Seg[] {
  const out: Seg[] = [];
  let at = 0;
  for (const m of text.matchAll(LINK_RE)) {
    if (m.index! > at) out.push({ t: 'text', s: text.slice(at, m.index) });
    out.push({ t: 'link', slug: m[1]!, label: m[2] ?? m[1]! });
    at = m.index! + m[0].length;
  }
  if (at < text.length) out.push({ t: 'text', s: text.slice(at) });
  return out;
}
/** 一段正文里出现的互链地址（去重，按出现顺序） */
export function linksOf(body: string[]): string[] {
  const out: string[] = [];
  for (const p of body) for (const m of p.matchAll(LINK_RE)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}
/** 去掉互链标记后的纯文字（用于摘要、差异、搜索） */
export const plain = (text: string): string => text.replace(LINK_RE, (_m, s: string, l?: string) => l ?? s);
/** 当前版本 = 编号最大的修订版 */
export const currentRev = (it: Pick<Item, 'revisions'>): Revision => it.revisions.reduce((a, b) => (b.rev > a.rev ? b : a));
export type Op = { op: '=' | '+' | '-'; text: string };
/** 逐段差异（最长公共子序列）：=、+（新增）、-（删除），顺序按新版排列，同一位置先删后增 */
export function diffParas(a: string[], b: string[]): Op[] {
  const n = a.length;
  const m = b.length;
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = a[i] === b[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ op: '=', text: a[i]! });
      i++;
      j++;
    } else if (L[i + 1]![j]! >= L[i]![j + 1]!) out.push({ op: '-', text: a[i++]! });
    else out.push({ op: '+', text: b[j++]! });
  }
  while (i < n) out.push({ op: '-', text: a[i++]! });
  while (j < m) out.push({ op: '+', text: b[j++]! });
  return out;
}
/** 差异统计文字 */
export function diffStat(ops: Op[]): string {
  const c = (k: Op['op']) => ops.filter((o) => o.op === k).length;
  return c('+') + c('-') === 0 ? '两个版本的正文完全相同' : `新增 ${c('+')} 段 · 删除 ${c('-')} 段 · 未变 ${c('=')} 段`;
}
/** 谁引用了 slug：只看已发布词条的当前版本，按地址排序 */
export function backlinks(items: Pick<Item, 'slug' | 'status' | 'revisions'>[], slug: string): string[] {
  return items
    .filter((x) => x.status === 'published' && x.slug !== slug && linksOf(currentRev(x).body).includes(slug))
    .map((x) => x.slug)
    .sort();
}
/** 已发布词条里指向不存在（或未发布）词条的互链：[{from, to}] */
export function brokenLinks(items: Pick<Item, 'slug' | 'status' | 'revisions'>[]): { from: string; to: string }[] {
  const ok = new Set(items.filter((x) => x.status === 'published').map((x) => x.slug));
  const out: { from: string; to: string }[] = [];
  for (const x of items) if (x.status === 'published') for (const to of linksOf(currentRev(x).body)) if (!ok.has(to)) out.push({ from: x.slug, to });
  return out;
}

/** known = 库里已有的其他词条地址；传了才检查互链（已发布词条的当前版本不能链接到不存在的词条，草稿允许先写后补） */
export function validateItem(input: unknown, known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    let prev: Revision | undefined;
    it.revisions.forEach((r, i) => {
      if (prev && r.rev <= prev.rev) bad(`revisions.${i}.rev`, '版本号必须逐版递增');
      if (prev && r.date < prev.date) bad(`revisions.${i}.date`, '修改日期不能早于上一版');
      prev = r;
    });
    const cur = currentRev(it);
    const links = linksOf(cur.body);
    if (links.includes(it.slug)) bad('revisions', '词条不能链接自己');
    if (known && it.status === 'published') {
      const set = new Set(known);
      links.forEach((l) => {
        if (l !== it.slug && !set.has(l)) bad('revisions', `互链 [[${l}]] 指向不存在的词条`);
      });
    }
  });
}
export function summarize(it: Item): Summary {
  const cur = currentRev(it);
  return { ...baseSummary(it), topic: it.topic, tags: it.tags, revs: it.revisions.length, editors: new Set(it.revisions.map((r) => r.editor)).size, updated: cur.date, links: linksOf(cur.body).length };
}
