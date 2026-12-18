/**
 * L109 / v1.109.0 线下约局（web = worker 同一份，纯函数）：一场约局——玩什么、区域、类别、频率（单次 / 每周 / 每月）、席位（有空位 / 快满了 / 已满）、
 * 作者与简介、适合谁来、1–12 场（日期、玩什么、带什么、感受），日期不能倒退；物品的样数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例玩什么、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { board: '桌游', sport: '运动', food: '吃喝', walk: '散步', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 频率：这次活动的整体频率 */
export const RHYTHMS = { once: '单次', weekly: '每周', monthly: '每月' } as const;
export type Rhythm = keyof typeof RHYTHMS;
export const SEATS = { open: '有空位', few: '快满了', full: '已满' } as const;
export type Seat = keyof typeof SEATS;

export interface Meet {
  /** YYYY-MM-DD，场次的日期 */
  date: string;
  play: string;
  bring: string;
  felt: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  activity: string;
  area: string;
  category: Category;
  rhythm: Rhythm;
  seats: Seat;
  intro: string;
  fit: string;
  meets: Meet[];
}
export interface Summary extends BaseSummary {
  author: string;
  activity: string;
  area: string;
  category: Category;
  rhythm: Rhythm;
  meets: number;
  brings: number;
  /** 最近一次回顾的日期 */
  last: string;
}
export const MEET_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  play: { k: 's', label: '玩什么', max: 40 },
  bring: { k: 's', label: '物品', max: 40 },
  felt: { k: 's', label: '感受', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '组局人昵称（虚构）', max: 12 },
  activity: { k: 's', label: '玩什么（虚构）', max: 40 },
  area: { k: 's', label: '区域（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  rhythm: { k: 'e', label: '频率', vals: Object.keys(RHYTHMS) },
  seats: { k: 'e', label: '席位', vals: Object.keys(SEATS) },
  intro: { k: 's', label: '为什么组这个局', max: 200 },
  fit: { k: 's', label: '适合谁来（泛称）', max: 120 },
  meets: { k: 'l', label: '场次', min: 1, max: 12, of: MEET_SCHEMA },
};

/** 场次的日期不能倒退（同一天可以） */
export function meetOrderIssues(meets: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < meets.length; i++) if (meets[i]!.date < meets[i - 1]!.date) out.push({ path: `meets.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = meetOrderIssues(r.item.meets);
  return order.length ? { issues: order } : r;
}
/** 写下的物品（按第一次出现的顺序，不重复） */
export function brings(meets: readonly { bring: string }[]): string[] {
  return [...new Set(meets.map((h) => h.bring))];
}
/** 从第一条回顾到最近一条隔了多少天（只有一条给 0） */
export function spanDays(meets: readonly { date: string }[]): number {
  if (meets.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(meets[meets.length - 1]!.date) - t(meets[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, activity: it.activity, area: it.area, category: it.category, rhythm: it.rhythm, meets: it.meets.length, brings: brings(it.meets).length, last: it.meets[it.meets.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「玩什么 · 区域 · 每周 · 3 场」 */
export const pickupLine = (s: Pick<Summary, 'activity' | 'area' | 'rhythm' | 'meets'>): string => `${s.activity} · ${s.area} · ${RHYTHMS[s.rhythm]} · ${s.meets} 场`;
/** 「累计 3 样要带的，跨度 41 天，最近一次 2026-11-30」 */
export function meetLine(meets: readonly Meet[]): string {
  const c = brings(meets);
  const last = meets[meets.length - 1]?.date ?? '';
  const d = spanDays(meets);
  return `累计 ${c.length} 样要带的${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：线下约局的地址列表（按加入顺序，不重复，最多 50 条） */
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
