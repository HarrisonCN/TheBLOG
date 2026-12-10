/**
 * L84 / v1.84.0 游戏组队（web = worker 同一份，纯函数）：组队帖的字段表（游戏、平台、段位、需要几人、已有几人、开始时间 + 时区、队伍说明与约定）、
 * 时区换算（按帖子写的时区把开始时间换成绝对时刻，再换成任何时区的钟点）、状态（招募中 / 已满员 / 开始时间一到自动关闭）。
 * 状态只由「现在的时间」推出来，不写进数据库，也没有计时器。示例游戏名和队伍全部虚构；不收集任何联系方式。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const PLATFORMS = { pc: '电脑', console: '主机', mobile: '手机' } as const;
export type Platform = keyof typeof PLATFORMS;
export const RANKS = { any: '不限段位', new: '新手', mid: '中段', high: '高段' } as const;
export type Rank = keyof typeof RANKS;
/** 允许的时区（IANA）和中文名；组队帖的开始时间按其中之一书写 */
export const ZONES = {
  'Asia/Shanghai': '北京时间',
  'Asia/Tokyo': '东京时间',
  'Europe/London': '伦敦时间',
  'Europe/Amsterdam': '阿姆斯特丹时间',
  'America/New_York': '纽约时间',
  'America/Los_Angeles': '洛杉矶时间',
  'Australia/Sydney': '悉尼时间',
} as const;
export type Zone = keyof typeof ZONES;

export interface Item extends BaseSummary {
  fictional: true;
  game: string;
  platform: Platform;
  rank: Rank;
  slots: number;
  joined: number;
  tz: Zone;
  startsAt: string;
  intro: string;
  rules?: string;
}
export interface Summary extends BaseSummary {
  game: string;
  platform: Platform;
  rank: Rank;
  slots: number;
  joined: number;
  tz: Zone;
  startsAt: string;
}
export const SCHEMA: Schema = {
  game: { k: 's', label: '游戏名（虚构）', max: 24 },
  platform: { k: 'e', label: '平台', vals: Object.keys(PLATFORMS) },
  rank: { k: 'e', label: '段位', vals: Object.keys(RANKS) },
  slots: { k: 'i', label: '队伍人数', lo: 2, hi: 10 },
  joined: { k: 'i', label: '已有人数', lo: 1, hi: 10 },
  tz: { k: 'e', label: '时区', vals: Object.keys(ZONES) },
  startsAt: { k: 'dt', label: '开始时间（该时区的钟点）' },
  intro: { k: 's', label: '队伍说明', max: 200 },
  rules: { k: 's', label: '队伍约定', max: 300, opt: true },
};

export type State = 'open' | 'full' | 'closed';
export const STATE_LABEL: Record<State, string> = { open: '招募中', full: '已满员', closed: '已结束' };

function parts(ms: number, tz: string): Record<string, number> {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms));
  const out: Record<string, number> = {};
  for (const x of p) if (x.type !== 'literal') out[x.type] = Number(x.value);
  return out;
}
/** 某个时刻该时区比 UTC 快几分钟 */
export function offsetMinutes(tz: string, ms: number): number {
  const g = parts(ms, tz);
  return (Date.UTC(g.year!, g.month! - 1, g.day!, g.hour!, g.minute!, g.second!) - Math.floor(ms / 1000) * 1000) / 60000;
}
/** 「该时区的钟点」→ 绝对时刻（毫秒）；写法不对给 null。夏令时切换处取转换后的偏移 */
export function toInstant(dt: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dt);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  if (new Date(guess).getUTCDate() !== d) return null;
  try {
    const off = offsetMinutes(tz, guess);
    let ms = guess - off * 60000;
    const off2 = offsetMinutes(tz, ms);
    if (off2 !== off) ms = guess - off2 * 60000;
    return ms;
  } catch {
    return null;
  }
}
/** 绝对时刻在某个时区的写法：「12月20日 21:00」 */
export function formatIn(ms: number, tz: string): string {
  const g = parts(ms, tz);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${g.month}月${g.day}日 ${two(g.hour!)}:${two(g.minute!)}`;
}
/** 帖子自己的写法：「12月20日 21:00（北京时间）」；时间不合法给空串 */
export function startLine(it: Pick<Summary, 'startsAt' | 'tz'>): string {
  const ms = toInstant(it.startsAt, it.tz);
  return ms === null ? '' : `${formatIn(ms, it.tz)}（${ZONES[it.tz] ?? it.tz}）`;
}
/** 读者本地的写法：「12月20日 14:00（Europe/Amsterdam）」 */
export function localLine(it: Pick<Summary, 'startsAt' | 'tz'>, readerTz: string): string {
  const ms = toInstant(it.startsAt, it.tz);
  return ms === null ? '' : `${formatIn(ms, readerTz)}（${readerTz}）`;
}
export const seatsLeft = (it: Pick<Summary, 'slots' | 'joined'>): number => Math.max(0, it.slots - it.joined);
/** 状态：开始时间一到就自动关闭；没到时人满了是已满员，否则招募中 */
export function stateOf(it: Pick<Summary, 'startsAt' | 'tz' | 'slots' | 'joined'>, nowMs: number): State {
  const at = toInstant(it.startsAt, it.tz);
  if (at === null || nowMs >= at) return 'closed';
  return seatsLeft(it) === 0 ? 'full' : 'open';
}
/** 「招募中 · 还差 2 人」「已满员」「已结束」 */
export function stateLabel(it: Pick<Summary, 'startsAt' | 'tz' | 'slots' | 'joined'>, nowMs: number): string {
  const s = stateOf(it, nowMs);
  return s === 'open' ? `${STATE_LABEL.open} · 还差 ${seatsLeft(it)} 人` : STATE_LABEL[s];
}
/** 离开始还有多久：「3 天 2 小时」「45 分钟」；已开始给空串 */
export function untilLabel(it: Pick<Summary, 'startsAt' | 'tz'>, nowMs: number): string {
  const at = toInstant(it.startsAt, it.tz);
  if (at === null || at <= nowMs) return '';
  const min = Math.ceil((at - nowMs) / 60000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d) return `${d} 天${h ? ` ${h} 小时` : ''}`;
  if (h) return `${h} 小时${m ? ` ${m} 分钟` : ''}`;
  return `${m} 分钟`;
}
/** 页面上的游戏名（出现多的在前，一样多按首次出现） */
export function allGames(list: readonly { game: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.game, (n.get(x.game) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (typeof it.joined === 'number' && typeof it.slots === 'number' && it.joined > it.slots) bad('joined', '已有人数不能超过队伍人数');
    if (typeof it.startsAt === 'string' && typeof it.tz === 'string' && toInstant(it.startsAt, it.tz) === null) bad('startsAt', '开始时间不是一个真实存在的钟点');
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), game: it.game, platform: it.platform, rank: it.rank, slots: it.slots, joined: it.joined, tz: it.tz, startsAt: it.startsAt };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';
