/**
 * L96 / v1.96.0 图书漂流（web = worker 同一份，纯函数）：一本书的漂流档案——书名、作者、类别、漂流方式（送出 / 接力 / 借阅）、品相、
 * 发起人与简介、接力规则、1–12 站漂流记录（日期、城市、持书人、一句话），日期按站不能倒退；城市统计、在路上的天数、
 * 本机「我想接力」（解析、加入 / 取消、清空、读出）。示例书友昵称、城市记录和留言全部虚构；「我想接力」只存在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const GENRES = { novel: '小说', essay: '散文随笔', science: '科普', history: '历史', kids: '童书绘本', other: '其他' } as const;
export type Genre = keyof typeof GENRES;
/** 送出：送给下一位就不再回收；接力：读完寄给排队的下一位；借阅：读完还给发起人 */
export const MODES = { give: '送出', relay: '接力', lend: '借阅' } as const;
export type Mode = keyof typeof MODES;
export const CONDITIONS = { new: '几乎全新', good: '品相良好', worn: '有翻阅痕迹' } as const;
export type Condition = keyof typeof CONDITIONS;

export interface Hop {
  /** YYYY-MM-DD，交到这一站的日期 */
  date: string;
  city: string;
  holder: string;
  note: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  book: string;
  bookAuthor: string;
  genre: Genre;
  mode: Mode;
  condition: Condition;
  intro: string;
  rules: string;
  hops: Hop[];
}
export interface Summary extends BaseSummary {
  author: string;
  book: string;
  bookAuthor: string;
  genre: Genre;
  mode: Mode;
  hops: number;
  cities: number;
  /** 最后一站的城市（书现在在哪） */
  now: string;
}
export const HOP_SCHEMA: Schema = {
  date: { k: 'd', label: '日期' },
  city: { k: 's', label: '城市', max: 12 },
  holder: { k: 's', label: '持书人（虚构）', max: 12 },
  note: { k: 's', label: '一句话', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '发起人昵称（虚构）', max: 12 },
  book: { k: 's', label: '书名', max: 40 },
  bookAuthor: { k: 's', label: '作者', max: 30 },
  genre: { k: 'e', label: '类别', vals: Object.keys(GENRES) },
  mode: { k: 'e', label: '漂流方式', vals: Object.keys(MODES) },
  condition: { k: 'e', label: '品相', vals: Object.keys(CONDITIONS) },
  intro: { k: 's', label: '为什么推荐', max: 200 },
  rules: { k: 's', label: '接力规则', max: 120 },
  hops: { k: 'l', label: '漂流记录', min: 1, max: 12, of: HOP_SCHEMA },
};

/** 漂流记录的日期按站不能倒退（同一天可以） */
export function hopOrderIssues(hops: readonly { date: string }[]): Issue[] {
  const out: Issue[] = [];
  for (let i = 1; i < hops.length; i++) if (hops[i]!.date < hops[i - 1]!.date) out.push({ path: `hops.${i}.date`, message: '日期不能早于上一站' });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const order = hopOrderIssues(r.item.hops);
  return order.length ? { issues: order } : r;
}
/** 经过的城市（按第一次到达的顺序，不重复） */
export function cities(hops: readonly { city: string }[]): string[] {
  return [...new Set(hops.map((h) => h.city))];
}
/** 从第一站到最后一站过了多少天（只有一站给 0） */
export function daysOnRoad(hops: readonly { date: string }[]): number {
  if (hops.length < 2) return 0;
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return Math.max(0, Math.round((t(hops[hops.length - 1]!.date) - t(hops[0]!.date)) / 86400000));
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, book: it.book, bookAuthor: it.bookAuthor, genre: it.genre, mode: it.mode, hops: it.hops.length, cities: cities(it.hops).length, now: it.hops[it.hops.length - 1]?.city ?? '' };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「《书名》· 作者 · 接力 · 漂了 3 站」 */
export const driftLine = (s: Pick<Summary, 'book' | 'bookAuthor' | 'mode' | 'hops'>): string => `《${s.book}》· ${s.bookAuthor} · ${MODES[s.mode]} · 漂了 ${s.hops} 站`;
/** 「经过 3 座城市，在路上 41 天，现在在杭州」 */
export function routeLine(hops: readonly Hop[]): string {
  const c = cities(hops);
  const now = hops[hops.length - 1]?.city ?? '';
  const d = daysOnRoad(hops);
  return `经过 ${c.length} 座城市${d ? `，在路上 ${d} 天` : ''}${now ? `，现在在${now}` : ''}`;
}
/** 页面上出现的类别（多的在前，一样多按首次出现） */
export function allGenres(list: readonly { genre: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.genre, (n.get(x.genre) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机「我想接力」：书的地址列表（按加入顺序，不重复，最多 50 本） */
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
/** 加入或取消（满 50 本时不再加入，取消照常）。不改原数组 */
export function toggleWant(w: Wants, slug: string): Wants {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= WANT_MAX ? w : [...w, slug];
}
/** 读出：「还没加入：读完想接着读就点一下」「你想接力 3 本，排在第 2 本的是这一本」 */
export function wantLine(w: Wants, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '还没加入：想接着读就点「我想接力」。';
  if (i < 0) return `你想接力 ${w.length} 本，这一本还没加入。`;
  return `你想接力 ${w.length} 本，这一本排在你的第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const wantChip = (w: Wants, slug: string): string => (w.includes(slug) ? '我想接力' : '');
