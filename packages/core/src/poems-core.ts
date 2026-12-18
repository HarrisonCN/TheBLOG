/**
 * L106 / v1.106.0 诗歌角（web = worker 同一份，纯函数）：一首诗——主题、来处、类别、情绪（宁静 / 温柔 / 明快）、韵脚（押韵 / 自由 / 混合）、
 * 作者与简介、适合谁读、1–12 节诗（日期、诗句、意象、感受），日期不能倒退；意象的条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例主题、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { modern: '现代诗', classic: '古风', haiku: '俳句', lyric: '歌词', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 情绪：这首诗的整体情绪 */
export const MOODS = { calm: '宁静', gentle: '温柔', lively: '明快' } as const;
export type Mood = keyof typeof MOODS;
export const RHYMES = { rhymed: '押韵', free: '自由', mixed: '混合' } as const;
export type Rhyme = keyof typeof RHYMES;

export interface Stanza {
  /** YYYY-MM-DD，诗节的日期 */
  date: string;
  couplet: string;
  imagery: string;
  felt: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  theme: string;
  place: string;
  category: Category;
  mood: Mood;
  rhyme: Rhyme;
  intro: string;
  fit: string;
  stanzas: Stanza[];
}
export interface Summary extends BaseSummary {
  author: string;
  theme: string;
  place: string;
  category: Category;
  mood: Mood;
  stanzas: number;
  images: number;
  /** 最近一次记录的日期 */
  last: string;
}
export const STANZA_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  couplet: { k: 's', label: '诗句', max: 40 },
  imagery: { k: 's', label: '意象', max: 40 },
  felt: { k: 's', label: '感受', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  theme: { k: 's', label: '主题（虚构）', max: 40 },
  place: { k: 's', label: '来处（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  mood: { k: 'e', label: '情绪', vals: Object.keys(MOODS) },
  rhyme: { k: 'e', label: '韵脚', vals: Object.keys(RHYMES) },
  intro: { k: 's', label: '为什么写这首诗', max: 200 },
  fit: { k: 's', label: '适合谁读（泛称）', max: 120 },
  stanzas: { k: 'l', label: '诗节', min: 1, max: 12, of: STANZA_SCHEMA },
};

/** 诗节的日期不能倒退（同一天可以） */
export function stanzaOrderIssues(stanzas: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < stanzas.length; i++) if (stanzas[i]!.date < stanzas[i - 1]!.date) out.push({ path: `stanzas.${i}.date`, message: '日期不能早于上一次' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = stanzaOrderIssues(r.item.stanzas);
  return order.length ? { issues: order } : r;
}
/** 写下的意象（按第一次出现的顺序，不重复） */
export function images(stanzas: readonly { imagery: string }[]): string[] {
  return [...new Set(stanzas.map((h) => h.imagery))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(stanzas: readonly { date: string }[]): number {
  if (stanzas.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(stanzas[stanzas.length - 1]!.date) - t(stanzas[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, theme: it.theme, place: it.place, category: it.category, mood: it.mood, stanzas: it.stanzas.length, images: images(it.stanzas).length, last: it.stanzas[it.stanzas.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「主题 · 来处 · 温柔 · 3 节诗」 */
export const poemsLine = (s: Pick<Summary, 'theme' | 'place' | 'mood' | 'stanzas'>): string => `${s.theme} · ${s.place} · ${MOODS[s.mood]} · ${s.stanzas} 节诗`;
/** 「累计 3 条意象，跨度 41 天，最近一次 2026-11-30」 */
export function stanzaLine(stanzas: readonly Stanza[]): string {
  const c = images(stanzas);
  const last = stanzas[stanzas.length - 1]?.date ?? '';
  const d = spanDays(stanzas);
  return `累计 ${c.length} 条意象${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一次 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：诗歌角的地址列表（按加入顺序，不重复，最多 50 条） */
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
