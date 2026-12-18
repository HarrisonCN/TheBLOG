/**
 * L107 / v1.107.0 志愿与公益（web = worker 同一份，纯函数）：一次志愿活动——事由、地点、类别、节奏（轻松 / 平稳 / 忙碌）、物资（提供 / 自备 / 混合）、
 * 作者与简介、适合谁参加、1–12 个班次（日期、做了什么、技能、感受），日期不能倒退；技能的条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例事由、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { community: '社区', elder: '长者', green: '环保', animal: '动物', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 节奏：这次活动的整体节奏 */
export const PACES = { light: '轻松', steady: '平稳', busy: '忙碌' } as const;
export type Pace = keyof typeof PACES;
export const BRINGS = { supplied: '提供', self: '自备', mixed: '混合' } as const;
export type Bring = keyof typeof BRINGS;

export interface Shift {
  /** YYYY-MM-DD，班次的日期 */
  date: string;
  task: string;
  skill: string;
  felt: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  cause: string;
  place: string;
  category: Category;
  pace: Pace;
  bring: Bring;
  intro: string;
  fit: string;
  shifts: Shift[];
}
export interface Summary extends BaseSummary {
  author: string;
  cause: string;
  place: string;
  category: Category;
  pace: Pace;
  shifts: number;
  skills: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const SHIFT_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  task: { k: 's', label: '任务', max: 40 },
  skill: { k: 's', label: '技能', max: 40 },
  felt: { k: 's', label: '感受', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  cause: { k: 's', label: '事由（虚构）', max: 40 },
  place: { k: 's', label: '地点（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  pace: { k: 'e', label: '节奏', vals: Object.keys(PACES) },
  bring: { k: 'e', label: '物资', vals: Object.keys(BRINGS) },
  intro: { k: 's', label: '为什么做这件事', max: 200 },
  fit: { k: 's', label: '适合谁参加（泛称）', max: 120 },
  shifts: { k: 'l', label: '班次', min: 1, max: 12, of: SHIFT_SCHEMA },
};

/** 班次的日期不能倒退（同一天可以） */
export function shiftOrderIssues(shifts: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < shifts.length; i++) if (shifts[i]!.date < shifts[i - 1]!.date) out.push({ path: `shifts.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = shiftOrderIssues(r.item.shifts);
  return order.length ? { issues: order } : r;
}
/** 写下的技能（按第一次出现的顺序，不重复） */
export function skills(shifts: readonly { skill: string }[]): string[] {
  return [...new Set(shifts.map((h) => h.skill))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(shifts: readonly { date: string }[]): number {
  if (shifts.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(shifts[shifts.length - 1]!.date) - t(shifts[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, cause: it.cause, place: it.place, category: it.category, pace: it.pace, shifts: it.shifts.length, skills: skills(it.shifts).length, last: it.shifts[it.shifts.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「事由 · 地点 · 平稳 · 3 个班次」 */
export const volunteerLine = (s: Pick<Summary, 'cause' | 'place' | 'pace' | 'shifts'>): string => `${s.cause} · ${s.place} · ${PACES[s.pace]} · ${s.shifts} 个班次`;
/** 「累计 3 条技能，跨度 41 天，最近一次 2026-11-30」 */
export function shiftLine(shifts: readonly Shift[]): string {
  const c = skills(shifts);
  const last = shifts[shifts.length - 1]?.date ?? '';
  const d = spanDays(shifts);
  return `累计 ${c.length} 条技能${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：志愿与公益的地址列表（按加入顺序，不重复，最多 50 条） */
export type Saves = string[];
export const SAVE_MAX = 50;
export function parseSaves(raw: string | null): Saves {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s)))].slice(0, SAVE_MAX);
  } catch {
    return [];
  }
}
/** 加入或取消（满 50 条时不再加入，取消照常）。不改原数组 */
export function toggleSave(w: Saves, slug: string): Saves {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= SAVE_MAX ? w : [...w, slug];
}
/** 读出：「还没收藏：喜欢就点一下」「你的清单有 3 条，这一条排第 2」 */
export function saveLine(w: Saves, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没收藏：喜欢就点「收藏」。';
  if (i < 0) return `你的清单有 ${w.length} 条，这一条还没收藏。`;
  return `你的清单有 ${w.length} 条，这一条排在第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const saveChip = (w: Saves, slug: string): string => (w.includes(slug) ? '已收藏' : '');
