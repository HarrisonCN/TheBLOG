/**
 * L104 / v1.104.0 运动记录（web = worker 同一份，纯函数）：一份运动记录——目标、地点、类别、强度（轻松 / 适中 / 吃力）、时段（清晨 / 午间 / 晚间）、
 * 作者与简介、适合谁练、1–12 组训练记录（日期、动作、量、感受），日期不能倒退；量的条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例目标、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { run: '跑步', strength: '力量', flex: '拉伸', ball: '球类', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 强度：这次练得多吃力 */
export const INTENSITIES = { easy: '轻松', steady: '适中', hard: '吃力' } as const;
export type Intensity = keyof typeof INTENSITIES;
export const SLOTS = { dawn: '清晨', noon: '午间', night: '晚间' } as const;
export type Slot = keyof typeof SLOTS;

export interface Round {
  /** YYYY-MM-DD，训练的日期 */
  date: string;
  move: string;
  reps: string;
  felt: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  aim: string;
  place: string;
  category: Category;
  intensity: Intensity;
  slot: Slot;
  intro: string;
  fit: string;
  sets: Round[];
}
export interface Summary extends BaseSummary {
  author: string;
  aim: string;
  place: string;
  category: Category;
  intensity: Intensity;
  sets: number;
  amounts: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const ROUND_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  move: { k: 's', label: '动作', max: 40 },
  reps: { k: 's', label: '量', max: 40 },
  felt: { k: 's', label: '感受', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  aim: { k: 's', label: '目标（虚构）', max: 40 },
  place: { k: 's', label: '地点（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  intensity: { k: 'e', label: '强度', vals: Object.keys(INTENSITIES) },
  slot: { k: 'e', label: '时段', vals: Object.keys(SLOTS) },
  intro: { k: 's', label: '为什么练这一套', max: 200 },
  fit: { k: 's', label: '适合谁练（泛称）', max: 120 },
  sets: { k: 'l', label: '训练', min: 1, max: 12, of: ROUND_SCHEMA },
};

/** 训练的日期不能倒退（同一天可以） */
export function roundOrderIssues(sets: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < sets.length; i++) if (sets[i]!.date < sets[i - 1]!.date) out.push({ path: `sets.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = roundOrderIssues(r.item.sets);
  return order.length ? { issues: order } : r;
}
/** 写下的量（按第一次出现的顺序，不重复） */
export function amounts(sets: readonly { reps: string }[]): string[] {
  return [...new Set(sets.map((h) => h.reps))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanRounds(sets: readonly { date: string }[]): number {
  if (sets.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(sets[sets.length - 1]!.date) - t(sets[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, aim: it.aim, place: it.place, category: it.category, intensity: it.intensity, sets: it.sets.length, amounts: amounts(it.sets).length, last: it.sets[it.sets.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「目标 · 地点 · 适中 · 3 组训练」 */
export const fitnessLine = (s: Pick<Summary, 'aim' | 'place' | 'intensity' | 'sets'>): string => `${s.aim} · ${s.place} · ${INTENSITIES[s.intensity]} · ${s.sets} 组训练`;
/** 「累计 3 条量，跨度 41 天，最近一次 2026-11-30」 */
export function roundLine(sets: readonly Round[]): string {
  const c = amounts(sets);
  const last = sets[sets.length - 1]?.date ?? '';
  const d = spanRounds(sets);
  return `累计 ${c.length} 条量${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：运动记录的地址列表（按加入顺序，不重复，最多 50 条） */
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
