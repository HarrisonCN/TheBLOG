/**
 * L91 节日日历：公历 / 农历日期、节日边框（卡片特效）与节日勋章的共用规则。
 * Worker（发勋章、解析 /api/festivals）、演示 mock 与前端都用这一份；首屏不直接导入它（农历表只在 Worker 和懒加载块里）。
 *
 * 日期写法（festivals[].date）：
 *   MM-DD        每年的公历日期，例如 12-24
 *   YYYY-MM-DD   只在那一年，例如 2027-02-06
 *   LMM-DD       每年的农历日期，例如 L01-01（春节）、L08-15（中秋）；
 *                L12-30 在只有 29 天的腊月自动取最后一天（除夕）。闰月不算。
 */

/** 卡片边框样式（与横幅 theme 分开：横幅来自 Motionary 只有 4 种，边框可以更细）。 */
export const FESTIVAL_FRAMES = ['xmas', 'lunar', 'moon', 'love', 'halloween', 'fireworks'] as const;
export type FestivalFrame = (typeof FESTIVAL_FRAMES)[number];
export const FESTIVAL_THEMES = ['lunar', 'xmas', 'halloween', 'fireworks'] as const;
export type FestivalTheme = (typeof FESTIVAL_THEMES)[number];

export interface FestivalLike {
  id: string;
  name: string;
  date: string;
  days: number;
  theme: FestivalTheme;
  message?: string;
  /** 卡片边框；不填 = 按 theme */
  frame?: FestivalFrame;
  /** 节日期间登录是否发勋章；不填 = 发 */
  badge?: boolean;
  /** 服务端按今天解析出的开始日期（YYYY-MM-DD，去年 / 今年 / 明年各一个）；前端据此判断，不用自己算农历 */
  occurrences?: string[];
}

/** 节日勋章（永久保存：节日改名或被删除后勋章仍按领取时的样子显示）。 */
export interface FestivalBadge {
  festivalId: string;
  name: string;
  year: number;
  frame: FestivalFrame;
  grantedAt: string;
}

export const DATE_RE = /^(?:\d{4}-)?\d{2}-\d{2}$|^L\d{2}-\d{2}$/;

// ---------------------------------------------------------------- 农历（2000–2100）
// 每年一个十六进制数（香港天文台数据，与常见的 1900–2100 农历表同源）：
// 第 0–3 位 = 闰几月（0 没有闰月），第 4–15 位 = 正月…腊月是否大月（30 天，最高位是正月），第 16 位 = 闰月是否大月。
const LUNAR_TABLE = (
  'c960,d954,d4a0,da50,7552,56a0,abb7,25d0,92d0,cab5,' +
  'a950,b4a0,baa4,ad50,55d9,4ba0,a5b0,15176,52b0,a930,' +
  '7954,6aa0,ad50,5b52,4b60,a6e6,a4e0,d260,ea65,d530,' +
  '5aa0,76a3,96d0,4afb,4ad0,a4d0,1d0b6,d250,d520,dd45,' +
  'b5a0,56d0,55b2,49b0,a577,a4b0,aa50,1b255,6d20,ada0,' +
  '14b63,9370,49f8,4970,64b0,168a6,ea50,6b20,1a6c4,aae0,' +
  '92e0,d2e3,c960,d557,d4a0,da50,5d55,56a0,a6d0,55d4,' +
  '52d0,a9b8,a950,b4a0,b6a6,ad50,55a0,aba4,a5b0,52b0,' +
  'b273,6930,7337,6aa0,ad50,14b55,4b60,a570,54e4,d160,' +
  'e968,d520,daa0,16aa6,56d0,4ae0,a9d4,a4d0,d150,f252,' +
  'd520'
)
  .split(',')
  .map((h) => parseInt(h, 16));
const LUNAR_FIRST = 2000;
const LUNAR_LAST = LUNAR_FIRST + LUNAR_TABLE.length - 1;
/** 农历 2000 年正月初一 = 公历 2000-02-05（UTC 天数） */
const LUNAR_EPOCH = Date.UTC(2000, 1, 5) / 86_400_000;

