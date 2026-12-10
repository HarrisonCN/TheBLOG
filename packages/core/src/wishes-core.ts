/**
 * L85 / v1.85.0 心愿墙（web = worker 同一份，纯函数）：心愿卡片的字段表（昵称、分类、大小、心愿内容、是否已实现、实现后晒出的结果、帮忙的人）。
 * 状态直接由「是否已实现」推出：待实现 / 已实现；已实现的心愿必须写结果，待实现的不能带结果。
 * 示例昵称和心愿全部虚构；不收集任何联系方式，举报与审核沿用社区守则（/guidelines/）。
 */
import { baseSummary, validateWith, type BaseSummary, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const CATEGORIES = { learn: '学习', make: '手作', life: '生活', fun: '好玩' } as const;
export type Category = keyof typeof CATEGORIES;
export const SIZES = { tiny: '十分钟内', small: '一小时内', big: '一个周末' } as const;
export type Size = keyof typeof SIZES;

export interface Item extends BaseSummary {
  fictional: true;
  nick: string;
  category: Category;
  size: Size;
  granted: boolean;
  intro: string;
  result?: string;
  helper?: string;
}
export interface Summary extends BaseSummary {
  nick: string;
  category: Category;
  size: Size;
  granted: boolean;
}
export const SCHEMA: Schema = {
  nick: { k: 's', label: '许愿人昵称（虚构）', max: 12 },
  category: { k: 'e', label: '分类', vals: Object.keys(CATEGORIES) },
  size: { k: 'e', label: '大小', vals: Object.keys(SIZES) },
  granted: { k: 'b', label: '是否已实现' },
  intro: { k: 's', label: '心愿内容', max: 200 },
  result: { k: 's', label: '实现后的结果', max: 300, opt: true },
  helper: { k: 's', label: '帮忙的人昵称（虚构）', max: 12, opt: true },
};

export type State = 'open' | 'granted';
export const STATE_LABEL: Record<State, string> = { open: '待实现', granted: '已实现' };
export const stateOf = (it: Pick<Summary, 'granted'>): State => (it.granted ? 'granted' : 'open');
/** 「手作 · 一小时内」 */
export const sizeLine = (it: Pick<Summary, 'category' | 'size'>): string => `${CATEGORIES[it.category]} · ${SIZES[it.size]}`;
/** 页面上的分类（出现多的在前，一样多按首次出现） */
export function allCategories(list: readonly { category: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.category, (n.get(x.category) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
/** 已实现 / 总数：「2 / 5 已实现」；空列表给空串 */
export function grantedLine(list: readonly Pick<Summary, 'granted'>[]): string {
  return list.length ? `${list.filter((x) => x.granted).length} / ${list.length} 已实现` : '';
}

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: import('./content-kit').Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad) => {
    const hasResult = typeof it.result === 'string' && it.result.trim() !== '';
    if (it.granted === true && !hasResult) bad('result', '已实现的心愿要写下结果');
    if (it.granted === false && hasResult) bad('result', '还没实现的心愿不能带结果');
    if (it.granted === false && it.helper) bad('helper', '还没实现的心愿不写帮忙的人');
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), nick: it.nick, category: it.category, size: it.size, granted: it.granted };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';
