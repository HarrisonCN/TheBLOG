/**
 * L83 / v1.83.0 观影追剧记录（web = worker 同一份，纯函数）：片单条目的字段表（电影或剧集、年份、总集数、评分、类型、公开短评、防剧透的长评）、
 * 追剧进度（已看集数集合 → 百分比、下一集、状态）、防剧透：公开短评不含剧透，剧透内容单独成字段、页面上默认折叠。
 * 打卡只存在读者自己的设备上，没有网络请求，没有计时器。示例片名全部虚构。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const KINDS = { movie: '电影', series: '剧集' } as const;
export type Kind = keyof typeof KINDS;
export interface Item extends BaseSummary {
  fictional: true;
  kind: Kind;
  year: number;
  episodes: number;
  rating: number;
  genres: string[];
  review: string;
  spoiler?: string;
}
export interface Summary extends BaseSummary {
  kind: Kind;
  year: number;
  episodes: number;
  rating: number;
  genres: string[];
  hasSpoiler: boolean;
}
export const SCHEMA: Schema = {
  kind: { k: 'e', label: '类型', vals: Object.keys(KINDS) },
  year: { k: 'i', label: '年份', lo: 1900, hi: 2100 },
  episodes: { k: 'i', label: '总集数', lo: 1, hi: 200 },
  rating: { k: 'i', label: '评分（1–5 星）', lo: 1, hi: 5 },
  genres: { k: 't', label: '类型标签', max: 4, len: 8 },
  review: { k: 's', label: '短评（不含剧透）', max: 200 },
  spoiler: { k: 's', label: '防剧透长评（页面上折叠）', max: 600, opt: true },
};

export type Status = 'todo' | 'watching' | 'done';
export const STATUS_LABEL: Record<Status, string> = { todo: '还没开始', watching: '追剧中', done: '已看完' };

/** 已看集数：只保留 1..total 内的整数，去重，升序；其余一律丢掉 */
export function cleanWatched(raw: unknown, total: number): number[] {
  if (!Array.isArray(raw)) return [];
  const ok = raw.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= total);
  return [...new Set(ok)].sort((a, b) => a - b);
}
/** 打卡 / 取消打卡某一集；返回新数组，不改原数组；集数不合法时原样返回 */
export function toggleEpisode(watched: readonly number[], ep: number, total: number): number[] {
  const cur = cleanWatched([...watched], total);
  if (!Number.isInteger(ep) || ep < 1 || ep > total) return cur;
  return cur.includes(ep) ? cur.filter((n) => n !== ep) : [...cur, ep].sort((a, b) => a - b);
}
/** 看到第几集为止都已打卡（连续看完的最大集数） */
export function streakUpTo(watched: readonly number[], total: number): number {
  const w = new Set(cleanWatched([...watched], total));
  let n = 0;
  while (w.has(n + 1)) n++;
  return n;
}
/** 下一集：连续看完之后的第一集；全部看完是 null */
export function nextEpisode(watched: readonly number[], total: number): number | null {
  const w = new Set(cleanWatched([...watched], total));
  for (let i = 1; i <= total; i++) if (!w.has(i)) return i;
  return null;
}
export const percent = (watched: readonly number[], total: number): number => (total > 0 ? Math.round((cleanWatched([...watched], total).length / total) * 100) : 0);
export function statusOf(watched: readonly number[], total: number): Status {
  const n = cleanWatched([...watched], total).length;
  return n === 0 ? 'todo' : n >= total ? 'done' : 'watching';
}
/** 「已看 3 / 12 集 · 25% · 下一集第 4 集」；电影是「还没看 / 已看过」 */
export function progressLabel(watched: readonly number[], total: number, kind: Kind): string {
  const n = cleanWatched([...watched], total).length;
  if (kind === 'movie') return n ? '已看过' : '还没看';
  const next = nextEpisode(watched, total);
  return `已看 ${n} / ${total} 集 · ${percent(watched, total)}%${next ? ` · 下一集第 ${next} 集` : ' · 已看完'}`;
}
export const stars = (n: number): string => '★'.repeat(Math.max(0, Math.min(5, n))) + '☆'.repeat(5 - Math.max(0, Math.min(5, n)));
/** 页面上出现过的类型标签（出现多的在前，一样多按首次出现） */
export function allGenres(list: readonly { genres: string[] }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) for (const t of x.genres) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (it.kind === 'movie' && it.episodes !== 1) bad('episodes', '电影的总集数是 1');
    if (Array.isArray(it.genres) && it.genres.length === 0) bad('genres', '至少写一个类型标签');
    // 短评是公开的：不能和防剧透长评写成同一段，否则折叠就没有意义
    if (typeof it.review === 'string' && typeof it.spoiler === 'string' && it.spoiler.trim() && it.review.trim() === it.spoiler.trim()) bad('spoiler', '防剧透长评不能和公开短评相同');
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), kind: it.kind, year: it.year, episodes: it.episodes, rating: it.rating, genres: it.genres, hasSpoiler: !!it.spoiler?.trim() };
}
/** 公开视图：已发布才公开；剧透长评在详情接口里给（页面折叠），列表摘要只有 hasSpoiler 标记 */
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';
