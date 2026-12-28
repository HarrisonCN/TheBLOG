/**
 * L116 / v1.116.0 我的开发环境（web = worker 同一份，纯函数）：一份「我的开发环境」——一句话说明、类别、平台、用了多久、标签、作者与展开说明，
 * 1–5 个小物件（标题、一句话），每件物件最多 120 字、同一条里标题不重复；物件数、字数统计、一行文字，
 * 本机「收藏本」（解析、加入 / 取消、清空、读出）。示例环境、作者昵称和来源全部虚构；「收藏」只在读者自己的浏览器里。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const LANGS = { mac: 'Mac', win: 'Windows', linux: 'Linux', mobile: '手机平板', other: '其他' } as const;
export type Lang = keyof typeof LANGS;
/** 类别 */
export const CATEGORIES = { hardware: '硬件', editor: '编辑器', terminal: '终端', plugin: '插件', desk: '桌面与办公', other: '其他' } as const;
export type Category = keyof typeof CATEGORIES;
export const LEVELS = { new: '刚换', steady: '用了一阵', old: '多年老伙计' } as const;
export type Level = keyof typeof LEVELS;
/** 每件物件最多几行 */
export const PIECE_MAX_LINES = 3;

export interface Piece {
  name: string;
  code: string;
  explain: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  lang: Lang;
  category: Category;
  level: Level;
  tags: string[];
  intro: string;
  caveat: string;
  pieces: Piece[];
}
export interface Summary extends BaseSummary {
  author: string;
  lang: Lang;
  category: Category;
  level: Level;
  tags: string[];
  pieces: number;
  /** 所有代码加起来的行数 */
  lines: number;
}
export const PIECE_SCHEMA: Schema = {
  name: { k: 's', label: '物件标题', max: 40 },
  code: { k: 's', label: '物件内容', max: 120 },
  explain: { k: 's', label: '一句话说明', max: 80 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '作者昵称（虚构）', max: 12 },
  lang: { k: 'e', label: '平台', vals: Object.keys(LANGS) },
  category: { k: 'e', label: '类别', vals: Object.keys(CATEGORIES) },
  level: { k: 'e', label: '用了多久', vals: Object.keys(LEVELS) },
  tags: { k: 't', label: '标签', max: 5, len: 16 },
  intro: { k: 's', label: '为什么这样搭', max: 200 },
  caveat: { k: 's', label: '还想换掉的', max: 120 },
  pieces: { k: 'l', label: '物件', min: 1, max: 5, of: PIECE_SCHEMA },
};

/** 一段代码的行数（统一换行符后按行数算；空字符串 0 行） */
export function codeLines(code: string): number {
  if (!code) return 0;
  return code.replace(/\r\n?/g, '\n').split('\n').length;
}
/** 所有物件的字数合计（字段名沿用 lines） */
export const totalLines = (pieces: readonly { code: string }[]): number => pieces.reduce((n, p) => n + p.code.length, 0);

/** 每段最多 40 行；同一份里名字不能重复 */
export function pieceIssues(pieces: readonly { name: string; code: string }[]): Issue[] {
  const out: Issue[] = [];
  const seen = new Set<string>();
  pieces.forEach((p, i) => {
    if (codeLines(p.code) > PIECE_MAX_LINES) out.push({ path: `pieces.${i}.code`, message: `物件最多 ${PIECE_MAX_LINES} 行，请精简` });
    if (seen.has(p.name)) out.push({ path: `pieces.${i}.name`, message: '同一条里物件标题不能重复' });
    seen.add(p.name);
  });
  return out;
}
export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  const r = validateWith<Item>(SCHEMA, input);
  if (!r.item) return r;
  const more = pieceIssues(r.item.pieces);
  return more.length ? { issues: more } : r;
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, lang: it.lang, category: it.category, level: it.level, tags: it.tags, pieces: it.pieces.length, lines: totalLines(it.pieces) };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「书 · 技术 · 有用 · 2 件物件」 */
export const usesLine = (s: Pick<Summary, 'lang' | 'category' | 'level' | 'pieces'>): string => `${LANGS[s.lang]} · ${CATEGORIES[s.category]} · ${LEVELS[s.level]} · ${s.pieces} 件物件`;
/** 「共 2 件物件、18 字」 */
export function pieceLine(pieces: readonly { code: string }[]): string {
  return `共 ${pieces.length} 件物件、${pieces.reduce((n, p) => n + p.code.length, 0)} 字`;
}
/** 页面上出现的来源（多的在前，一样多按首次出现） */
export function allLangs(list: readonly { lang: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.lang, (n.get(x.lang) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
/** 复制后的读出：「已收藏「时区别混」」；失败时提示手动复制 */
export function copyLine(name: string, code: string, ok: boolean): string {
  return ok ? `已收藏「${name}」，${code.length} 字。` : `没能自动收藏「${name}」：文字已选中，请按 Ctrl+C（Mac 上 ⌘C）。`;
}

/** 本机「收藏本」：我的开发环境的地址列表（按加入顺序，不重复，最多 50 条） */
export type Saves = string[];
export const SAVE_MAX = 50;
export function parseSaves(raw: string | null): Saves {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s)))].slice(0, SAVE_MAX);
  } catch {
    return [];
  }
}
/** 加入或取消（满 50 条时不再加入，取消照常）。不改原数组 */
export function toggleSave(w: Saves, slug: string): Saves {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return w;
  if (w.includes(slug)) return w.filter((s) => s !== slug);
  return w.length >= SAVE_MAX ? w : [...w, slug];
}
/** 读出：「还没收藏：喜欢就点一下」「你的清单有 3 条，这一条排第 2」 */
export function saveLine(w: Saves, slug: string): string {
  const i = w.indexOf(slug);
  if (!w.length) return '收藏本还空着：想留着就点「收藏」。';
  if (i < 0) return `收藏本里有 ${w.length} 条，这一条还没摘。`;
  return `收藏本里有 ${w.length} 条，这一条排在第 ${i + 1} 位。`;
}
/** 列表卡片上的小标签 */
export const saveChip = (w: Saves, slug: string): string => (w.includes(slug) ? '已收藏' : '');
