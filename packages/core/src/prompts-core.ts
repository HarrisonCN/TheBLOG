/**
 * L77 / v1.77.0 每日一问（web = worker 同一份，纯函数）：每天一个话题的字段表（地址 = 日期、主题、提示、示例回答）、
 * 北京时间（Asia/Shanghai）的日界、今日一问的挑选、往期按月归档、本机草稿与「答过的日子」的读出、连续回答天数。
 * 示例全部虚构：演示站只收录虚构内容（fictional 必须为 true）。没有网络请求，没有计时器。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const THEMES = { life: '生活', study: '学习', memory: '回忆', future: '未来', kind: '小善意' } as const;
export type Theme = keyof typeof THEMES;
export interface Answer {
  id: string;
  author: string;
  day: string;
  text: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  theme: Theme;
  hint: string;
  answers: Answer[];
}
export interface Summary extends BaseSummary {
  theme: Theme;
  hint: string;
  answers: number;
  latest: string;
}
export const SCHEMA: Schema = {
  theme: { k: 'e', label: '主题', vals: Object.keys(THEMES) },
  hint: { k: 's', label: '提示', max: 80 },
  answers: {
    k: 'l',
    label: '示例回答',
    min: 1,
    max: 10,
    of: {
      id: { k: 's', label: '编号', max: 10 },
      author: { k: 's', label: '回答者', max: 20 },
      day: { k: 'd', label: '回答日期' },
      text: { k: 's', label: '回答内容', max: 200 },
    },
  },
};
export const DONE_KEY = 'ck:prompts:done';
export const DRAFT_KEY = (slug: string) => `ck:prompts:draft:${slug}`;
export const MAX_DRAFT = 200;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** 北京时间（UTC+8，没有夏令时）的日期 YYYY-MM-DD：每天 0 点换题 */
export const shanghaiDay = (ms: number): string => new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);
/** 日期加减天数（按日历日，不看时区） */
export const addDays = (day: string, n: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export type Phase = 'today' | 'past' | 'future';
/** 某一天的题目相对「今天」是：今天的 / 往期 / 还没到 */
export const phase = (day: string, today: string): Phase => (day === today ? 'today' : day < today ? 'past' : 'future');
/** 今日一问：日期不晚于今天的最近一天；没有就是空串 */
export function pickToday(days: readonly string[], today: string): string {
  return days.filter((d) => d <= today).reduce((a, d) => (d > a ? d : a), '');
}
/** 读出本机答过的日子：只留合法日期，去重，从早到晚 */
export function parseDone(raw: unknown): string[] {
  const ok = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && DAY_RE.test(x) && !Number.isNaN(Date.parse(`${x}T00:00:00Z`))) : [];
  return [...new Set(ok)].sort();
}
/** 连续回答天数：从今天往前数；今天还没答，就从昨天数起（今天答完才算断） */
export function streak(done: readonly string[], today: string): number {
  const s = new Set(done);
  let d = s.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (s.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
/** 本机草稿：不是字符串就当空；最多 MAX_DRAFT 个字 */
export const parseDraft = (raw: unknown): string => (typeof raw === 'string' ? [...raw].slice(0, MAX_DRAFT).join('') : '');
/** 往期归档：按月分组，月份新的在前，月内新的在前 */
export function byMonth<T extends { date: string }>(list: readonly T[]): { month: string; items: T[] }[] {
  const g = new Map<string, T[]>();
  for (const it of [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))) {
    const m = it.date.slice(0, 7);
    g.set(m, [...(g.get(m) ?? []), it]);
  }
  return [...g].map(([month, items]) => ({ month, items }));
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (it.slug !== it.date) bad('slug', '每日一问的地址必须等于日期，例如 2026-12-07');
    const ids = new Set<string>();
    it.answers.forEach((a, i) => {
      if (ids.has(a.id)) bad(`answers.${i}.id`, '回答编号不能重复');
      ids.add(a.id);
      if (a.day < it.date) bad(`answers.${i}.day`, '回答日期不能早于题目的日期');
    });
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), theme: it.theme, hint: it.hint, answers: it.answers.length, latest: it.answers.reduce((a, x) => (x.day > a ? x.day : a), '') };
}
