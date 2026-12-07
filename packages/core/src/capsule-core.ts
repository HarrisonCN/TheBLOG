/**
 * L79 / v1.79.0 时间胶囊（web = worker 同一份，纯函数）：写给未来的信的字段表（开启日期、按哪个时区开启、封面一句话、正文）、
 * 到期前后的公开视图（没到开启时间，正文不出服务端，只留封面）、开启时刻与剩余天数、给日历用的 .ics 提醒。
 * 时区只用固定偏移（北京时间 UTC+8、UTC、东京时间 UTC+9，都没有夏令时）。示例全部虚构：演示站只收录虚构内容。没有网络请求，没有计时器。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const ZONES = { cn: { label: '北京时间（UTC+8）', offset: 8 }, utc: { label: '协调世界时（UTC）', offset: 0 }, jp: { label: '东京时间（UTC+9）', offset: 9 } } as const;
export type Zone = keyof typeof ZONES;
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  opens: string;
  zone: Zone;
  cover: string;
  letter: string;
  /** 只在公开接口里出现：true = 还没到开启时间，letter 已被清空 */
  sealed?: boolean;
}
export interface Summary extends BaseSummary {
  author: string;
  opens: string;
  zone: Zone;
  cover: string;
  sealed: boolean;
}
export const SCHEMA: Schema = {
  author: { k: 's', label: '写信人', max: 20 },
  opens: { k: 'd', label: '开启日期' },
  zone: { k: 'e', label: '开启时区', vals: Object.keys(ZONES) },
  cover: { k: 's', label: '封面一句话', max: 40 },
  letter: { k: 's', label: '信的正文', max: 600 },
};
const DAY_MS = 86_400_000;
/** 是不是日历上真实存在的一天（2027-02-30、2026-13-40 都不是） */
export const isRealDay = (d: string): boolean => {
  const ms = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === d;
};

/** 开启的那一刻（毫秒）：开启日期当天 0 点，按所选时区算 */
export const opensAt = (opens: string, zone: Zone): number => Date.parse(`${opens}T00:00:00Z`) - ZONES[zone].offset * 3_600_000;
/** 到了开启时刻就算开启（0 点整即开） */
export const isOpen = (opens: string, zone: Zone, nowMs: number): boolean => nowMs >= opensAt(opens, zone);
/** 还剩几天开启（不足一天算一天）；已经开启是 0 */
export const daysLeft = (opens: string, zone: Zone, nowMs: number): number => Math.max(0, Math.ceil((opensAt(opens, zone) - nowMs) / DAY_MS));
/** 「2027-06-20 0 点（北京时间）」 */
export const opensLabel = (opens: string, zone: Zone): string => `${opens} 0 点（${ZONES[zone].label.replace(/（.*）/, '')}）`;
/** 公开视图：开启了就是全文；没开启，正文清空，只留封面（letter 不出服务端） */
export function publicItem(it: Item, nowMs: number): Item {
  const open = isOpen(it.opens, it.zone, nowMs);
  return open ? { ...it, sealed: false } : { ...it, letter: '', sealed: true };
}

const icsEscape = (s: string): string => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymd = (d: string): string => d.replace(/-/g, '');
const stamp = (ms: number): string => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
/** 给日历用的提醒（整天事件，开启日期当天）；不包含信的正文 */
export function buildIcs(it: Pick<Item, 'slug' | 'title' | 'opens' | 'zone'>, pageUrl: string, nowMs: number): string {
  const next = new Date(Date.parse(`${it.opens}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TheBLOG//capsule//ZH',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:capsule-${it.slug}@theblog`,
    `DTSTAMP:${stamp(nowMs)}`,
    `DTSTART;VALUE=DATE:${ymd(it.opens)}`,
    `DTEND;VALUE=DATE:${ymd(next)}`,
    `SUMMARY:${icsEscape(`时间胶囊开启：${it.title}`)}`,
    `DESCRIPTION:${icsEscape(`${opensLabel(it.opens, it.zone)}开启，去读这封信。`)}`,
    `URL:${pageUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (!isRealDay(it.opens)) bad('opens', '开启日期不是有效日期');
    else if (it.opens <= it.date) bad('opens', '开启日期必须晚于写信日期');
  });
}
export function summarize(it: Item, nowMs: number): Summary {
  return { ...baseSummary(it), author: it.author, opens: it.opens, zone: it.zone, cover: it.cover, sealed: !isOpen(it.opens, it.zone, nowMs) };
}