const leapMonth = (info: number) => info & 0xf;
const monthDays = (info: number, m: number) => (info & (0x10000 >> m) ? 30 : 29);
const leapDays = (info: number) => (leapMonth(info) ? (info & 0x10000 ? 30 : 29) : 0);
function yearDays(info: number): number {
  let n = leapDays(info);
  for (let m = 1; m <= 12; m++) n += monthDays(info, m);
  return n;
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymdUtc = (dayNo: number) => {
  const d = new Date(dayNo * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

/** 农历某年某月某日（非闰月）对应的公历 YYYY-MM-DD；超出 2000–2100 返回 null。日子超过当月天数时取当月最后一天。 */
export function lunarToSolar(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || year < LUNAR_FIRST || year > LUNAR_LAST || month < 1 || month > 12 || day < 1 || day > 30) return null;
  let dayNo = LUNAR_EPOCH;
  for (let y = LUNAR_FIRST; y < year; y++) dayNo += yearDays(LUNAR_TABLE[y - LUNAR_FIRST]!);
  const info = LUNAR_TABLE[year - LUNAR_FIRST]!;
  const leap = leapMonth(info);
  for (let m = 1; m < month; m++) {
    dayNo += monthDays(info, m);
    if (m === leap) dayNo += leapDays(info);
  }
  return ymdUtc(dayNo + Math.min(day, monthDays(info, month)) - 1);
}

// ---------------------------------------------------------------- 日期
/** 某个节日在公历 y 年（农历节日 = 农历 y 年）的开始日期；格式不对或超出范围返回 null。 */
export function festivalStart(date: string, y: number): string | null {
  let m: RegExpExecArray | null;
  if ((m = /^L(\d{2})-(\d{2})$/.exec(date))) return lunarToSolar(y, Number(m[1]), Number(m[2]));
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date))) return Number(m[1]) === y && validMd(Number(m[2]), Number(m[3])) ? date : null;
  if ((m = /^(\d{2})-(\d{2})$/.exec(date))) {
    if (!validMd(Number(m[1]), Number(m[2]))) return null;
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return `${y}-${date === '02-29' && !leap ? '02-28' : date}`; // 2 月 29 日的节日在平年落到 28 日
  }
  return null;
}
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const validMd = (m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= MONTH_DAYS[m - 1]!;

/** 日期是否合法（农历日期要能落在 2000–2100 里）。 */
export function validFestivalDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  if (date.startsWith('L')) return festivalStart(date, 2030) !== null;
  const md = date.length === 10 ? date.slice(5) : date;
  return validMd(Number(md.slice(0, 2)), Number(md.slice(3)));
}

/** 去年 / 今年 / 明年的开始日期（只在那一年的节日只有一个）。 */
export function occurrencesAround(date: string, year: number): string[] {
  const fixed = /^(\d{4})-\d{2}-\d{2}$/.exec(date);
  if (fixed) return [date];
  return [year - 1, year, year + 1].map((y) => festivalStart(date, y)).filter((s): s is string => !!s);
}

const addDays = (ymd: string, n: number) => ymdUtc(Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10))) / 86_400_000 + n);

/** today（YYYY-MM-DD）落在哪次节日里：返回那次的开始日期，不在节日里返回 null。 */
export function occurrenceOn(f: Pick<FestivalLike, 'date' | 'days' | 'occurrences'>, today: string): string | null {
  const starts = f.occurrences?.length ? f.occurrences : occurrencesAround(f.date, Number(today.slice(0, 4)));
  for (const s of starts) if (today >= s && today < addDays(s, Math.max(1, f.days || 1))) return s;
  return null;
}

/** 今天的节日（列表里第一个命中的）和它这次的开始日期。 */
export function activeOn<T extends FestivalLike>(list: readonly T[], today: string): { festival: T; start: string } | null {
  for (const f of list) {
    const start = occurrenceOn(f, today);
    if (start) return { festival: f, start };
  }
  return null;
}

