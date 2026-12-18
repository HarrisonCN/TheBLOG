/**
 * L101 / v1.101.0 搭子帖（web = worker 同一份，纯函数）：一条搭子帖——学习主题、场合、类别、节奏（轻松 / 稳步 / 冲刺）、方式（安静共读 / 边学边聊 / 互相提问）、
 * 作者与简介、我能带给搭子的、1–12 次碰面记录（日期、学了什么、收获、下次打算），日期不能倒退；收获条数统计、跨度天数、
 * 本机「想约清单」（解析、加入 / 取消、清空、读出）。示例主题、作者昵称和内容全部虚构；「想约清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { exam: '考试', lang: '语言', code: '编程', craft: '手艺', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 节奏：照着做需要多少功夫 */
export const PACES = { relaxed: '轻松', steady: '稳步', sprint: '冲刺' } as const;
export type Pace = keyof typeof PACES;
export const MODES = { quiet: '安静共读', chat: '边学边聊', quiz: '互相提问' } as const;
export type Mode = keyof typeof MODES;

export interface Step {
  /** YYYY-MM-DD，碰面记录的日期 */
  date: string;
  did: string;
  gain: string;
  plan: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  subject: string;
  place: string;
  category: Category;
  pace: Pace;
  mode: Mode;
  intro: string;
  offer: string;
  steps: Step[];
}
export interface Summary extends BaseSummary {
  author: string;
  subject: string;
  place: string;
  category: Category;
  pace: Pace;
  steps: number;
  gains: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const STEP_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  did: { k: 's', label: '学了什么', max: 40 },
  gain: { k: 's', label: '收获', max: 40 },
  plan: { k: 's', label: '下次打算', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  subject: { k: 's', label: '学习主题（虚构）', max: 40 },
  place: { k: 's', label: '场合（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  pace: { k: 'e', label: '节奏', vals: Object.keys(PACES) },
  mode: { k: 'e', label: '方式', vals: Object.keys(MODES) },
  intro: { k: 's', label: '为什么想找搭子', max: 200 },
  offer: { k: 's', label: '我能带给搭子的（泛称）', max: 120 },
  steps: { k: 'l', label: '碰面记录', min: 1, max: 12, of: STEP_SCHEMA },
};

/** 碰面记录的日期不能倒退（同一天可以） */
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
export function gains(steps: readonly { gain: string }[]): string[] {
  return [...new Set(steps.map((h) => h.gain))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(steps: readonly { date: string }[]): number {
  if (steps.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(steps[steps.length - 1]!.date) - t(steps[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, subject: it.subject, place: it.place, category: it.category, pace: it.pace, steps: it.steps.length, gains: gains(it.steps).length, last: it.steps[it.steps.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「主题 · 场合 · 稳步 · 3 次碰面」 */
export const studybuddyLine = (s: Pick<Summary, 'subject' | 'place' | 'pace' | 'steps'>): string => `${s.subject} · ${s.place} · ${PACES[s.pace]} · ${s.steps} 次碰面`;
/** 「累计 3 条收获，跨度 41 天，最近一次 2026-11-30」 */
export function stepLine(steps: readonly Step[]): string {
  const c = gains(steps);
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

/** 本机「想约清单」：搭子帖的地址列表（按加入顺序，不重复，最多 50 条） */
export type Wants = string[];
export const WANT_MAX = 50;
export function parseWants(raw: string | null): Wants {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s)))].slice(0, WANT_MAX);
  } catch {
    return [];
  }
}
/** 加入或取消（满 50 条时不再加入，取消照常）。不改原数组 */
export function toggleWant(w: Wants, slug: string): Wants {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= WANT_MAX ? w : [...w, slug];
}
/** 读出：「还没想约：想一起学就点一下」「你的清单有 3 条，这一条排第 2」 */
export function wantLine(w: Wants, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没想约：想一起学就点「想约」。';
  if (i < 0) return `你的清单有 ${w.length} 条，这一条还没想约。`;
  return `你的清单有 ${w.length} 条，这一条排在第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const wantChip = (w: Wants, slug: string): string => (w.includes(slug) ? '已想约' : '');
