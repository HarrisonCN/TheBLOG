/**
 * L87 / v1.87.0 趣味测验（web = worker 同一份，纯函数）：一套测验的字段表（出题人昵称、主题、简介、1–10 道选择题：题干、2–4 个选项、答案序号、解析）、
 * 判分与评语、本机成绩记录、可分享的成绩文字。示例出题人和题目全部虚构；成绩只存在读者自己的浏览器里，不上传、不排行。
 */
import { baseSummary, validateWith, type BaseSummary, type Issue, type Schema } from './content-kit';
export { SLUG_RE, sortItems } from './content-kit';
export type { Issue } from './content-kit';

export const TOPICS = { general: '常识', science: '科学', language: '语言', life: '生活', tech: '科技' } as const;
export type Topic = keyof typeof TOPICS;

export interface Question {
  q: string;
  options: string[];
  /** 正确选项的序号，从 0 开始 */
  answer: number;
  why: string;
}
export interface Item extends BaseSummary {
  fictional: true;
  author: string;
  topic: Topic;
  intro: string;
  questions: Question[];
}
export interface Summary extends BaseSummary {
  author: string;
  topic: Topic;
  count: number;
}
export const QUESTION_SCHEMA: Schema = {
  q: { k: 's', label: '题干', max: 80 },
  options: { k: 't', label: '选项', max: 4, len: 30 },
  answer: { k: 'i', label: '答案序号', lo: 0, hi: 3 },
  why: { k: 's', label: '解析', max: 120 },
};
export const SCHEMA: Schema = {
  author: { k: 's', label: '出题人昵称（虚构）', max: 12 },
  topic: { k: 'e', label: '主题', vals: Object.keys(TOPICS) },
  intro: { k: 's', label: '测验简介', max: 200 },
  questions: { k: 'l', label: '题目', min: 1, max: 10, of: QUESTION_SCHEMA },
};

export function validateItem(input: unknown, _known?: string[]): { item?: Item; issues: Issue[] } {
  return validateWith<Item>(SCHEMA, input, (it, bad, raw) => {
    if (!Array.isArray(it.questions)) return;
    const rawQs = Array.isArray(raw.questions) ? (raw.questions as { options?: unknown[] }[]) : [];
    it.questions.forEach((q, i) => {
      const n = Array.isArray(q?.options) ? q.options.length : 0;
      if (n < (rawQs[i]?.options?.length ?? 0)) bad(`questions.${i}.options`, '选项不能重复');
      else if (n < 2) bad(`questions.${i}.options`, '选项至少 2 个');
      else if (typeof q.answer === 'number' && q.answer >= n) bad(`questions.${i}.answer`, '答案序号超出了选项数量');
    });
  });
}
export function summarize(it: Item): Summary {
  return { ...baseSummary(it), author: it.author, topic: it.topic, count: it.questions.length };
}
export const isPublic = (it: Pick<Item, 'status'>): boolean => it.status === 'published';

/** 「虚构出题人 · 常识 · 5 题」 */
export const quizLine = (s: Pick<Summary, 'author' | 'topic' | 'count'>): string => `${s.author} · ${TOPICS[s.topic]} · ${s.count} 题`;
/** 选项字母 0 → A */
export const letter = (i: number): string => String.fromCharCode(65 + i);
/** 页面上的主题（出现多的在前，一样多按首次出现） */
export function allTopics(list: readonly { topic: string }[]): string[] {
  const n = new Map<string, number>();
  for (const x of list) n.set(x.topic, (n.get(x.topic) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

export interface Grade {
  score: number;
  total: number;
  /** 没答对（含没作答）的题序号 */
  missed: number[];
  /** 没作答的题数 */
  blank: number;
}
/** 判分：picks[i] 是第 i 题选的序号，null / 缺省 = 没作答（不得分） */
export function grade(questions: readonly Pick<Question, 'answer'>[], picks: readonly (number | null | undefined)[]): Grade {
  const missed: number[] = [];
  let blank = 0;
  questions.forEach((q, i) => {
    const p = picks[i];
    if (p === null || p === undefined) blank++;
    if (p !== q.answer) missed.push(i);
  });
  return { score: questions.length - missed.length, total: questions.length, missed, blank };
}
/** 评语：全对 / 八成以上 / 过半 / 其他 */
export function verdict(score: number, total: number): string {
  if (total <= 0) return '这套测验还没有题目。';
  if (score >= total) return '全对！';
  const r = score / total;
  if (r >= 0.8) return '很接近了！';
  if (r >= 0.5) return '过半了，再看看解析。';
  return '没关系，看看解析再试一次。';
}
/** 可复制分享的成绩文字（不含任何个人信息） */
export const shareText = (title: string, score: number, total: number): string => `我在「${title}」答对了 ${score}/${total}（虚构示例题）`;

/** 本机成绩：测验地址 → 最好成绩与作答次数 */
export type Best = Record<string, { score: number; total: number; tries: number }>;
/** 解析 localStorage 里的成绩；坏数据给空记录 */
export function parseBest(raw: string | null): Best {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Best = {};
    for (const [k, r] of Object.entries(v as Record<string, unknown>)) {
      const o = r as { score?: unknown; total?: unknown; tries?: unknown } | null;
      if (!/^[a-z0-9-]{1,60}$/.test(k) || !o) continue;
      const { score, total, tries } = o;
      if (Number.isInteger(score) && Number.isInteger(total) && Number.isInteger(tries) && (total as number) >= 1 && (total as number) <= 10 && (score as number) >= 0 && (score as number) <= (total as number) && (tries as number) >= 1 && (tries as number) <= 9999) out[k] = { score: score as number, total: total as number, tries: tries as number };
    }
    return out;
  } catch {
    return {};
  }
}
/** 记一次作答：次数加一；最好成绩取得分率更高的（同率保留旧的） */
export function record(best: Best, slug: string, score: number, total: number): Best {
  if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || score < 0 || score > total) return best;
  const old = best[slug];
  const better = !old || score * old.total > old.score * total;
  return { ...best, [slug]: { score: better ? score : old!.score, total: better ? total : old!.total, tries: Math.min(9999, (old?.tries ?? 0) + 1) } };
}
/** 「最好 4/5 · 做过 2 次」 */
export const bestLine = (b: { score: number; total: number; tries: number }): string => `最好 ${b.score}/${b.total} · 做过 ${b.tries} 次`;
