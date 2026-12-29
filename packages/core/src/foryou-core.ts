/**
 * L110 / v1.110.0 为你推荐（纯函数，web 与测试共用；没有数据库、没有网络）：
 * 每个内容栏目归到一个兴趣方向（和 /explore/ 的兴趣一致，测试要求全部栏目都有归属），
 * 「今日为你推荐」按日期稳定挑选：先看你选的兴趣、再看还没逛过的栏目，同一天同一份设置结果不变。
 * 只读本机的 ck:explore:interests 和 ck:foryou:seen，坏数据会被丢掉。
 */
import { CONTENT_SECTIONS } from './content-sections';
import { INTEREST_KEY, INTERESTS, parseInterests, type Interest } from './explore-core';

export { INTEREST_KEY, INTERESTS, parseInterests };
export type { Interest };
export const SEEN_KEY = 'ck:foryou:seen';
export const MAX_SEEN = 80;

export const SECTION_INTEREST: Readonly<Record<string, Interest>> = {
  magazine: 'learn', av: 'play', hall: 'play', glossary: 'learn', retouch: 'learn', checklist: 'learn', calendar: 'life', course: 'learn', critique: 'social', walk: 'life',
  color: 'learn', interview: 'social', challenge: 'play', film: 'play', composition: 'learn', call: 'social', behind: 'write', portfolio: 'write',
  circles: 'social', qa: 'social', polls: 'play', activity: 'social', relay: 'write', meetups: 'social', bookclub: 'learn', threads: 'social',
  profiles: 'social', weekly: 'write', bookmarks: 'learn', treehole: 'write', swap: 'life', life: 'life', guidelines: 'social', habits: 'life', wiki: 'learn', local: 'life',
  prompts: 'write', lists: 'life', capsule: 'write', explore: 'social', penpals: 'write', watchlog: 'play', squads: 'play', wishes: 'life', study: 'learn', quiz: 'play',
  debate: 'write', welcome: 'social', year: 'write', bookdrift: 'learn', shopnotes: 'life', retro: 'write', howto: 'learn', milestones: 'life', studybuddy: 'learn',
  playlists: 'play', trips: 'life', fitness: 'life', pets: 'life', poems: 'write', volunteer: 'social', careers: 'learn', pickup: 'play', snippets: 'learn', til: 'learn', uses: 'learn', postmortems: 'learn', goodfirst: 'social', papers: 'learn',
};

export interface Pick {
  key: string;
  label: string;
  path: string;
  since: string;
  interest: Interest;
}
export const allPicks = (): Pick[] => CONTENT_SECTIONS.map((s) => ({ key: s.key, label: s.label, path: s.path, since: s.since, interest: SECTION_INTEREST[s.key] ?? 'play' }));
export const picksOf = (interest: Interest): Pick[] => allPicks().filter((p) => p.interest === interest);

/** 本地日期 YYYY-MM-DD */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
};
export function parseSeen(raw: unknown): string[] {
  const ok = new Set(CONTENT_SECTIONS.map((s) => s.key as string));
  return Array.isArray(raw) ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && ok.has(x)))].slice(-MAX_SEEN) : [];
}
export const markSeen = (seen: readonly string[], key: string): string[] => parseSeen([...seen.filter((k) => k !== key), key]);

/** 今日推荐：兴趣相符的优先，没逛过的优先，同组内按「日期 + 栏目」稳定打散；不会重复 */
export function recommend(mine: readonly Interest[], seen: readonly string[], day: string, n = 3): Pick[] {
  const score = (p: Pick) => (mine.includes(p.interest) ? 0 : 2) + (seen.includes(p.key) ? 1 : 0);
  return allPicks()
    .map((p) => ({ p, s: score(p), h: hash(`${day}|${p.key}`) }))
    .sort((a, b) => a.s - b.s || a.h - b.h || a.p.key.localeCompare(b.p.key))
    .slice(0, Math.max(0, n))
    .map((x) => x.p);
}
/** 最近上线的 n 个栏目（版本从新到旧） */
export const latestPicks = (n = 6): Pick[] => allPicks().sort((a, b) => Number(b.since.split('.')[1]) - Number(a.since.split('.')[1])).slice(0, n);
