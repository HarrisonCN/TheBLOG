/**
 * L90 / v1.90.0 年度回顾（web = worker 同一份，纯函数）：一份年度回顾的字段表（编辑昵称、年份、年度气质、简介、3–6 条年度数据、
 * 3–8 件大事：月份、标题、说明、站内去哪、致谢），按月份排序、「我也在」本机标记（勾选 / 取消 / 清除）与读出。
 * 示例昵称、数据和内容全部虚构；「我也在」只存在读者自己的浏览器里，不上传、不统计。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const MOODS = { warm: '温暖', lively: '热闹', steady: '平稳', fresh: '新鲜' } as const;
export type Mood = keyof typeof MOODS;

export interface Stat {
  label: string;
  value: string;
  note: string;
}
export interface Highlight {
  /** 1–12 */
  month: number;
  title: string;
  text: string;
  /** 站内页面，PLACES 里的一个，如 /guidelines/ */
  path: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  year: number;
  mood: Mood;
  intro: string;
  stats: Stat[];
  highlights: Highlight[];
  /** 致谢对象（虚构）与致谢的话 */
  thanks: string;
  thanksLine: string;
}
export interface Summary extends BaseSummary {
  author: string;
  year: number;
  mood: Mood;
  highlights: number;
  stats: number;
}
/** 大事可以指向的站内页面（都是已上线的栏目） */
export const PLACES = { '/guidelines/': '社区守则', '/guide/': '使用指南', '/discover/': '发现', '/explore/': '新增栏目一览', '/members/': '成员', '/threads/': '话题串', '/groups/': '兴趣小组', '/qa/': '问答', '/penpals/': '笔友信', '/guestbook/': '留言板', '/meetups/': '线下聚会', '/welcome/': '新人引导', '/join/': '加入社区' } as const;
export const placeName = (path: string): string => (PLACES as Record<string, string>)[path] ?? path;
export const STAT_SCHEMA: Schema = {
  label: { k: 's', label: '数据名称', max: 12 },
  value: { k: 's', label: '数值', max: 12 },
  note: { k: 's', label: '一句说明', max: 40 },
};
export const HIGHLIGHT_SCHEMA: Schema = {
  month: { k: 'i', label: '月份', lo: 1, hi: 12 },
  title: { k: 's', label: '大事标题', max: 30 },
  text: { k: 's', label: '大事说明', max: 120 },
  path: { k: 'e', label: '站内页面', vals: Object.keys(PLACES) },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '编辑昵称（虚构）', max: 12 },
  year: { k: 'i', label: '年份', lo: 2000, hi: 2100 },
  mood: { k: 'e', label: '年度气质', vals: Object.keys(MOODS) },
  intro: { k: 's', label: '简介', max: 200 },
  stats: { k: 'l', label: '年度数据', min: 3, max: 6, of: STAT_SCHEMA },
  highlights: { k: 'l', label: '年度大事', min: 3, max: 8, of: HIGHLIGHT_SCHEMA },
  thanks: { k: 's', label: '致谢对象（虚构）', max: 12 },
  thanksLine: { k: 's', label: '致谢的话', max: 80 },
};

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  return validateWith<Item>(SCHEMA, input);
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, year: it.year, mood: it.mood, highlights: it.highlights.length, stats: it.stats.length };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「编辑 · 2026 年 · 温暖 · 5 件大事」 */
export const yearLine = (s: Pick<Summary, 'author' | 'year' | 'mood' | 'highlights'>): string => `${s.author} · ${s.year} 年 · ${MOODS[s.mood]} · ${s.highlights} 件大事`;
export const monthName = (m: number): string => `${m} 月`;
/** 按月份从早到晚（同月保持原顺序），不改原数组 */
export function byMonth<T extends { month: number }>(list: readonly T[]): T[] {
  return list.map((x, i) => ({ x, i })).sort((a, b) => a.x.month - b.x.month || a.i - b.i).map((o) => o.x);
}
/** 大事最多的月份（并列取最早）；没有大事给 0 */
export function busiestMonth(list: readonly { month: number }[]): number {
  const n = new Map<number, number>();
  for (const h of list) n.set(h.month, (n.get(h.month) ?? 0) + 1);
  let best = 0;
  let bn = 0;
  for (const [m, c] of [...n.entries()].sort((a, b) => a[0] - b[0])) if (c > bn) ((best = m), (bn = c));
  return best;
}
/** 页面上的年度气质（出现多的在前，一样多按首次出现） */
export function allMoods(list: readonly { mood: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.mood, (n.get(x.mood) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「我也在」：回顾地址 → 标记的大事序号（按页面上的月份顺序，升序、不重复） */
export type Done = Record<string, number[]>;
/** 解析 localStorage 里的标记；坏数据给空记录，序号去重排序，非整数和负数丢弃 */
export function parseDone(raw: string | null): Done {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Done = {};
    for (const [k, a] of Object.entries(v as Record<string, unknown>)) {
      if (!/^[a-z0-9-]{1,60}$/.test(k) || !Array.isArray(a)) continue;
      const ns = [...new Set(a.filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 8))].sort((x, y) => x - y);
      if (ns.length) out[k] = ns;
    }
    return out;
  } catch {
    return {};
  }
}
/** 标记或取消一件（序号要在 0..total-1 内；取消到没有时整条删掉）。不改原对象 */
export function toggleHighlight(d: Done, slug: string, i: number, total: number): Done {
  if (!Number.isInteger(i) || i < 0 || i >= total) return d;
  const cur = d[slug] ?? [];
  const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b);
  const { [slug]: _old, ...rest } = d;
  return next.length ? { ...rest, [slug]: next } : rest;
}
/** 清掉一份回顾的标记 */
export function clearDone(d: Done, slug: string): Done {
  const { [slug]: _gone, ...rest } = d;
  return rest;
}
/** 标记数：只数范围内的序号；百分比取整 */
export function progress(d: Done, slug: string, total: number): { done: number; total: number; pct: number } {
  const done = (d[slug] ?? []).filter((i) => i < total).length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}
/** 读出：「你在其中的 2 / 5 件」「这一年的每一件你都在，谢谢一路同行！」「还没标记：哪些你也在场？」 */
export function mineLine(p: { done: number; total: number }): string {
  if (p.total > 0 && p.done >= p.total) return '这一年的每一件你都在，谢谢一路同行！';
  if (p.done === 0) return '还没标记：哪些大事你也在场？';
  return `你在其中的 ${p.done} / ${p.total} 件`;
}
/** 列表上的小标签：「我在 2/5」；没标记给空 */
export const doneChip = (p: { done: number; total: number }): string => (p.done > 0 ? `我在 ${p.done}/${p.total}` : '');
