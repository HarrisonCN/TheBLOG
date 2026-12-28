/**
 * L80 / v1.80.0 社区导航（web = worker 同一份，纯函数）：导览路线的字段表（兴趣方向、预计用时、依次逛的栏目）、
 * 1.67 之后新增栏目的一览（取自 content-sections：版本号连续、每个都有页面入口）、按兴趣排序路线、本机选的兴趣的读出。
 * 路线里的每一站必须是站内已登记的栏目入口（content-sections 的 path）。示例全部虚构。没有网络请求，没有计时器。
 */
import { CONTENT_SECTIONS } from './content-sections';
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const INTERESTS = { social: '认识人', write: '写作与表达', life: '生活与好物', learn: '学习与知识', play: '有趣的小东西' } as const;
export type Interest = keyof typeof INTERESTS;
export interface Stop {
  id: string;
  path: string;
  why: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  interest: Interest;
  minutes: number;
  stops: Stop[];
}
export interface Summary extends BaseSummary {
  interest: Interest;
  minutes: number;
  stops: number;
  first: string;
}
export const SCHEMA: Schema = {
  interest: { k: 'e', label: '兴趣方向', vals: Object.keys(INTERESTS) },
  minutes: { k: 'i', label: '预计用时（分钟）', lo: 5, hi: 120 },
  stops: {
    k: 'l',
    label: '路线站点',
    min: 3,
    max: 8,
    of: {
      id: { k: 's', label: '编号', max: 10 },
      path: { k: 's', label: '栏目入口', max: 40 },
      why: { k: 's', label: '推荐理由', max: 80 },
    },
  },
};
export const INTEREST_KEY = 'ck:explore:interests';
/** 本次导航收录的起点版本：1.67 起每个版本新增一个内容栏目 */
export const FIRST_NEW = '1.67';

/** 站内已登记的栏目入口（内容栏目列表页的路径） */
export const SECTION_PATHS: readonly string[] = CONTENT_SECTIONS.map((s) => s.path);
export const sectionOfPath = (path: string) => CONTENT_SECTIONS.find((s) => s.path === path);
export const labelOf = (path: string): string => sectionOfPath(path)?.label ?? path;
const vnum = (v: string): number => {
  const [a, b] = v.split('.');
  return Number(a) * 1000 + Number(b);
};
export interface NewSection {
  key: string;
  label: string;
  path: string;
  since: string;
}
/** 从某个版本起新增的内容栏目，按版本从早到晚 */
export function newSections(from: string = FIRST_NEW, list: readonly { key: string; label: string; path: string; since: string }[] = CONTENT_SECTIONS): NewSection[] {
  return list
    .filter((s) => vnum(s.since) >= vnum(from))
    .map((s) => ({ key: s.key, label: s.label, path: s.path, since: s.since }))
    .sort((a, b) => vnum(a.since) - vnum(b.since));
}
/** 1.82：没有新增栏目的版本（改进已有栏目），版本连续检查时不算缺口；每一项都要写明原因 */
export const NO_SECTION_RELEASES: Readonly<Record<string, string>> = { '1.81': '粒子成员卡片，改进的是成员主页', '1.91': '节日卡片边框与节日勋章，改进的是首页卡片和好朋友', '1.92': 'Claude 连接器（MCP OAuth），改进的是 MCP 接口', '1.93': 'Motionary 18 全站动效，改进的是全站页面', '1.94': '内置节日日历与选举见证者勋章，改进的是节日边框和好朋友', '1.95': '账号安全修补，改进的是评论、验证码和留言板', '1.110': '为你推荐（/for-you/）个性化推荐页，聚合已有栏目', '1.111': '没有发布这个版本号（1.110 之后直接是 1.112）', '1.112': '新版本自动生成开发日志草稿，改进的是开发日志', '1.113': '作品展示，改进的是开源项目页' };
/** 版本是否连续：每个版本恰好新增一个栏目、没有缺口和重复（返回缺的 / 重复的版本，都空才算连续）；skip 里登记的版本不算缺口 */
export function versionGaps(list: readonly { since: string }[], skip: readonly string[] = []): { missing: string[]; duplicated: string[] } {
  const vs = list.map((s) => vnum(s.since)).sort((a, b) => a - b);
  const missing: string[] = [];
  const duplicated: string[] = [];
  for (let i = 1; i < vs.length; i++) {
    if (vs[i] === vs[i - 1]) duplicated.push(`1.${vs[i]! % 1000}`);
    for (let v = vs[i - 1]! + 1; v < vs[i]!; v++) if (!skip.includes(`1.${v % 1000}`)) missing.push(`1.${v % 1000}`);
  }
  return { missing, duplicated };
}
/** 读出本机选的兴趣：只留合法方向，去重 */
export function parseInterests(raw: unknown): Interest[] {
  const ok = Array.isArray(raw) ? raw.filter((x): x is Interest => typeof x === 'string' && x in INTERESTS) : [];
  return [...new Set(ok)];
}
export const toggleInterest = (cur: readonly Interest[], k: Interest): Interest[] => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]);
/** 按兴趣排路线：选中的方向在前，其余保持原顺序（稳定）；没选兴趣就原样 */
export function rankRoutes<T extends { interest: Interest }>(list: readonly T[], mine: readonly Interest[]): T[] {
  if (!mine.length) return [...list];
  const hit = list.filter((r) => mine.includes(r.interest));
  return [...hit, ...list.filter((r) => !mine.includes(r.interest))];
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    const ids = new Set<string>();
    const paths = new Set<string>();
    it.stops.forEach((s, i) => {
      if (ids.has(s.id)) bad(`stops.${i}.id`, '站点编号不能重复');
      ids.add(s.id);
      if (!SECTION_PATHS.includes(s.path)) bad(`stops.${i}.path`, '必须是站内已登记的栏目入口，例如 /habits/');
      else if (paths.has(s.path)) bad(`stops.${i}.path`, '同一条路线里栏目入口不能重复');
      paths.add(s.path);
    });
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), interest: it.interest, minutes: it.minutes, stops: it.stops.length, first: labelOf(it.stops[0]?.path ?? '') };
}
