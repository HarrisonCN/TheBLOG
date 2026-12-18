/**
 * L99 / v1.99.0 经验帖（web = worker 同一份，纯函数）：一篇经验帖——主题、场景、类别、难度（容易 / 适中 / 较难）、效果（很管用 / 还行 / 因人而异）、
 * 作者与简介、最大的坑、1–12 条做法记录（日期、怎么做、结果、小贴士），日期不能倒退；结果条数统计、跨度天数、
 * 本机「有用清单」（解析、加入 / 取消、清空、读出）。示例主题、作者昵称和内容全部虚构；「有用清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { home: '家居', study: '学习', work: '职场', tech: '数码', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 难度：照着做需要多少功夫 */
export const EFFORTS = { easy: '容易', medium: '适中', hard: '较难' } as const;
export type Effort = keyof typeof EFFORTS;
export const VERDICTS = { great: '很管用', mixed: '因人而异', okay: '还行' } as const;
export type Verdict = keyof typeof VERDICTS;

export interface Step {
  /** YYYY-MM-DD，做法记录的日期 */
  date: string;
  doing: string;
  outcome: string;
  hint: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  theme: string;
  scene: string;
  category: Category;
  effort: Effort;
  verdict: Verdict;
  intro: string;
  pitfall: string;
  steps: Step[];
}
export interface Summary extends BaseSummary {
  author: string;
  theme: string;
  scene: string;
  category: Category;
  effort: Effort;
  steps: number;
  outcomes: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const STEP_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  doing: { k: 's', label: '怎么做的', max: 40 },
  outcome: { k: 's', label: '结果', max: 40 },
  hint: { k: 's', label: '小贴士', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  theme: { k: 's', label: '经验主题（虚构）', max: 40 },
  scene: { k: 's', label: '场景（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  effort: { k: 'e', label: '难度', vals: Object.keys(EFFORTS) },
  verdict: { k: 'e', label: '效果', vals: Object.keys(VERDICTS) },
  intro: { k: 's', label: '为什么写这篇经验', max: 200 },
  pitfall: { k: 's', label: '最大的坑', max: 120 },
  steps: { k: 'l', label: '做法记录', min: 1, max: 12, of: STEP_SCHEMA },
};

/** 做法记录的日期不能倒退（同一天可以） */
export function stepOrderIssues(steps: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < steps.length; i++) if (steps[i]!.date < steps[i - 1]!.date) out.push({ path: `steps.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = stepOrderIssues(r.item.steps);
  return order.length ? { issues: order } : r;
}
/** 写下的结果（按第一次出现的顺序，不重复） */
export function outcomes(steps: readonly { outcome: string }[]): string[] {
  return [...new Set(steps.map((h) => h.outcome))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(steps: readonly { date: string }[]): number {
  if (steps.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(steps[steps.length - 1]!.date) - t(steps[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, theme: it.theme, scene: it.scene, category: it.category, effort: it.effort, steps: it.steps.length, outcomes: outcomes(it.steps).length, last: it.steps[it.steps.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「主题 · 场景 · 适中 · 3 步做法」 */
export const howtoLine = (s: Pick<Summary, 'theme' | 'scene' | 'effort' | 'steps'>): string => `${s.theme} · ${s.scene} · ${EFFORTS[s.effort]} · ${s.steps} 步做法`;
/** 「累计 3 条结果，跨度 41 天，最近一次 2026-11-30」 */
export function stepLine(steps: readonly Step[]): string {
  const c = outcomes(steps);
  const last = steps[steps.length - 1]?.date ?? '';
  const d = spanDays(steps);
  return `累计 ${c.length} 条结果${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「有用清单」：经验帖的地址列表（按加入顺序，不重复，最多 50 篇） */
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
/** 加入或取消（满 50 篇时不再加入，取消照常）。不改原数组 */
export function toggleSave(w: Saves, slug: string): Saves {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= SAVE_MAX ? w : [...w, slug];
}
/** 读出：「还没加入：觉得有用就点一下」「你的清单有 3 篇，这一篇排第 2」 */
export function saveLine(w: Saves, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没加入：觉得有用就点「有用」。';
  if (i < 0) return `你的清单有 ${w.length} 篇，这一篇还没加入。`;
  return `你的清单有 ${w.length} 篇，这一篇排在第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const saveChip = (w: Saves, slug: string): string => (w.includes(slug) ? '已加入' : '');
