/**
 * L78 / v1.78.0 推荐清单（web = worker 同一份，纯函数）：成员整理的书影音 / 工具 / 好物清单的字段表（类别、整理人、条目与顺序）、
 * 本机收藏的清单、本机自己调整的条目顺序（上移 / 下移、还原）的读出与变换。
 * 示例全部虚构：演示站只收录虚构内容（fictional 必须为 true）。没有网络请求，没有计时器。
 */
import { baseSummary, SLUG_RE, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATS = { book: '书', video: '影视', music: '音乐', tool: '工具', goods: '好物' } as const;
export type Cat = keyof typeof CATS;
export interface Entry {
  id: string;
  name: string;
  note: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  cat: Cat;
  curator: string;
  entries: Entry[];
}
export interface Summary extends BaseSummary {
  cat: Cat;
  curator: string;
  count: number;
  first: string;
}
export const SCHEMA: Schema = {
  cat: { k: 'e', label: '清单类别', vals: Object.keys(CATS) },
  curator: { k: 's', label: '整理人', max: 20 },
  entries: {
    k: 'l',
    label: '清单条目',
    min: 3,
    max: 12,
    of: {
      id: { k: 's', label: '编号', max: 10 },
      name: { k: 's', label: '条目名称', max: 40 },
      note: { k: 's', label: '推荐理由', max: 100 },
    },
  },
};
export const FAV_KEY = 'ck:lists:fav';
export const ORDER_KEY = (slug: string) => `ck:lists:order:${slug}`;

/** 读出本机收藏的清单地址：只留合法地址，去重，最多 100 个，保持收藏的先后（清单页不知道别的清单，所以不对照列表） */
export function readFav(raw: unknown): string[] {
  return [...new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && SLUG_RE.test(x)) : [])].slice(0, 100);
}
/** 列表页用：只留列表里存在的地址 */
export const parseFav = (raw: unknown, valid: readonly string[]): string[] => readFav(raw).filter((x) => valid.includes(x));
/** 收藏 / 取消收藏（再点一次取消） */
export const toggleFav = (fav: readonly string[], slug: string): string[] => (fav.includes(slug) ? fav.filter((x) => x !== slug) : [...fav, slug]);
/** 读出本机调整过的条目顺序：丢掉未知和重复的编号；清单后来多出来的条目按原顺序补在最后 */
export function parseOrder(raw: unknown, ids: readonly string[]): string[] {
  const saved = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && ids.includes(x)) : [];
  const seen = new Set(saved);
  return [...seen, ...ids.filter((i) => !seen.has(i))];
}
/** 把一个条目往前（delta = -1）或往后（+1）挪一格；已经在头 / 尾、或编号不存在，就原样返回 */
export function moveEntry(order: readonly string[], id: string, delta: -1 | 1): string[] {
  const i = order.indexOf(id);
  const j = i + delta;
  const out = [...order];
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
/** 顺序是否和清单原顺序一样（一样就不用存） */
export const isOriginal = (order: readonly string[], ids: readonly string[]): boolean => order.length === ids.length && order.every((x, i) => x === ids[i]);
/** 按顺序取条目：顺序里没有的条目补在最后 */
export function arrange<T extends { id: string }>(entries: readonly T[], order: readonly string[]): T[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  return parseOrder(order, entries.map((e) => e.id)).map((i) => byId.get(i)!);
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    const ids = new Set<string>();
    const names = new Set<string>();
    it.entries.forEach((e, i) => {
      if (ids.has(e.id)) bad(`entries.${i}.id`, '条目编号不能重复');
      ids.add(e.id);
      if (names.has(e.name)) bad(`entries.${i}.name`, '同一份清单里条目名称不能重复');
      names.add(e.name);
    });
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), cat: it.cat, curator: it.curator, count: it.entries.length, first: it.entries[0]?.name ?? '' };
}