/** 给公开接口用：每个节日附上去年 / 今年 / 明年的开始日期，前端不用带农历表。 */
export function withOccurrences<T extends FestivalLike>(list: readonly T[], today: string): T[] {
  const y = Number(today.slice(0, 4));
  return list.map((f) => ({ ...f, occurrences: occurrencesAround(f.date, y) }));
}

/** 某个时区里的今天（YYYY-MM-DD）。时区无效时退回 Asia/Shanghai。 */
export function todayIn(timeZone: string | undefined, now = new Date()): string {
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  try {
    return fmt(timeZone || 'Asia/Shanghai');
  } catch {
    return fmt('Asia/Shanghai');
  }
}

export function frameOf(f: Pick<FestivalLike, 'frame' | 'theme'>): FestivalFrame {
  if (f.frame && (FESTIVAL_FRAMES as readonly string[]).includes(f.frame)) return f.frame;
  return f.theme === 'lunar' ? 'lunar' : f.theme === 'xmas' ? 'xmas' : f.theme === 'halloween' ? 'halloween' : 'fireworks';
}

/** 勋章年份：农历节日按农历年（春节 2027 = 2027），跨年的公历节日按开始那年。 */
export const badgeYear = (start: string) => Number(start.slice(0, 4));

/** 内置节日日历（新装站点的种子数据；站长可以在后台改）。 */
export const DEFAULT_FESTIVALS: FestivalLike[] = [
  { id: 'new-year', name: '元旦', date: '01-01', days: 1, theme: 'fireworks', message: '新年快乐！' },
  { id: 'valentine', name: '情人节', date: '02-14', days: 1, theme: 'fireworks', frame: 'love', message: '情人节快乐' },
  { id: 'spring', name: '春节', date: 'L12-30', days: 8, theme: 'lunar', message: '新春快乐，万事顺意' },
  { id: 'lantern', name: '元宵节', date: 'L01-15', days: 1, theme: 'lunar', frame: 'moon', message: '元宵节快乐' },
  { id: 'labour', name: '劳动节', date: '05-01', days: 5, theme: 'fireworks', message: '劳动节快乐，好好休息' },
  { id: 'dragon-boat', name: '端午节', date: 'L05-05', days: 1, theme: 'lunar', message: '端午安康' },
  { id: 'qixi', name: '七夕', date: 'L07-07', days: 1, theme: 'lunar', frame: 'love', message: '七夕快乐' },
  { id: 'mid-autumn', name: '中秋节', date: 'L08-15', days: 3, theme: 'lunar', frame: 'moon', message: '中秋快乐，月圆人团圆' },
  { id: 'national', name: '国庆节', date: '10-01', days: 7, theme: 'fireworks', message: '国庆快乐' },
  { id: 'halloween', name: '万圣节', date: '10-31', days: 1, theme: 'halloween', message: 'Happy Halloween' },
  { id: 'christmas', name: '圣诞节', date: '12-24', days: 3, theme: 'xmas', message: '圣诞快乐' },
];

/** 此刻地球上所有人可能看到的日期（UTC-12 到 UTC+14）：发勋章时只要节日在其中任一天，就不算本地改时钟作弊。 */
export function datesOnEarth(now = new Date()): string[] {
  return [...new Set([todayIn('Etc/GMT+12', now), todayIn('UTC', now), todayIn('Etc/GMT-14', now)])];
}

/** 此刻（按 datesOnEarth）正在过、且发勋章的节日。 */
export function badgeFestivalNow<T extends FestivalLike>(list: readonly T[], now = new Date()): { festival: T; start: string } | null {
  const eligible = list.filter((f) => f.badge !== false);
  for (const d of datesOnEarth(now)) {
    const hit = activeOn(eligible, d);
    if (hit) return hit;
  }
  return null;
}
