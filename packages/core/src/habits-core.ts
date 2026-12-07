/**
 * L74 / v1.74.0 习惯打卡（web = worker 逐字相同，纯函数）：公开打卡挑战的字段表（开始日、天数 7–100、补卡次数与可补天数、参与者的打卡日期）、
 * Asia/Shanghai 日界的「今天」、连续天数、本机打卡与补卡规则、参与者排行。
 * 校验用 content-kit 的字段表；演示站只收录虚构内容（fictional 必须为 true）。没有计时器，也没有网络请求。
 */
import { baseSummary, DATE_RE, pct, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export interface Member {
  name: string;
  dates: string[];
}
export interface Item extends BaseSummary {
  fictional: true;
  start: string;
  days: number;
  rule: string;
  makeupLimit: number;
  makeupWindow: number;
  tips: string[];
  members: Member[];
}
export interface Summary extends BaseSummary {
  start: string;
  days: number;
  members: number;
  makeupLimit: number;
}
export const SCHEMA: Schema = {
  start: { k: 'd', label: '开始日' },
  days: { k: 'i', label: '挑战天数', lo: 7, hi: 100 },
  rule: { k: 's', label: '每日要求', max: 120 },
  makeupLimit: { k: 'i', label: '补卡次数', lo: 0, hi: 5 },
  makeupWindow: { k: 'i', label: '可补天数', lo: 0, hi: 3 },
  tips: { k: 'p', label: '小贴士', min: 1, max: 5, len: 160 },
  members: {
    k: 'l',
    label: '参与者',
    min: 1,
    max: 12,
    of: { name: { k: 's', label: '昵称', max: 20 }, dates: { k: 't', label: '打卡日期', max: 100, len: 10 } },
  },
};
/** 本机保存的打卡记录：days = 已打卡的日子，makeups = 其中靠补卡完成的日子（makeups ⊆ days） */
export interface Rec {
  days: string[];
  makeups: string[];
}
export interface Cfg {
  start: string;
  days: number;
  makeupLimit: number;
  makeupWindow: number;
}
export const HABIT_KEY = (slug: string) => `ck:habits:${slug}`;
const DAY_MS = 86400000;
const t = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** 严格的 YYYY-MM-DD（含闰年、月底校验） */
export const validDay = (d: unknown): d is string => typeof d === 'string' && DATE_RE.test(d) && fmt(t(d)) === d;
/** 此刻在 Asia/Shanghai（UTC+8，没有夏令时）的日期 */
export const shDay = (now: Date): string => fmt(now.getTime() + 8 * 3600000);
export const addDays = (d: string, n: number): string => fmt(t(d) + n * DAY_MS);
/** 距离 start 的天数（start 当天 = 0） */
export const offset = (start: string, d: string): number => Math.round((t(d) - t(start)) / DAY_MS);
export const endDay = (c: Pick<Cfg, 'start' | 'days'>): string => addDays(c.start, c.days - 1);
/** 挑战阶段：未开始 / 进行中（n = 第几天）/ 已结束 */
export function stage(c: Pick<Cfg, 'start' | 'days'>, today: string): { s: 'before' | 'on' | 'after'; n: number } {
  const o = offset(c.start, today);
  return o < 0 ? { s: 'before', n: 0 } : o >= c.days ? { s: 'after', n: c.days } : { s: 'on', n: o + 1 };
}
/** 最长连续天数 */
export function longest(dates: string[]): number {
  const s = [...new Set(dates.filter(validDay))].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < s.length; i++) {
    run = i > 0 && offset(s[i - 1]!, s[i]!) === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}
/** 当前连续天数：今天已打卡从今天往回数；今天还没打卡则从昨天往回数（今天还有机会，不算断） */
export function current(dates: string[], today: string): number {
  const set = new Set(dates.filter(validDay));
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
/** 读出本机记录：丢掉格式不对、不在挑战期内、晚于今天的日子；makeups 只保留 days 里有的 */
export function parseRec(raw: unknown, c: Cfg, today: string): Rec {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const ok = (d: unknown): d is string => validDay(d) && d >= c.start && d <= endDay(c) && d <= today;
  const days = [...new Set(Array.isArray(o.days) ? o.days.filter(ok) : [])].sort();
  const makeups = [...new Set(Array.isArray(o.makeups) ? o.makeups.filter((d): d is string => ok(d) && days.includes(d)) : [])].sort();
  return { days, makeups };
}
/** 今天打卡：只能在挑战期内；已打过则原样返回 */
export function checkIn(r: Rec, c: Cfg, today: string): { rec: Rec; error?: string } {
  const st = stage(c, today);
  if (st.s === 'before') return { rec: r, error: '挑战还没开始' };
  if (st.s === 'after') return { rec: r, error: '挑战已经结束' };
  if (r.days.includes(today)) return { rec: r, error: '今天已经打过卡了' };
  return { rec: { days: [...r.days, today].sort(), makeups: r.makeups } };
}
/** 还能补卡的次数 */
export const makeupsLeft = (r: Rec, c: Cfg): number => Math.max(0, c.makeupLimit - r.makeups.length);
/** 能补的日子：挑战期内、昨天起往回 makeupWindow 天、还没打卡；次数用完则为空 */
export function makeupOptions(r: Rec, c: Cfg, today: string): string[] {
  if (makeupsLeft(r, c) <= 0) return [];
  const out: string[] = [];
  for (let i = 1; i <= c.makeupWindow; i++) {
    const d = addDays(today, -i);
    if (d >= c.start && d <= endDay(c) && !r.days.includes(d)) out.push(d);
  }
  return out;
}
/** 补卡：只能补 makeupOptions 里的日子 */
export function makeUp(r: Rec, c: Cfg, today: string, target: string): { rec: Rec; error?: string } {
  if (c.makeupLimit <= 0) return { rec: r, error: '这个挑战不能补卡' };
  if (makeupsLeft(r, c) <= 0) return { rec: r, error: `补卡次数已用完（共 ${c.makeupLimit} 次）` };
  if (!validDay(target) || target < c.start || target > endDay(c)) return { rec: r, error: '这一天不在挑战期内' };
  if (target >= today) return { rec: r, error: '只能补今天以前的日子，今天请直接打卡' };
  if (offset(target, today) > c.makeupWindow) return { rec: r, error: `只能补最近 ${c.makeupWindow} 天` };
  if (r.days.includes(target)) return { rec: r, error: '这一天已经打过卡了' };
  return { rec: { days: [...r.days, target].sort(), makeups: [...r.makeups, target].sort() } };
}
/** 参与者排行：打卡天数多的在前，其次最长连续，再按昵称；rate = 打卡天数 / 挑战天数 */
export function standings(members: Member[], days: number): (Member & { total: number; best: number; rate: number })[] {
  return members
    .map((m) => ({ ...m, total: new Set(m.dates).size, best: longest(m.dates), rate: pct(new Set(m.dates).size, days) }))
    .sort((a, b) => b.total - a.total || b.best - a.best || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (!validDay(it.start)) bad('start', '开始日不是有效日期');
    if (it.makeupLimit > 0 && it.makeupWindow < 1) bad('makeupWindow', '允许补卡时，可补天数至少 1 天');
    if (it.makeupLimit === 0 && it.makeupWindow > 0) bad('makeupWindow', '不允许补卡时，可补天数必须是 0');
    if (it.makeupWindow > it.days) bad('makeupWindow', '可补天数不能超过挑战天数');
    const names = new Set<string>();
    const last = validDay(it.start) ? endDay(it) : '';
    it.members.forEach((m, i) => {
      if (names.has(m.name)) bad(`members.${i}.name`, '昵称不能重复');
      names.add(m.name);
      m.dates.forEach((d, j) => {
        if (!validDay(d)) bad(`members.${i}.dates.${j}`, '日期格式 YYYY-MM-DD');
        else if (last && (d < it.start || d > last)) bad(`members.${i}.dates.${j}`, '打卡日期必须在挑战期内');
      });
    });
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), start: it.start, days: it.days, members: it.members.length, makeupLimit: it.makeupLimit };
}
