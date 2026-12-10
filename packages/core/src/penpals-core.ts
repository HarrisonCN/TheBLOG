/**
 * L82 / v1.82.0 笔友信（web = worker 同一份，纯函数）：慢信件的字段表（笔名、寄出地与收信地、距离、兴趣、信箱、正文）、
 * 「在途」延迟送达（按距离算路上要几天，送达日北京时间 0 点整才能读）、公开信箱与私信分开（私信永远不进公开接口）、
 * 按兴趣配对排序（共同兴趣多的在前）。示例笔名和地名全部虚构。没有网络请求，没有计时器。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const BOXES = { open: '公开信箱', private: '私信' } as const;
export type Box = keyof typeof BOXES;
export interface Item extends BaseSummary {
  fictional: true;
  pen: string;
  from: string;
  to: string;
  km: number;
  interests: string[];
  box: Box;
  body: string;
  /** 只在公开接口里出现：true = 信还在路上，body 已被清空 */
  inTransit?: boolean;
}
export interface Summary extends BaseSummary {
  pen: string;
  from: string;
  to: string;
  km: number;
  interests: string[];
  arrives: string;
  inTransit: boolean;
}
export const SCHEMA: Schema = {
  pen: { k: 's', label: '笔名', max: 20 },
  from: { k: 's', label: '寄出地', max: 20 },
  to: { k: 's', label: '收信地', max: 20 },
  km: { k: 'i', label: '距离（公里）', lo: 0, hi: 20000 },
  interests: { k: 't', label: '兴趣', max: 5, len: 10 },
  box: { k: 'e', label: '信箱', vals: Object.keys(BOXES) },
  body: { k: 's', label: '信的正文', max: 800 },
};
const DAY_MS = 86_400_000;
const CN_OFFSET_MS = 8 * 3_600_000;
export const MAX_DAYS = 14;

/** 路上要几天：500 公里以内 1 天，之后每 500 公里多 1 天，最多 14 天 */
export const transitDays = (km: number): number => Math.min(MAX_DAYS, 1 + Math.floor(Math.max(0, km) / 500));
/** 送达日期（寄出日期 + 路上天数） */
export const arrivesOn = (date: string, km: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + transitDays(km) * DAY_MS).toISOString().slice(0, 10);
/** 送达那一刻（毫秒）：送达日北京时间 0 点 */
export const arrivesAt = (date: string, km: number): number => Date.parse(`${arrivesOn(date, km)}T00:00:00Z`) - CN_OFFSET_MS;
export const inTransit = (it: Pick<Item, 'date' | 'km'>, nowMs: number): boolean => nowMs < arrivesAt(it.date, it.km);
/** 还要几天送达（不足一天算一天）；已送达是 0 */
export const daysToArrive = (it: Pick<Item, 'date' | 'km'>, nowMs: number): number => Math.max(0, Math.ceil((arrivesAt(it.date, it.km) - nowMs) / DAY_MS));
/** 只有「已发布 + 公开信箱」的信才进公开接口；私信和草稿只有站长看得到 */
export const isPublic = (it: Pick<Item, 'status' | 'box'>): boolean => it.status === 'published' && it.box === 'open';
/** 公开视图：在途的信正文清空（正文不出服务端），送达后全文；不改原对象 */
export function publicItem(it: Item, nowMs: number): Item {
  return inTransit(it, nowMs) ? { ...it, body: '', inTransit: true } : { ...it, inTransit: false };
}

const norm = (s: string): string => s.trim().toLowerCase();
/** 共同兴趣的个数（忽略大小写与首尾空格，重复的只算一次） */
export function matchScore(mine: readonly string[], theirs: readonly string[]): number {
  const a = new Set(mine.map(norm).filter(Boolean));
  return new Set(theirs.map(norm).filter((t) => a.has(t))).size;
}
/** 按兴趣配对：共同兴趣多的在前，一样多保持原顺序；没选兴趣就原样返回 */
export function rankByInterests<T extends { interests: string[] }>(list: readonly T[], mine: readonly string[]): T[] {
  if (!mine.length) return [...list];
  return list
    .map((x, i) => ({ x, i, s: matchScore(mine, x.interests) }))
    .sort((p, q) => q.s - p.s || p.i - q.i)
    .map((p) => p.x);
}
/** 页面上出现过的全部兴趣（按出现次数多到少，一样多按首次出现） */
export function allInterests(list: readonly { interests: string[] }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) for (const t of x.interests) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
/** 「从 青石镇 寄往 海湾市 · 约 1200 公里 · 路上 3 天」 */
export const routeLabel = (it: Pick<Item, 'from' | 'to' | 'km'>): string => `从 ${it.from} 寄往 ${it.to} · 约 ${it.km} 公里 · 路上 ${transitDays(it.km)} 天`;

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (Array.isArray(it.interests) && it.interests.length === 0) bad('interests', '至少写一个兴趣，才能按兴趣配对');
    if (typeof it.from === 'string' && typeof it.to === 'string' && it.from.trim() && it.from.trim() === it.to.trim() && it.km > 50) bad('km', '同一个地方的距离不超过 50 公里');
  });
}
export function summarize(it: Item, nowMs: number): Summary {
  return { ...baseSummary(it), pen: it.pen, from: it.from, to: it.to, km: it.km, interests: it.interests, arrives: arrivesOn(it.date, it.km), inTransit: inTransit(it, nowMs) };
}
