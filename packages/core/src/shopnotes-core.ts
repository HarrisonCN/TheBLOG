/**
 * L97 / v1.97.0 探店笔记（web = worker 同一份，纯函数）：一家店的探店档案——店名、街区、类别、人均档位（三档）、氛围（安静 / 热闹 / 适合外带）、
 * 探店人与简介、避雷提醒、1–12 次到店记录（日期、点了什么、同行、一句话），日期不能倒退；点过的菜统计、跨度天数、
 * 本机「想去清单」（解析、加入 / 取消、清空、读出）。示例店名、探店人昵称和评价全部虚构，不指任何真实店铺；「想去清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { cafe: '咖啡茶饮', meal: '正餐小馆', snack: '小吃甜点', bakery: '烘焙', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 人均档位，按一个人大概花多少算 */
export const PRICES = { low: '人均 30 以下', mid: '人均 30–80', high: '人均 80 以上' } as const;
export type Price = keyof typeof PRICES;
export const VIBES = { quiet: '安静', lively: '热闹', takeaway: '适合外带' } as const;
export type Vibe = keyof typeof VIBES;

export interface Visit {
  /** YYYY-MM-DD，到店的日期 */
  date: string;
  dish: string;
  who: string;
  note: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  venue: string;
  area: string;
  category: Category;
  price: Price;
  vibe: Vibe;
  intro: string;
  tips: string;
  visits: Visit[];
}
export interface Summary extends BaseSummary {
  author: string;
  venue: string;
  area: string;
  category: Category;
  price: Price;
  visits: number;
  dishes: number;
  /** 最近一次到店的日期 */
  last: string;
}
export const VISIT_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  dish: { k: 's', label: '点了什么', max: 12 },
  who: { k: 's', label: '同行（虚构）', max: 12 },
  note: { k: 's', label: '一句话评价', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '探店人昵称（虚构）', max: 12 },
  venue: { k: 's', label: '店名（虚构）', max: 40 },
  area: { k: 's', label: '街区（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  price: { k: 'e', label: '人均档位', vals: Object.keys(PRICES) },
  vibe: { k: 'e', label: '氛围', vals: Object.keys(VIBES) },
  intro: { k: 's', label: '为什么推荐', max: 200 },
  tips: { k: 's', label: '避雷与小提醒', max: 120 },
  visits: { k: 'l', label: '到店记录', min: 1, max: 12, of: VISIT_SCHEMA },
};

/** 到店记录的日期不能倒退（同一天可以） */
export function visitOrderIssues(visits: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < visits.length; i++) if (visits[i]!.date < visits[i - 1]!.date) out.push({ path: `visits.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = visitOrderIssues(r.item.visits);
  return order.length ? { issues: order } : r;
}
/** 点过的东西（按第一次出现的顺序，不重复） */
export function dishes(visits: readonly { dish: string }[]): string[] {
  return [...new Set(visits.map((h) => h.dish))];
}
/** 从第一次到最近一次隔了多少天（只有一次给 0） */
export function spanDays(visits: readonly { date: string }[]): number {
  if (visits.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(visits[visits.length - 1]!.date) - t(visits[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, venue: it.venue, area: it.area, category: it.category, price: it.price, visits: it.visits.length, dishes: dishes(it.visits).length, last: it.visits[it.visits.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「店名 · 街区 · 人均 30–80 · 去了 3 次」 */
export const shopLine = (s: Pick<Summary, 'venue' | 'area' | 'price' | 'visits'>): string => `${s.venue} · ${s.area} · ${PRICES[s.price]} · 去了 ${s.visits} 次`;
/** 「点过 3 样，跨度 41 天，最近一次 2026-11-30」 */
export function visitLine(visits: readonly Visit[]): string {
  const c = dishes(visits);
  const last = visits[visits.length - 1]?.date ?? '';
  const d = spanDays(visits);
  return `点过 ${c.length} 样${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「想去清单」：店的地址列表（按加入顺序，不重复，最多 50 家） */
export type Wishes = string[];
export const WISH_MAX = 50;
export function parseWishes(raw: string | null): Wishes {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s)))].slice(0, WISH_MAX);
  } catch {
    return [];
  }
}
/** 加入或取消（满 50 本时不再加入，取消照常）。不改原数组 */
export function toggleWish(w: Wishes, slug: string): Wishes {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= WISH_MAX ? w : [...w, slug];
}
/** 读出：「还没加入：想去就点一下」「你想去 3 家，这一家排第 2」 */
export function wishLine(w: Wishes, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没加入：想去就点「我想去」。';
  if (i < 0) return `你想去 ${w.length} 家，这一家还没加入。`;
  return `你想去 ${w.length} 家，这一家排在你的第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const wishChip = (w: Wishes, slug: string): string => (w.includes(slug) ? '我想去' : '');
