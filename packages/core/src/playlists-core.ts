/**
 * L102 / v1.102.0 歌单（web = worker 同一份，纯函数）：一张歌单——主题、场景、曲风、热度（舒缓 / 适中 / 热烈）、时刻（通勤 / 伏案 / 运动）、
 * 作者与简介、适合谁听、1–12 首曲目记录（日期、曲名、感觉、接着听），日期不能倒退；感觉条数统计、跨度天数、
 * 本机「收藏清单」（解析、加入 / 取消、清空、读出）。示例主题、作者昵称和内容全部虚构；「收藏清单」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { pop: '流行', rock: '摇滚', light: '轻音乐', folk: '民谣', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
/** 热度：照着做需要多少功夫 */
export const ENERGIES = { calm: '舒缓', mid: '适中', lively: '热烈' } as const;
export type Energy = keyof typeof ENERGIES;
export const MOMENTS = { commute: '通勤', desk: '伏案', run: '运动' } as const;
export type Moment = keyof typeof MOMENTS;

export interface Track {
  /** YYYY-MM-DD，曲目的日期 */
  date: string;
  song: string;
  vibe: string;
  next: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  theme: string;
  scene: string;
  category: Category;
  energy: Energy;
  moment: Moment;
  intro: string;
  pitch: string;
  tracks: Track[];
}
export interface Summary extends BaseSummary {
  author: string;
  theme: string;
  scene: string;
  category: Category;
  energy: Energy;
  tracks: number;
  vibes: number;
  /** 最近一首记录的日期 */
  last: string;
}
export const TRACK_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  song: { k: 's', label: '曲名', max: 40 },
  vibe: { k: 's', label: '感觉', max: 40 },
  next: { k: 's', label: '接着听', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  theme: { k: 's', label: '歌单主题（虚构）', max: 40 },
  scene: { k: 's', label: '场景（泛称）', max: 30 },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  energy: { k: 'e', label: '热度', vals: Object.keys(ENERGIES) },
  moment: { k: 'e', label: '时刻', vals: Object.keys(MOMENTS) },
  intro: { k: 's', label: '为什么做这张歌单', max: 200 },
  pitch: { k: 's', label: '适合谁听（泛称）', max: 120 },
  tracks: { k: 'l', label: '曲目', min: 1, max: 12, of: TRACK_SCHEMA },
};

/** 曲目的日期不能倒退（同一天可以） */
export function trackOrderIssues(tracks: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < tracks.length; i++) if (tracks[i]!.date < tracks[i - 1]!.date) out.push({ path: `tracks.${i}.date`, message: '日期不能早于上一首' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = trackOrderIssues(r.item.tracks);
  return order.length ? { issues: order } : r;
}
/** 写下的感觉（按第一次出现的顺序，不重复） */
export function vibes(tracks: readonly { vibe: string }[]): string[] {
  return [...new Set(tracks.map((h) => h.vibe))];
}
/** 从第一条记录到最近一条隔了多少天（只有一条给 0） */
export function spanDays(tracks: readonly { date: string }[]): number {
  if (tracks.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(tracks[tracks.length - 1]!.date) - t(tracks[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, theme: it.theme, scene: it.scene, category: it.category, energy: it.energy, tracks: it.tracks.length, vibes: vibes(it.tracks).length, last: it.tracks[it.tracks.length - 1]?.date ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「主题 · 场景 · 适中 · 3 首曲目」 */
export const playlistsLine = (s: Pick<Summary, 'theme' | 'scene' | 'energy' | 'tracks'>): string => `${s.theme} · ${s.scene} · ${ENERGIES[s.energy]} · ${s.tracks} 首曲目`;
/** 「累计 3 条感觉，跨度 41 天，最近一首 2026-11-30」 */
export function trackLine(tracks: readonly Track[]): string {
  const c = vibes(tracks);
  const last = tracks[tracks.length - 1]?.date ?? '';
  const d = spanDays(tracks);
  return `累计 ${c.length} 条感觉${d ? `，跨度 ${d} 天` : ''}${last ? `，最近一首 ${last}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「收藏清单」：歌单的地址列表（按加入顺序，不重复，最多 50 条） */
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
