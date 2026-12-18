/**
 * L105 / v1.105.0 养宠小记（web = worker 同一份，纯函数）：一份养宠小记——名字、住处、类别、性格（安静 / 温和 / 活泼）、喂养方式（干粮 / 鲜食 / 混合）、
 * 作者与简介、适合谁看、1–12 篇小记（日期、事件、照料、感受），日期不能倒退；照料的条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例名字、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { cat: '猫', dog: '狗', small: '小宠', fish: '水族', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 性格：这次练得多活泼 */
export const TEMPERS = { calm: '安静', gentle: '温和', lively: '活泼' } as const;
export type Temper = keyof typeof TEMPERS;
export const FEEDS = { dry: '干粮', fresh: '鲜食', mixed: '混合' } as const;
export type Feed = keyof typeof FEEDS;

export interface Entry {
  /** YYYY-MM-DD，小记的日期 */
  date: string;
  happening: string;
  care: string;
  felt: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  pet: string;
  nest: string;
  category: Category;
  temper: Temper;
  feed: Feed;
  intro: string;
  fit: string;
  diary: Entry[];
}
export interface Summary extends BaseSummary {
  author: string;
  pet: string;
  nest: string;
  category: Category;
  temper: Temper;
  diary: number;
  cares: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const DIARY_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  happening: { k: 's', label: '事件', max: 40 },
  care: { k: 's', label: '量', max: 40 },
  felt: { k: 's', label: '感受', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  pet: { k: 's', label: '名字（虚构）', max: 40 },
  nest: { k: 's', label: '住处（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  temper: { k: 'e', label: '性格', vals: Object.keys(TEMPERS) },
  feed: { k: 'e', label: '喂养方式', vals: Object.keys(FEEDS) },
  intro: { k: 's', label: '为什么记这只宠物', max: 200 },
  fit: { k: 's', label: '适合谁看（泛称）', max: 120 },
  diary: { k: 'l', label: '小记', min: 1, max: 12, of: DIARY_SCHEMA },
};

/** 小记的日期不能倒退（同一天可以） */
export function diaryOrderIssues(diary: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < diary.length; i++) if (diary[i]!.date < diary[i - 1]!.date) out.push({ path: `diary.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = diaryOrderIssues(r.item.diary);
  return order.length ? { issues: order } : r;
}
/** 写下的照料（按第一次出现的顺序，不重复） */
export function cares(diary: readonly { care: string }[]): string[] {
  return [...new Set(diary.map((h) => h.care))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(diary: readonly { date: string }[]): number {
  if (diary.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(diary[diary.length - 1]!.date) - t(diary[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, pet: it.pet, nest: it.nest, category: it.category, temper: it.temper, diary: it.diary.length, cares: cares(it.diary).length, last: it.diary[it.diary.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「名字 · 住处 · 温和 · 3 篇小记」 */
export const petsLine = (s: Pick<Summary, 'pet' | 'nest' | 'temper' | 'diary'>): string => `${s.pet} · ${s.nest} · ${TEMPERS[s.temper]} · ${s.diary} 篇小记`;
/** 「累计 3 条照料，跨度 41 天，最近一次 2026-11-30」 */
export function diaryLine(diary: readonly Entry[]): string {
  const c = cares(diary);
  const last = diary[diary.length - 1]?.date ?? '';
  const d = spanDays(diary);
  return `累计 ${c.length} 条照料${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：养宠小记的地址列表（按加入顺序，不重复，最多 50 条） */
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
