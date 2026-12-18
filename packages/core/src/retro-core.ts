/**
 * L98 / v1.98.0 每周复盘（web = worker 同一份，纯函数）：一本复盘册——主题、范围、类别、投入强度（轻松 / 稳定 / 冲刺）、整体心情（平静 / 有点难 / 有成就感）、
 * 作者与简介、给自己的提醒、1–12 周复盘记录（日期、这周做了什么、收获、下周打算），日期不能倒退；收获条数统计、跨度天数、
 * 本机「复盘收藏」（解析、加入 / 取消、清空、读出）。示例主题、作者昵称和内容全部虚构；「复盘收藏」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { study: '学习', work: '工作', life: '生活', side: '副业与兴趣', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 投入强度：这段时间每周花多少精力 */
export const PACES = { light: '轻松', steady: '稳定', intense: '冲刺' } as const;
export type Pace = keyof typeof PACES;
export const MOODS = { calm: '平静', tough: '有点难', proud: '有成就感' } as const;
export type Mood = keyof typeof MOODS;

export interface Week {
  /** YYYY-MM-DD，复盘的日期 */
  date: string;
  done: string;
  learned: string;
  next: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  goal: string;
  scope: string;
  category: Category;
  pace: Pace;
  mood: Mood;
  intro: string;
  reminder: string;
  weeks: Week[];
}
export interface Summary extends BaseSummary {
  author: string;
  goal: string;
  scope: string;
  category: Category;
  pace: Pace;
  weeks: number;
  learnings: number;
  /** 最近一次复盘的日期 */
  last: string;
}
export const WEEK_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  done: { k: 's', label: '这周做了什么', max: 40 },
  learned: { k: 's', label: '收获', max: 40 },
  next: { k: 's', label: '下周打算', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  goal: { k: 's', label: '复盘主题（虚构）', max: 40 },
  scope: { k: 's', label: '范围（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  pace: { k: 'e', label: '投入强度', vals: Object.keys(PACES) },
  mood: { k: 'e', label: '整体心情', vals: Object.keys(MOODS) },
  intro: { k: 's', label: '为什么写这本复盘', max: 200 },
  reminder: { k: 's', label: '给自己的提醒', max: 120 },
  weeks: { k: 'l', label: '复盘记录', min: 1, max: 12, of: WEEK_SCHEMA },
};

/** 复盘记录的日期不能倒退（同一天可以） */
export function weekOrderIssues(weeks: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < weeks.length; i++) if (weeks[i]!.date < weeks[i - 1]!.date) out.push({ path: `weeks.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = weekOrderIssues(r.item.weeks);
  return order.length ? { issues: order } : r;
}
/** 写下的收获（按第一次出现的顺序，不重复） */
export function learnings(weeks: readonly { learned: string }[]): string[] {
  return [...new Set(weeks.map((h) => h.learned))];
}
/** 从第一次复盘到最近一次隔了多少天（只有一次给 0） */
export function spanDays(weeks: readonly { date: string }[]): number {
  if (weeks.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(weeks[weeks.length - 1]!.date) - t(weeks[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, goal: it.goal, scope: it.scope, category: it.category, pace: it.pace, weeks: it.weeks.length, learnings: learnings(it.weeks).length, last: it.weeks[it.weeks.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「主题 · 范围 · 稳定 · 复盘 3 周」 */
export const retroLine = (s: Pick<Summary, 'goal' | 'scope' | 'pace' | 'weeks'>): string => `${s.goal} · ${s.scope} · ${PACES[s.pace]} · 复盘 ${s.weeks} 周`;
/** 「累计 3 条收获，跨度 41 天，最近一次 2026-11-30」 */
export function weekLine(weeks: readonly Week[]): string {
  const c = learnings(weeks);
  const last = weeks[weeks.length - 1]?.date ?? '';
  const d = spanDays(weeks);
  return `累计 ${c.length} 条收获${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「复盘收藏」：复盘册的地址列表（按加入顺序，不重复，最多 50 本） */
export type Follows = string[];
export const FOLLOW_MAX = 50;
export function parseFollows(raw: string | null): Follows {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s)))].slice(0, FOLLOW_MAX);
  } catch {
    return [];
  }
}
/** 加入或取消（满 50 本时不再加入，取消照常）。不改原数组 */
export function toggleFollow(w: Follows, slug: string): Follows {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= FOLLOW_MAX ? w : [...w, slug];
}
/** 读出：「还没收藏：想参考就点一下」「你收藏了 3 本，这一本排第 2」 */
export function followLine(w: Follows, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没收藏：想参考就点「收藏」。';
  if (i < 0) return `你收藏了 ${w.length} 本，这一本还没收藏。`;
  return `你收藏了 ${w.length} 本，这一本排在你的第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const followChip = (w: Follows, slug: string): string => (w.includes(slug) ? '已收藏' : '');
