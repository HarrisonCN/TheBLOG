/**
 * L103 / v1.103.0 小账（web = worker 同一份，纯函数）：一份小账——目的地、住处、类别、花费档（省钱 / 适中 / 讲究）、出行方式（火车 / 自驾 / 步行）、
 * 作者与简介、适合谁去、1–12 天行程记录（日期、去了哪、花费、避坑提示），日期不能倒退；花费条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例目的地、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { city: '城市', nature: '自然', food: '美食', culture: '人文', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 花费档：这趟大致花多少 */
export const BUDGETS = { thrifty: '省钱', normal: '适中', splurge: '讲究' } as const;
export type Budget = keyof typeof BUDGETS;
export const RIDES = { train: '火车', car: '自驾', walk: '步行' } as const;
export type Ride = keyof typeof RIDES;

export interface Day {
  /** YYYY-MM-DD，行程的日期 */
  date: string;
  spot: string;
  spend: string;
  warn: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  dest: string;
  stay: string;
  category: Category;
  budget: Budget;
  ride: Ride;
  intro: string;
  fit: string;
  legs: Day[];
}
export interface Summary extends BaseSummary {
  author: string;
  dest: string;
  stay: string;
  category: Category;
  budget: Budget;
  legs: number;
  spends: number;
  /** 最近一天记录的日期 */
  last: string;
}
export const DAY_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  spot: { k: 's', label: '去了哪', max: 40 },
  spend: { k: 's', label: '花费', max: 40 },
  warn: { k: 's', label: '避坑提示', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  dest: { k: 's', label: '目的地（虚构）', max: 40 },
  stay: { k: 's', label: '住处（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  budget: { k: 'e', label: '花费档', vals: Object.keys(BUDGETS) },
  ride: { k: 'e', label: '出行方式', vals: Object.keys(RIDES) },
  intro: { k: 's', label: '为什么记这次旅行', max: 200 },
  fit: { k: 's', label: '适合谁去（泛称）', max: 120 },
  legs: { k: 'l', label: '行程', min: 1, max: 12, of: DAY_SCHEMA },
};

/** 行程的日期不能倒退（同一天可以） */
export function dayOrderIssues(legs: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < legs.length; i++) if (legs[i]!.date < legs[i - 1]!.date) out.push({ path: `legs.${i}.date`, message: '日期不能早于上一天' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = dayOrderIssues(r.item.legs);
  return order.length ? { issues: order } : r;
}
/** 写下的花费（按第一次出现的顺序，不重复） */
export function spends(legs: readonly { spend: string }[]): string[] {
  return [...new Set(legs.map((h) => h.spend))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(legs: readonly { date: string }[]): number {
  if (legs.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(legs[legs.length - 1]!.date) - t(legs[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, dest: it.dest, stay: it.stay, category: it.category, budget: it.budget, legs: it.legs.length, spends: spends(it.legs).length, last: it.legs[it.legs.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「目的地 · 住处 · 适中 · 3 天行程」 */
export const tripsLine = (s: Pick<Summary, 'dest' | 'stay' | 'budget' | 'legs'>): string => `${s.dest} · ${s.stay} · ${BUDGETS[s.budget]} · ${s.legs} 天行程`;
/** 「累计 3 条花费，跨度 41 天，最近一天 2026-11-30」 */
export function dayLine(legs: readonly Day[]): string {
  const c = spends(legs);
  const last = legs[legs.length - 1]?.date ?? '';
  const d = spanDays(legs);
  return `累计 ${c.length} 条花费${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一天 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：小账的地址列表（按加入顺序，不重复，最多 50 条） */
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
