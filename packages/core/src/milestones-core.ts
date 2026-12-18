/**
 * L100 / v1.100.0 里程碑（web = worker 同一份，纯函数）：一条里程碑——主题、场景、类别、分量（小事 / 中等 / 大事）、心情（自豪 / 松了口气 / 有点累）、
 * 作者与简介、想感谢的人、1–12 段经过（日期、做了什么、感受、下一步），日期不能倒退；感受条数统计、跨度天数、
 * 本机「鼓掌清单」（解析、加入 / 取消、清空、读出）。示例主题、作者昵称和内容全部虚构；「鼓掌清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { health: '健康', study: '学习', work: '职场', create: '创作', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 分量：照着做需要多少功夫 */
export const SCALES = { small: '小事', medium: '中等', big: '大事' } as const;
export type Scale = keyof typeof SCALES;
export const MOODS = { proud: '自豪', relieved: '松了口气', tired: '有点累' } as const;
export type Mood = keyof typeof MOODS;

export interface Step {
  /** YYYY-MM-DD，经过记录的日期 */
  date: string;
  did: string;
  felt: string;
  plan: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  theme: string;
  scene: string;
  category: Category;
  scale: Scale;
  mood: Mood;
  intro: string;
  thanks: string;
  steps: Step[];
}
export interface Summary extends BaseSummary {
  author: string;
  theme: string;
  scene: string;
  category: Category;
  scale: Scale;
  steps: number;
  feelings: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const STEP_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  did: { k: 's', label: '做了什么', max: 40 },
  felt: { k: 's', label: '感受', max: 40 },
  plan: { k: 's', label: '下一步', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  theme: { k: 's', label: '里程碑主题（虚构）', max: 40 },
  scene: { k: 's', label: '场景（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  scale: { k: 'e', label: '分量', vals: Object.keys(SCALES) },
  mood: { k: 'e', label: '心情', vals: Object.keys(MOODS) },
  intro: { k: 's', label: '为什么这件事重要', max: 200 },
  thanks: { k: 's', label: '想感谢的人（泛称）', max: 120 },
  steps: { k: 'l', label: '经过记录', min: 1, max: 12, of: STEP_SCHEMA },
};

/** 经过记录的日期不能倒退（同一天可以） */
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
/** 写下的感受（按第一次出现的顺序，不重复） */
export function feelings(steps: readonly { felt: string }[]): string[] {
  return [...new Set(steps.map((h) => h.felt))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(steps: readonly { date: string }[]): number {
  if (steps.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(steps[steps.length - 1]!.date) - t(steps[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, theme: it.theme, scene: it.scene, category: it.category, scale: it.scale, steps: it.steps.length, feelings: feelings(it.steps).length, last: it.steps[it.steps.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「主题 · 场景 · 中等 · 3 段经过」 */
export const milestonesLine = (s: Pick<Summary, 'theme' | 'scene' | 'scale' | 'steps'>): string => `${s.theme} · ${s.scene} · ${SCALES[s.scale]} · ${s.steps} 段经过`;
/** 「累计 3 条感受，跨度 41 天，最近一次 2026-11-30」 */
export function stepLine(steps: readonly Step[]): string {
  const c = feelings(steps);
  const last = steps[steps.length - 1]?.date ?? '';
  const d = spanDays(steps);
  return `累计 ${c.length} 条感受${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「鼓掌清单」：里程碑的地址列表（按加入顺序，不重复，最多 50 条） */
export type Cheers = string[];
export const CHEER_MAX = 50;
export function parseCheers(raw: string | null): Cheers {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s)))].slice(0, CHEER_MAX);
  } catch {
    return [];
  }
}
/** 加入或取消（满 50 条时不再加入，取消照常）。不改原数组 */
export function toggleCheer(w: Cheers, slug: string): Cheers {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= CHEER_MAX ? w : [...w, slug];
}
/** 读出：「还没鼓掌：想为它喝彩就点一下」「你的清单有 3 条，这一条排第 2」 */
export function cheerLine(w: Cheers, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没鼓掌：想为它喝彩就点「鼓掌」。';
  if (i < 0) return `你的清单有 ${w.length} 条，这一条还没鼓掌。`;
  return `你的清单有 ${w.length} 条，这一条排在第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const cheerChip = (w: Cheers, slug: string): string => (w.includes(slug) ? '已鼓掌' : '');
