/**
 * L91 节日日历：公历 / 农历日期、节日边框（卡片特效）与节日勋章的共用规则。
 * Worker（发勋章、解析 /api/festivals）、演示 mock 与前端都用这一份；首屏不直接导入它（农历表只在 Worker 和懒加载块里）。
 *
 * 日期写法（festivals[].date）：
 *   MM-DD        每年的公历日期，例如 12-24
 *   YYYY-MM-DD   只在那一年，例如 2027-02-06
 *   LMM-DD       每年的农历日期，例如 L01-01（春节）、L08-15（中秋）；
 *                L12-30 在只有 29 天的腊月自动取最后一天（除夕）。闰月不算。
 *   NMM-K-W      L94：每年 MM 月第 K 个星期 W（K = 1–5，L = 最后一个；W = 0 星期日 … 6 星期六），
 *                例如感恩节 N11-4-4、阵亡将士纪念日 N05-L-1、母亲节 N05-2-0
 *   S节气名      L94：每年的节气（北京时间），目前支持 S立春、S清明、S冬至（2000–2100）
 *   E            L94：美国联邦选举日（偶数年 11 月第一个星期一之后的星期二）
 *
 * L94 内置节日日历（BUILTIN_FESTIVALS）默认一直开着，站长自己写的节日排在前面、同 id 覆盖内置；
 * kind = 'witness' 的条目（如美国选举日）不出边框和横幅，只在当天登录时发一枚「见证者」勋章。
 */

/** 卡片边框样式（与横幅 theme 分开：横幅来自 Motionary 只有 4 种，边框可以更细）。 */
export const FESTIVAL_FRAMES = ['xmas', 'lunar', 'moon', 'love', 'halloween', 'fireworks', 'winter', 'harvest', 'solemn', 'spring', 'civic'] as const;
export type FestivalFrame = (typeof FESTIVAL_FRAMES)[number];
export const FESTIVAL_THEMES = ['lunar', 'xmas', 'halloween', 'fireworks'] as const;
export type FestivalTheme = (typeof FESTIVAL_THEMES)[number];
/** festival = 普通节日（边框 + 横幅 + 勋章）；witness = 见证者（只发勋章，不出边框和横幅） */
export const FESTIVAL_KINDS = ['festival', 'witness'] as const;
export type FestivalKind = (typeof FESTIVAL_KINDS)[number];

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
  /** L94 不填 = festival */
  kind?: FestivalKind;
  /** L94 横幅和勋章上的图标名（站点图标库里的名字）；不填按 id / theme */
  icon?: string;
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

export const SOLAR_TERMS = ['立春', '清明', '冬至'] as const;
export const DATE_RE = /^(?:\d{4}-)?\d{2}-\d{2}$|^L\d{2}-\d{2}$|^N\d{2}-[1-5L]-[0-6]$|^S(?:立春|清明|冬至)$|^E$/;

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
  if (!Number.isInteger(y)) return null;
  if ((m = /^N(\d{2})-([1-5L])-([0-6])$/.exec(date))) return nthWeekday(y, Number(m[1]), m[2]!, Number(m[3]));
  if ((m = /^S(.+)$/.exec(date))) return solarTerm(y, m[1]!);
  if (date === 'E') return electionDay(y);
  if ((m = /^L(\d{2})-(\d{2})$/.exec(date))) return lunarToSolar(y, Number(m[1]), Number(m[2]));
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date))) return Number(m[1]) === y && validMd(Number(m[2]), Number(m[3])) ? date : null;
  if ((m = /^(\d{2})-(\d{2})$/.exec(date))) {
    if (!validMd(Number(m[1]), Number(m[2]))) return null;
    return `${y}-${date === '02-29' && !isLeap(y) ? '02-28' : date}`; // 2 月 29 日的节日在平年落到 28 日
  }
  return null;
}
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y: number, m: number) => (m === 2 && !isLeap(y) ? 28 : MONTH_DAYS[m - 1]!);

