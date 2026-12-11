/**
 * L89 / v1.89.0 新人引导（web = worker 同一份，纯函数）：一份引导的字段表（带路人昵称、适合谁、简介、结伴人一句话、3–8 个上手步骤：标题、说明、站内去哪、大约几分钟），
 * 步骤用时合计、本机完成进度（勾选 / 取消 / 清除）与进度文字。示例昵称和内容全部虚构；完成进度只存在读者自己的浏览器里，不上传、不统计。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const AUDIENCES = { reader: '先看看', writer: '想写点什么', talker: '想找人聊', helper: '想帮点忙' } as const;
export type Audience = keyof typeof AUDIENCES;

export interface Step {
  title: string;
  text: string;
  /** 站内页面，PLACES 里的一个，如 /guidelines/ */
  path: string;
  minutes: number;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  audience: Audience;
  intro: string;
  /** 结伴人（虚构）的昵称与一句话 */
  buddy: string;
  buddyLine: string;
  steps: Step[];
}
export interface Summary extends BaseSummary {
  author: string;
  audience: Audience;
  steps: number;
  minutes: number;
}
/** 步骤可以指向的站内页面（都是已上线的栏目） */
export const PLACES = { '/guidelines/': '社区守则', '/guide/': '使用指南', '/discover/': '发现', '/explore/': '新增栏目一览', '/members/': '成员', '/threads/': '话题串', '/groups/': '兴趣小组', '/qa/': '问答', '/penpals/': '笔友信', '/guestbook/': '留言板', '/meetups/': '线下聚会', '/join/': '加入社区' } as const;
export const placeName = (path: string): string => (PLACES as Record<string, string>)[path] ?? path;
export const STEP_SCHEMA: Schema = {
  title: { k: 's', label: '步骤标题', max: 30 },
  text: { k: 's', label: '步骤说明', max: 120 },
  path: { k: 'e', label: '站内页面', vals: Object.keys(PLACES) },
  minutes: { k: 'i', label: '大约分钟', lo: 1, hi: 30 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '带路人昵称（虚构）', max: 12 },
  audience: { k: 'e', label: '适合谁', vals: Object.keys(AUDIENCES) },
  intro: { k: 's', label: '简介', max: 200 },
  buddy: { k: 's', label: '结伴人昵称（虚构）', max: 12 },
  buddyLine: { k: 's', label: '结伴人的一句话', max: 80 },
  steps: { k: 'l', label: '上手步骤', min: 3, max: 8, of: STEP_SCHEMA },
};

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  return validateWith<Item>(SCHEMA, input);
}
/** 步骤用时合计（分钟） */
export const totalMinutes = (steps: readonly Pick<Step, 'minutes'>[]): number => steps.reduce((n, s) => n + s.minutes, 0);
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, audience: it.audience, steps: it.steps.length, minutes: totalMinutes(it.steps) };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「带路人 · 先看看 · 5 步 · 约 12 分钟」 */
export const guideLine = (s: Pick<Summary, 'author' | 'audience' | 'steps' | 'minutes'>): string => `${s.author} · ${AUDIENCES[s.audience]} · ${s.steps} 步 · 约 ${s.minutes} 分钟`;
/** 页面上的「适合谁」（出现多的在前，一样多按首次出现） */
export function allAudiences(list: readonly { audience: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.audience, (n.get(x.audience) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** 本机完成进度：引导地址 → 已完成的步骤序号（升序、不重复） */
export type Done = Record<string, number[]>;
/** 解析 localStorage 里的进度；坏数据给空记录，序号去重排序，非整数和负数丢弃 */
export function parseDone(raw: string | null): Done {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Done = {};
    for (const [k, a] of Object.entries(v as Record<string, unknown>)) {
      if (!/^[a-z0-9-]{1,60}$/.test(k) || !Array.isArray(a)) continue;
      const ns = [...new Set(a.filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 8))].sort((x, y) => x - y);
      if (ns.length) out[k] = ns;
    }
    return out;
  } catch {
    return {};
  }
}
/** 勾选或取消一步（序号要在 0..total-1 内；取消到没有时整条删掉）。不改原对象 */
export function toggleStep(d: Done, slug: string, i: number, total: number): Done {
  if (!Number.isInteger(i) || i < 0 || i >= total) return d;
  const cur = d[slug] ?? [];
  const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b);
  const { [slug]: _old, ...rest } = d;
  return next.length ? { ...rest, [slug]: next } : rest;
}
/** 清掉一份引导的进度 */
export function clearDone(d: Done, slug: string): Done {
  const { [slug]: _gone, ...rest } = d;
  return rest;
}
/** 进度：只数范围内的序号；百分比取整 */
export function progress(d: Done, slug: string, total: number): { done: number; total: number; pct: number } {
  const done = (d[slug] ?? []).filter((i) => i < total).length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}
/** 剩余分钟：没完成的步骤用时合计 */
export function restMinutes(steps: readonly Pick<Step, 'minutes'>[], done: readonly number[]): number {
  return steps.reduce((n, s, i) => (done.includes(i) ? n : n + s.minutes), 0);
}
/** 进度文字：「已完成 2 / 5 步，还要约 8 分钟」「全部完成，欢迎加入」 */
export function progressLine(p: { done: number; total: number }, rest: number): string {
  if (p.total > 0 && p.done >= p.total) return '全部完成，欢迎加入！';
  return `已完成 ${p.done} / ${p.total} 步，还要约 ${rest} 分钟`;
}
/** 列表上的小标签：「已完成 2/5」；没开始给空 */
export const doneChip = (p: { done: number; total: number }): string => (p.done > 0 ? `已完成 ${p.done}/${p.total}` : '');
