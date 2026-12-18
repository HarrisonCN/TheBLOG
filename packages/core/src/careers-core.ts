/**
 * L108 / v1.108.0 实习求职经验（web = worker 同一份，纯函数）：一份求职经历——岗位、行业、类别、阶段（实习 / 校招 / 社招）、结果（拿到 / 等待 / 未通过）、
 * 作者与简介、适合谁看、1–12 个环节（日期、做了什么、学到的东西、感受），日期不能倒退；收获的条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例岗位、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { product: '产品', tech: '技术', ops: '运营', design: '设计', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 阶段：这次活动的整体阶段 */
export const STAGES = { intern: '实习', campus: '校招', switch: '社招' } as const;
export type Stage = keyof typeof STAGES;
export const RESULTS = { offered: '拿到', waiting: '等待', missed: '未通过' } as const;
export type Result = keyof typeof RESULTS;

export interface Step {
  /** YYYY-MM-DD，环节的日期 */
  date: string;
  doing: string;
  lesson: string;
  felt: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  role: string;
  field: string;
  category: Category;
  stage: Stage;
  result: Result;
  intro: string;
  fit: string;
  steps: Step[];
}
export interface Summary extends BaseSummary {
  author: string;
  role: string;
  field: string;
  category: Category;
  stage: Stage;
  steps: number;
  lessons: number;
  /** 最近一次复盘的日期 */
  last: string;
}
export const STEP_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  doing: { k: 's', label: '任务', max: 40 },
  lesson: { k: 's', label: '收获', max: 40 },
  felt: { k: 's', label: '感受', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  role: { k: 's', label: '岗位（虚构）', max: 40 },
  field: { k: 's', label: '行业（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  stage: { k: 'e', label: '阶段', vals: Object.keys(STAGES) },
  result: { k: 'e', label: '结果', vals: Object.keys(RESULTS) },
  intro: { k: 's', label: '为什么写这份经历', max: 200 },
  fit: { k: 's', label: '适合谁看（泛称）', max: 120 },
  steps: { k: 'l', label: '环节', min: 1, max: 12, of: STEP_SCHEMA },
};

/** 环节的日期不能倒退（同一天可以） */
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
/** 写下的收获（按第一次出现的顺序，不重复） */
export function lessons(steps: readonly { lesson: string }[]): string[] {
  return [...new Set(steps.map((h) => h.lesson))];
}
/** 从第一条复盘到最近一条隔了多少天（只有一条给 0） */
export function spanDays(steps: readonly { date: string }[]): number {
  if (steps.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(steps[steps.length - 1]!.date) - t(steps[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, role: it.role, field: it.field, category: it.category, stage: it.stage, steps: it.steps.length, lessons: lessons(it.steps).length, last: it.steps[it.steps.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「岗位 · 行业 · 校招 · 3 个环节」 */
export const careersLine = (s: Pick<Summary, 'role' | 'field' | 'stage' | 'steps'>): string => `${s.role} · ${s.field} · ${STAGES[s.stage]} · ${s.steps} 个环节`;
/** 「累计 3 条收获，跨度 41 天，最近一次 2026-11-30」 */
export function stepLine(steps: readonly Step[]): string {
  const c = lessons(steps);
  const last = steps[steps.length - 1]?.date ?? '';
  const d = spanDays(steps);
  return `累计 ${c.length} 条收获${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：实习求职经验的地址列表（按加入顺序，不重复，最多 50 条） */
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
