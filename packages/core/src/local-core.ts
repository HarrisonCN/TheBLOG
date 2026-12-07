/**
 * L76 / v1.76.0 同城与校园（web = worker 逐字相同，纯函数）：分版的字段表（城市 / 校园、虚构地名、本地帖、推荐榜）、
 * 按标签筛选本地帖、推荐榜排序（基础票数 + 本机的一票）、本机「我的分版」与推荐投票的读出。
 * 示例全部是虚构地点：地名必须带「虚构」二字；校验用 content-kit 的字段表；演示站只收录虚构内容（fictional 必须为 true）。没有网络请求，没有计时器。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const KINDS = { city: '城市', campus: '校园' } as const;
export type Kind = keyof typeof KINDS;
export const POST_TAGS = { ask: '求助', share: '分享', event: '活动', trade: '闲置' } as const;
export type PostTag = keyof typeof POST_TAGS;
export const REC_CATS = { eat: '吃喝', study: '学习', walk: '散步', service: '生活服务' } as const;
export type RecCat = keyof typeof REC_CATS;
export interface Post {
  id: string;
  author: string;
  day: string;
  tag: PostTag;
  text: string;
}
export interface Rec {
  id: string;
  name: string;
  cat: RecCat;
  note: string;
  votes: number;
}
export interface Item extends BaseSummary {
  fictional: true;
  kind: Kind;
  place: string;
  posts: Post[];
  recs: Rec[];
}
export interface Summary extends BaseSummary {
  kind: Kind;
  place: string;
  posts: number;
  recs: number;
  latest: string;
}
export const SCHEMA: Schema = {
  kind: { k: 'e', label: '分版类型', vals: Object.keys(KINDS) },
  place: { k: 's', label: '地名', max: 24 },
  posts: {
    k: 'l',
    label: '本地帖',
    min: 1,
    max: 12,
    of: {
      id: { k: 's', label: '编号', max: 10 },
      author: { k: 's', label: '发帖人', max: 20 },
      day: { k: 'd', label: '发帖日期' },
      tag: { k: 'e', label: '帖子标签', vals: Object.keys(POST_TAGS) },
      text: { k: 's', label: '内容', max: 200 },
    },
  },
  recs: {
    k: 'l',
    label: '推荐榜',
    min: 1,
    max: 12,
    of: {
      id: { k: 's', label: '编号', max: 10 },
      name: { k: 's', label: '名称', max: 30 },
      cat: { k: 'e', label: '推荐类别', vals: Object.keys(REC_CATS) },
      note: { k: 's', label: '推荐理由', max: 100 },
      votes: { k: 'i', label: '基础票数', lo: 0, hi: 99999 },
    },
  },
};
export const HOME_KEY = 'ck:local:home';
export const VOTE_KEY = (slug: string) => `ck:local:votes:${slug}`;
/** 地名必须带「虚构」二字：演示站的地点全部是编的，不对应任何真实城市或学校 */
export const isFictionalPlace = (p: string): boolean => p.includes('虚构');
/** 本地帖：按标签筛选（空 = 全部），最新的在前，同一天按编号排 */
export function filterPosts(posts: Post[], tag: string): Post[] {
  return posts
    .filter((p) => !tag || p.tag === tag)
    .sort((a, b) => (a.day !== b.day ? (a.day < b.day ? 1 : -1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
export type Ranked = Rec & { total: number; mine: boolean };
/** 推荐榜：总票数 = 基础票数 + 本机投的一票；按类别筛选（空 = 全部）；票数多的在前，同票按名称 */
export function rankRecs(recs: Rec[], cat: string, mine: ReadonlySet<string>): Ranked[] {
  return recs
    .filter((r) => !cat || r.cat === cat)
    .map((r) => ({ ...r, mine: mine.has(r.id), total: r.votes + (mine.has(r.id) ? 1 : 0) }))
    .sort((a, b) => b.total - a.total || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
/** 读出本机投过票的推荐编号：只保留 valid 里有的，去重 */
export function parseVotes(raw: unknown, valid: readonly string[]): string[] {
  return [...new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && valid.includes(x)) : [])];
}
/** 投票 / 取消投票（再点一次取消） */
export const toggleVote = (mine: readonly string[], id: string): string[] => (mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id]);
/** 「我的分版」：只认列表里存在的分版地址，否则当没设置 */
export const parseHome = (raw: unknown, slugs: readonly string[]): string => (typeof raw === 'string' && slugs.includes(raw) ? raw : '');

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (!isFictionalPlace(it.place)) bad('place', '示例地名必须带「虚构」二字，例如「青禾市（虚构）」');
    const pid = new Set<string>();
    it.posts.forEach((p, i) => {
      if (pid.has(p.id)) bad(`posts.${i}.id`, '帖子编号不能重复');
      pid.add(p.id);
    });
    const rid = new Set<string>();
    it.recs.forEach((r, i) => {
      if (rid.has(r.id)) bad(`recs.${i}.id`, '推荐编号不能重复');
      rid.add(r.id);
    });
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), kind: it.kind, place: it.place, posts: it.posts.length, recs: it.recs.length, latest: it.posts.reduce((a, p) => (p.day > a ? p.day : a), '') };
}
