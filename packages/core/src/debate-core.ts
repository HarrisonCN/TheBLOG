/**
 * L88 / v1.88.0 正反方辩论（web = worker 同一份，纯函数）：一个辩题的字段表（出题人昵称、主题、辩题、简介、2–12 条发言：正方 / 反方、昵称、内容、日期、赞同数）、
 * 发言排序（按时间 / 按赞同）、本机立场投票（读之前、读之后）与前后对比。示例昵称和发言全部虚构；投票只存在读者自己的浏览器里，不上传、不统计。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const TOPICS = { life: '生活', tech: '科技', study: '学习', community: '社区' } as const;
export type Topic = keyof typeof TOPICS;
export const SIDES = { pro: '正方', con: '反方' } as const;
export type Side = keyof typeof SIDES;
/** 读者自己的立场：正方 / 反方 / 还没想好 */
export const STANCES = { pro: '正方', con: '反方', unsure: '还没想好' } as const;
export type Stance = keyof typeof STANCES;

export interface Post {
  side: Side;
  name: string;
  text: string;
  date: string;
  /** 示例赞同数（虚构） */
  agree: number;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  topic: Topic;
  motion: string;
  intro: string;
  posts: Post[];
}
export interface Summary extends BaseSummary {
  author: string;
  topic: Topic;
  motion: string;
  pro: number;
  con: number;
}
export const POST_SCHEMA: Schema = {
  side: { k: 'e', label: '立场', vals: Object.keys(SIDES) },
  name: { k: 's', label: '发言人昵称（虚构）', max: 12 },
  text: { k: 's', label: '发言', max: 200 },
  date: { k: 'd', label: '发言日期' },
  agree: { k: 'i', label: '赞同数', lo: 0, hi: 999 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '出题人昵称（虚构）', max: 12 },
  topic: { k: 'e', label: '主题', vals: Object.keys(TOPICS) },
  motion: { k: 's', label: '辩题', max: 60 },
  intro: { k: 's', label: '背景简介', max: 200 },
  posts: { k: 'l', label: '发言', min: 2, max: 12, of: POST_SCHEMA },
};

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (!Array.isArray(it.posts) || it.posts.length < 2) return;
    const sides = new Set(it.posts.map((p) => p?.side));
    if (!sides.has('pro') || !sides.has('con')) bad('posts', '正方和反方各至少要有一条发言');
  });
}
const count = (it: Pick<Item, 'posts'>, s: Side): number => it.posts.filter((p) => p.side === s).length;
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, topic: it.topic, motion: it.motion, pro: count(it, 'pro'), con: count(it, 'con') };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「虚构出题人 · 生活 · 正方 3 · 反方 2」 */
export const debateLine = (s: Pick<Summary, 'author' | 'topic' | 'pro' | 'con'>): string => `${s.author} · ${TOPICS[s.topic]} · 正方 ${s.pro} · 反方 ${s.con}`;
/** 页面上的主题（出现多的在前，一样多按首次出现） */
export function allTopics(list: readonly { topic: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.topic, (n.get(x.topic) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

export type Order = 'time' | 'agree';
/** 发言排序：time = 新的在前；agree = 赞同多的在前、一样多新的在前；再一样保持原顺序。不改原数组 */
export function sortPosts<T extends Pick<Post, 'date' | 'agree'>>(posts: readonly T[], order: Order): T[] {
  return posts
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (order === 'agree' && b.p.agree !== a.p.agree ? b.p.agree - a.p.agree : a.p.date < b.p.date ? 1 : a.p.date > b.p.date ? -1 : a.i - b.i))
    .map((x) => x.p);
}
export const bySide = <T extends Pick<Post, 'side'>>(posts: readonly T[], s: Side): T[] => posts.filter((p) => p.side === s);

/** 本机投票：辩题地址 → 读之前的立场，读完后的立场（可没有） */
export type Votes = Record<string, { before: Stance; after?: Stance }>;
const isStance = (v: unknown): v is Stance => typeof v === 'string' && v in STANCES;
/** 解析 localStorage 里的投票；坏数据给空记录 */
export function parseVotes(raw: string | null): Votes {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Votes = {};
    for (const [k, r] of Object.entries(v as Record<string, unknown>)) {
      const o = r as { before?: unknown; after?: unknown } | null;
      if (!/^[a-z0-9-]{1,60}$/.test(k) || !o || !isStance(o.before)) continue;
      out[k] = o.after === undefined ? { before: o.before } : isStance(o.after) ? { before: o.before, after: o.after } : { before: o.before };
    }
    return out;
  } catch {
    return {};
  }
}
/** 读之前投票：重新投会清掉读后的选择 */
export function voteBefore(v: Votes, slug: string, s: Stance): Votes {
  return isStance(s) ? { ...v, [slug]: { before: s } } : v;
}
/** 读之后投票：必须先有读前的选择 */
export function voteAfter(v: Votes, slug: string, s: Stance): Votes {
  const old = v[slug];
  return old && isStance(s) ? { ...v, [slug]: { before: old.before, after: s } } : v;
}
/** 清掉一个辩题的投票 */
export function clearVote(v: Votes, slug: string): Votes {
  const { [slug]: _gone, ...rest } = v;
  return rest;
}
/** 前后对比：没变 / 从 A 变成 B / 还没投读后 */
export function shiftLine(r: { before: Stance; after?: Stance } | undefined): string {
  if (!r) return '';
  if (!r.after) return `读之前你选了「${STANCES[r.before]}」。读完发言后再投一次，看看有没有变化。`;
  if (r.after === r.before) return `读完之后，你的立场没有变：还是「${STANCES[r.after]}」。`;
  return `读完之后，你的立场从「${STANCES[r.before]}」变成了「${STANCES[r.after]}」。`;
}
/** 「读前：正方 → 读后：反方」 */
export const voteChip = (r: { before: Stance; after?: Stance }): string => `读前：${STANCES[r.before]}${r.after ? ` → 读后：${STANCES[r.after]}` : ''}`;
