/**
 * L86 / v1.86.0 线上自习室（web = worker 同一份，纯函数）：自习室的字段表（房主昵称、科目、专注 / 休息分钟、轮数、开放时段、简介、今日目标）
 * 与番茄钟的时间推算（专注 → 休息 → 专注 …，最后一轮不休息）、本机专注时长的累计。
 * 示例房主和自习室全部虚构；不收集联系方式，不做实时语音或视频，举报与审核沿用社区守则（/guidelines/）。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const SUBJECTS = { read: '阅读', code: '编程', lang: '语言', exam: '备考', write: '写作' } as const;
export type Subject = keyof typeof SUBJECTS;

export interface Item extends BaseSummary {
  fictional: true;
  host: string;
  subject: Subject;
  focus: number;
  rest: number;
  rounds: number;
  when: string;
  intro: string;
  goals?: string[];
}
export interface Summary extends BaseSummary {
  host: string;
  subject: Subject;
  focus: number;
  rest: number;
  rounds: number;
}
export const SCHEMA: Schema = {
  host: { k: 's', label: '房主昵称（虚构）', max: 12 },
  subject: { k: 'e', label: '科目', vals: Object.keys(SUBJECTS) },
  focus: { k: 'i', label: '每轮专注分钟', lo: 15, hi: 90 },
  rest: { k: 'i', label: '每轮休息分钟', lo: 3, hi: 30 },
  rounds: { k: 'i', label: '轮数', lo: 1, hi: 8 },
  when: { k: 's', label: '开放时段', max: 40 },
  intro: { k: 's', label: '自习室简介', max: 200 },
  goals: { k: 't', label: '今日目标', max: 5, len: 30, opt: true },
};

/** 「25 分钟专注 + 5 分钟休息 × 4 轮」 */
export const planLine = (it: Pick<Summary, 'focus' | 'rest' | 'rounds'>): string => `${it.focus} 分钟专注 + ${it.rest} 分钟休息 × ${it.rounds} 轮`;
/** 一场自习的总分钟数：最后一轮后不再休息 */
export const totalMinutes = (it: Pick<Summary, 'focus' | 'rest' | 'rounds'>): number => (it.focus + it.rest) * it.rounds - it.rest;
/** 其中真正专注的分钟数 */
export const focusMinutes = (it: Pick<Summary, 'focus' | 'rounds'>): number => it.focus * it.rounds;
/** 90 → 「1 小时 30 分」；45 → 「45 分钟」；0 → 「0 分钟」 */
export function minutesLabel(n: number): string {
  const m = Math.max(0, Math.round(n));
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} 小时 ${r} 分` : `${h} 小时`;
}
/** 「科目 · 25 分钟专注 × 4 轮」 */
export const roomLine = (it: Pick<Summary, 'subject' | 'focus' | 'rounds'>): string => `${SUBJECTS[it.subject]} · ${it.focus} 分钟专注 × ${it.rounds} 轮`;
/** 页面上的科目（出现多的在前，一样多按首次出现） */
export function allSubjects(list: readonly { subject: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.subject, (n.get(x.subject) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

export interface Phase {
  kind: 'focus' | 'rest';
  /** 第几轮，从 1 开始 */
  round: number;
  /** 开始时间（距离开始的秒数） */
  start: number;
  /** 持续秒数 */
  len: number;
}
/** 整场自习的阶段表：专注、休息交替，最后一轮只有专注 */
export function phases(it: Pick<Summary, 'focus' | 'rest' | 'rounds'>): Phase[] {
  const out: Phase[] = [];
  let t = 0;
  for (let r = 1; r <= it.rounds; r++) {
    out.push({ kind: 'focus', round: r, start: t, len: it.focus * 60 });
    t += it.focus * 60;
    if (r < it.rounds) {
      out.push({ kind: 'rest', round: r, start: t, len: it.rest * 60 });
      t += it.rest * 60;
    }
  }
  return out;
}
export interface Tick {
  /** 当前阶段；整场结束后为 null */
  phase: Phase | null;
  /** 当前阶段还剩几秒（结束后 0） */
  left: number;
  done: boolean;
  /** 已经专注完的整分钟数（只算专注阶段，进行中的阶段按已过去的整分钟算） */
  focused: number;
}
/** 已经过去 elapsed 秒时的状态 */
export function tickAt(list: readonly Phase[], elapsed: number): Tick {
  const e = Math.max(0, Math.floor(elapsed));
  let focused = 0;
  for (const p of list) {
    const inside = Math.min(Math.max(e - p.start, 0), p.len);
    if (p.kind === 'focus') focused += Math.floor(inside / 60);
    if (e < p.start + p.len) return { phase: p, left: p.start + p.len - e, done: false, focused };
  }
  return { phase: null, left: 0, done: true, focused };
}
/** 125 → 「02:05」 */
export const clock = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** 本机专注记录：日期（YYYY-MM-DD）→ 分钟 */
export type Log = Record<string, number>;
/** 解析 localStorage 里的记录；坏数据给空记录，负数、小数、非数字丢掉 */
export function parseLog(raw: string | null): Log {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Log = {};
    for (const [d, n] of Object.entries(v as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= 1440) out[d] = n as number;
    return out;
  } catch {
    return {};
  }
}
/** 给某天加分钟；一天最多记 1440 分钟，加 0 或负数不变 */
export function addFocus(log: Log, day: string, minutes: number): Log {
  if (!Number.isInteger(minutes) || minutes <= 0) return log;
  return { ...log, [day]: Math.min(1440, (log[day] ?? 0) + minutes) };
}
/** 截至 day（含）的连续有记录天数 */
export function streak(log: Log, day: string): number {
  let n = 0;
  const d = new Date(`${day}T00:00:00Z`);
  while ((log[d.toISOString().slice(0, 10)] ?? 0) > 0) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}
/** 最近 7 天（含 day）的专注总分钟 */
export function weekTotal(log: Log, day: string): number {
  let sum = 0;
  const d = new Date(`${day}T00:00:00Z`);
  for (let i = 0; i < 7; i++) {
    sum += log[d.toISOString().slice(0, 10)] ?? 0;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return sum;
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    if (typeof it.focus === 'number' && typeof it.rest === 'number' && typeof it.rounds === 'number' && totalMinutes(it as Item) > 480) bad('rounds', '整场自习不能超过 8 小时');
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), host: it.host, subject: it.subject, focus: it.focus, rest: it.rest, rounds: it.rounds };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';