/** y 年 m 月第 k 个星期 w（k = 'L' 取最后一个）；没有第 5 个时返回 null。 */
function nthWeekday(y: number, m: number, k: string, w: number): string | null {
  if (m < 1 || m > 12) return null;
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  let d: number;
  if (k === 'L') {
    const last = daysIn(y, m);
    d = last - ((new Date(Date.UTC(y, m - 1, last)).getUTCDay() - w + 7) % 7);
  } else {
    d = 1 + ((w - first + 7) % 7) + (Number(k) - 1) * 7;
    if (d > daysIn(y, m)) return null;
  }
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** 美国联邦选举日：偶数年 11 月第一个星期一之后的星期二（11 月 2–8 日之间）；奇数年没有。 */
export function electionDay(y: number): string | null {
  if (y % 2 !== 0) return null;
  const first = new Date(Date.UTC(y, 10, 1)).getUTCDay();
  return `${y}-11-${pad(2 + ((1 - first + 7) % 7))}`;
}
/** 选举年份的名字：能被 4 整除是大选（总统选举），其余偶数年是中期选举。 */
export const electionName = (y: number) => `${y} 美国${y % 4 === 0 ? '大选' : '中期选举'}`;

// 节气（北京时间）2000–2100：每年一位数字 = 日子减去下面的起始日（立春 2 月 3 日起、清明 4 月 4 日起、冬至 12 月 21 日起）。
// 按 Meeus 太阳视黄经公式逐年计算，再和公开的农历节气表逐年核对过（这三个节气 101 年全部一致）。
const TERMS: Record<string, [month: number, base: number, digits: string]> = {
  立春: [2, 3, '11111111111111111011101110111011101110111011101110011001100110011001100110011001100010001000100010001'],
  清明: [4, 4, '01110111001100110011001100110011001100110001000100010001000100010001000100000000000000000000000000001'],
  冬至: [12, 21, '01110111011101110111001100110011001100110011001100110011000100010001000100010001000100010000000000001'],
};
const TERM_FIRST = 2000;
function solarTerm(y: number, name: string): string | null {
  const t = TERMS[name];
  const digit = t?.[2][y - TERM_FIRST];
  return t && digit && y >= TERM_FIRST ? `${y}-${pad(t[0])}-${pad(t[1] + Number(digit))}` : null;
}
const validMd = (m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= MONTH_DAYS[m - 1]!;

/** 日期是否合法（农历日期要能落在 2000–2100 里）。 */
export function validFestivalDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  if (date === 'E' || date.startsWith('S')) return true;
  if (date.startsWith('N')) return festivalStart(date, 2030) !== null || festivalStart(date, 2031) !== null || festivalStart(date, 2032) !== null;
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

/** L94 内置节日日历：默认一直开着（站长可以在后台关掉整个日历或其中几个），站长自己写的节日排在它前面、同 id 覆盖它。 */
export const BUILTIN_FESTIVALS: FestivalLike[] = [
  // 中国传统节日
  { id: 'spring', name: '春节', date: 'L12-30', days: 8, theme: 'lunar', icon: 'envelope', message: '除夕到春节，新春快乐，万事顺意' },
  { id: 'lantern', name: '元宵节', date: 'L01-15', days: 1, theme: 'lunar', frame: 'moon', icon: 'lantern', message: '元宵节快乐，记得吃汤圆' },
  { id: 'longtaitou', name: '龙抬头', date: 'L02-02', days: 1, theme: 'lunar', frame: 'spring', icon: 'dragon', message: '二月二，龙抬头' },
  { id: 'dragon-boat', name: '端午节', date: 'L05-05', days: 1, theme: 'lunar', icon: 'dragon', message: '端午安康' },
  { id: 'qixi', name: '七夕', date: 'L07-07', days: 1, theme: 'lunar', frame: 'love', icon: 'sparkles', message: '七夕快乐' },
  { id: 'mid-autumn', name: '中秋节', date: 'L08-15', days: 3, theme: 'lunar', frame: 'moon', icon: 'mooncake', message: '中秋快乐，月圆人团圆' },
  { id: 'chongyang', name: '重阳节', date: 'L09-09', days: 1, theme: 'lunar', frame: 'harvest', icon: 'signpost', message: '重阳节，登高望远，也记得问候长辈' },
  { id: 'laba', name: '腊八节', date: 'L12-08', days: 1, theme: 'lunar', frame: 'winter', icon: 'flame', message: '腊八节，喝碗热乎的腊八粥' },
  { id: 'xiaonian', name: '小年', date: 'L12-23', days: 1, theme: 'lunar', icon: 'lantern', message: '小年到，年味近了' },
  // 节气
  { id: 'lichun', name: '立春', date: 'S立春', days: 1, theme: 'fireworks', frame: 'spring', icon: 'sun', message: '立春了，新的一年从这里开始' },
  { id: 'qingming', name: '清明', date: 'S清明', days: 1, theme: 'lunar', frame: 'solemn', icon: 'history', message: '' },
  { id: 'dongzhi', name: '冬至', date: 'S冬至', days: 1, theme: 'lunar', frame: 'winter', icon: 'moon', message: '冬至了，一年里最长的夜，吃顿热饺子' },
  // 公历与中国法定假日
  { id: 'new-year', name: '元旦', date: '01-01', days: 1, theme: 'fireworks', icon: 'firework', message: '新年快乐！' },
  { id: 'valentine', name: '情人节', date: '02-14', days: 1, theme: 'fireworks', frame: 'love', icon: 'heart', message: '情人节快乐' },
  { id: 'labour', name: '劳动节', date: '05-01', days: 5, theme: 'fireworks', icon: 'sun', message: '劳动节快乐，好好休息' },
  { id: 'national', name: '国庆节', date: '10-01', days: 7, theme: 'fireworks', icon: 'flag', message: '国庆快乐' },
  // 美国与西方节日
  { id: 'mlk-day', name: '马丁·路德·金纪念日', date: 'N01-3-1', days: 1, theme: 'fireworks', frame: 'solemn', icon: 'quote', message: '' },
  { id: 'presidents-day', name: '总统日', date: 'N02-3-1', days: 1, theme: 'fireworks', frame: 'solemn', icon: 'flag', message: '' },
  { id: 'mothers-day', name: '母亲节', date: 'N05-2-0', days: 1, theme: 'fireworks', frame: 'love', icon: 'heart', message: '母亲节快乐，记得给妈妈打个电话' },
  { id: 'memorial-day', name: '阵亡将士纪念日', date: 'N05-L-1', days: 1, theme: 'fireworks', frame: 'solemn', icon: 'flag', message: '' },
  { id: 'fathers-day', name: '父亲节', date: 'N06-3-0', days: 1, theme: 'fireworks', frame: 'love', icon: 'star', message: '父亲节快乐' },
  { id: 'independence-day', name: '美国独立日', date: '07-04', days: 1, theme: 'fireworks', icon: 'firework', message: '美国独立日快乐' },
  { id: 'us-labor-day', name: '美国劳动节', date: 'N09-1-1', days: 1, theme: 'fireworks', frame: 'harvest', icon: 'tool', message: '美国劳动节，好好休息' },
  { id: 'halloween', name: '万圣节', date: '10-31', days: 1, theme: 'halloween', icon: 'pumpkin', message: 'Happy Halloween' },
  { id: 'veterans-day', name: '退伍军人节', date: '11-11', days: 1, theme: 'fireworks', frame: 'solemn', icon: 'shield', message: '' },
  { id: 'thanksgiving', name: '感恩节', date: 'N11-4-4', days: 1, theme: 'fireworks', frame: 'harvest', icon: 'heart', message: '感恩节快乐，谢谢一路同行的人' },
  { id: 'christmas-eve', name: '平安夜', date: '12-24', days: 1, theme: 'xmas', icon: 'star', message: '平安夜，愿你今晚平安温暖' },
  { id: 'christmas', name: '圣诞节', date: '12-25', days: 2, theme: 'xmas', icon: 'tree', message: '圣诞快乐' },
  { id: 'new-years-eve', name: '跨年夜', date: '12-31', days: 1, theme: 'fireworks', icon: 'clock', message: '今晚跨年，一起倒数' },
  // 见证者（只发勋章）
  { id: 'us-election', name: '美国选举日', date: 'E', days: 1, theme: 'fireworks', frame: 'civic', icon: 'verified', kind: 'witness', message: '' },
];
/** 后台分组显示用。 */
export const BUILTIN_GROUPS: ReadonlyArray<readonly [label: string, ids: readonly string[]]> = [
  ['中国传统节日', ['spring', 'lantern', 'longtaitou', 'dragon-boat', 'qixi', 'mid-autumn', 'chongyang', 'laba', 'xiaonian']],
  ['节气', ['lichun', 'qingming', 'dongzhi']],
  ['公历与法定假日', ['new-year', 'valentine', 'labour', 'national']],
  ['美国与西方节日', ['mlk-day', 'presidents-day', 'mothers-day', 'memorial-day', 'fathers-day', 'independence-day', 'us-labor-day', 'halloween', 'veterans-day', 'thanksgiving', 'christmas-eve', 'christmas', 'new-years-eve']],
  ['见证者勋章', ['us-election']],
];
/** 旧名字（1.91 的「补全推荐节日」用过）。 */
export const DEFAULT_FESTIVALS = BUILTIN_FESTIVALS;

/** 内置日历的设置（存在 community_content 的 festival-calendar 里，不需要迁移）。 */
export interface FestivalCalendar {
  /** 是否启用内置日历；不填 = 启用 */
  builtin?: boolean;
  /** 关掉的内置节日 id */
  off?: string[];
  /** 指定一个选举日（YYYY-MM-DD），只在那一天发见证者勋章；不填 = 每次美国联邦选举日（偶数年 11 月） */
  electionDate?: string;
}

const baseId = (id: string) => id.replace(/-\d{4}$/, '');

/** 站点实际用的节日表 = 站长写的 + 没关掉的内置节日。
 * - 站长写的每年都过的节日（不是 YYYY-MM-DD）同 id / 同名替换内置的；只写了某一年的（如 1.0 种子里的 spring-2027）不替换，两个并存；
 * - 整表按持续天数从短到长排（同样长时站长写的在前）：几个节日撞在同一天时，横幅和边框用更具体的那个（平安夜先于 3 天的圣诞、中秋先于国庆）。 */
export function effectiveFestivals(custom: readonly FestivalLike[], cal: FestivalCalendar = {}): FestivalLike[] {
  if (cal.builtin === false) return [...custom];
  const recurring = custom.filter((f) => !/^\d{4}-/.test(f.date));
  const ids = new Set(recurring.map((f) => baseId(f.id)));
  const names = new Set(recurring.map((f) => f.name));
  const off = new Set(cal.off ?? []);
  const election = cal.electionDate && /^\d{4}-\d{2}-\d{2}$/.test(cal.electionDate) && validFestivalDate(cal.electionDate) ? cal.electionDate : '';
  const builtins = BUILTIN_FESTIVALS.filter((f) => !off.has(f.id) && !ids.has(f.id) && !names.has(f.name)).map((f) => (f.date === 'E' && election ? { ...f, date: election } : f));
  return [...custom, ...builtins].sort((a, b) => (a.days || 1) - (b.days || 1));
}

/** 勋章记在哪个 id 下：去掉年份后缀（spring-2027 和内置 spring 是同一个春节，一年只发一枚）。 */
export const badgeId = (id: string) => baseId(id);

/** 勋章上的名字：选举日按年份叫「2028 美国大选见证者」「2030 美国中期选举见证者」，其他见证者加「见证者」。 */
export function badgeName(f: Pick<FestivalLike, 'id' | 'name' | 'date' | 'kind'>, start: string): string {
  if (f.id === 'us-election') return `${electionName(badgeYear(start))}见证者`;
  return f.kind === 'witness' && !f.name.endsWith('见证者') ? `${f.name}见证者` : f.name;
}

/** 此刻地球上所有人可能看到的日期（UTC-12 到 UTC+14）：发勋章时只要节日在其中任一天，就不算本地改时钟作弊。 */
export function datesOnEarth(now = new Date()): string[] {
  return [...new Set([todayIn('Etc/GMT+12', now), todayIn('UTC', now), todayIn('Etc/GMT-14', now)])];
}

/** 此刻（按 datesOnEarth）正在过、且发勋章的节日（第一个）。 */
export function badgeFestivalNow<T extends FestivalLike>(list: readonly T[], now = new Date()): { festival: T; start: string } | null {
  return badgeFestivalsNow(list, now)[0] ?? null;
}

/** L94 此刻正在过、且发勋章的全部节日（同一天撞上几个节日就都发；每个节日只出现一次）。 */
export function badgeFestivalsNow<T extends FestivalLike>(list: readonly T[], now = new Date()): { festival: T; start: string }[] {
  const out: { festival: T; start: string }[] = [];
  const seen = new Set<string>();
  for (const d of datesOnEarth(now)) {
    for (const f of list) {
      if (f.badge === false || seen.has(badgeId(f.id))) continue;
      const start = occurrenceOn(f, d);
      if (start) {
        seen.add(badgeId(f.id));
        out.push({ festival: f, start });
      }
    }
  }
  return out;
}
