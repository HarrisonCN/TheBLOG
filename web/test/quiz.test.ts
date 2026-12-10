/**
 * L87 / v1.87.0 趣味测验：
 * - quiz-core（web = worker 同一份）：字段表校验（虚构声明、主题枚举、1–10 题、每题 2–4 个不重复选项、答案序号在选项内、解析）、判分与评语、本机成绩记录、分享文字；
 * - 演示 mock 与 Worker 同形状：GET /api/quiz（只有已发布）、/api/quiz/:slug、站长 PUT / DELETE；
 * - 新路由 /quiz/（社区 › 趣味测验）与 /quiz/:slug/：转义、答案默认折叠（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/quiz-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/quiz-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const qn = (over: Record<string, unknown> = {}) => ({ q: '水沸腾大约几度？', options: ['50', '100'], answer: 1, why: '约 100 度。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '日常小测',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    topic: 'science',
    intro: '三道题。',
    questions: [qn(), qn({ q: '第二题', options: ['甲', '乙', '丙'], answer: 0 })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('quiz-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ questions: [qn({ options: ['a', 'b', 'c', 'd'], answer: 3 })] })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、主题、简介长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ author: 'x'.repeat(13) }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ topic: 'dance' as never }))).toEqual(['topic']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
  });
  it('题目：数量 1–10、题干、选项 2–4 个且不重复、答案在选项内、解析', () => {
    expect(paths(base({ questions: [] }))).toEqual(['questions']);
    expect(paths(base({ questions: Array.from({ length: 11 }, () => qn()) as never }))).toEqual(['questions']);
    expect(validateItem(base({ questions: Array.from({ length: 10 }, () => qn()) as never })).issues).toEqual([]);
    expect(paths(base({ questions: [qn({ q: '' })] as never }))).toEqual(['questions.0.q']);
    expect(paths(base({ questions: [qn({ q: 'x'.repeat(81) })] as never }))).toEqual(['questions.0.q']);
    expect(paths(base({ questions: [qn({ options: ['only'], answer: 0 })] as never }))).toEqual(['questions.0.options']);
    expect(paths(base({ questions: [qn({ options: ['a', 'b', 'c', 'd', 'e'] })] as never }))).toEqual(['questions.0.options']);
    expect(paths(base({ questions: [qn({ options: ['a', 'a', 'b'], answer: 1 })] as never }))).toEqual(['questions.0.options']);
    expect(paths(base({ questions: [qn({ options: ['a', 'b'], answer: 2 })] as never }))).toEqual(['questions.0.answer']);
    expect(paths(base({ questions: [qn({ answer: -1 })] as never }))).toEqual(['questions.0.answer']);
    expect(paths(base({ questions: [qn({ answer: 1.5 })] as never }))).toEqual(['questions.0.answer']);
    expect(paths(base({ questions: [qn({ why: '' })] as never }))).toEqual(['questions.0.why']);
    expect(paths(base({ questions: [qn(), qn({ q: '' })] as never }))).toEqual(['questions.1.q']);
  });
  it('字母、题数文字、主题排序', () => {
    expect(C.letter(0)).toBe('A');
    expect(C.letter(3)).toBe('D');
    expect(C.quizLine({ author: '松子', topic: 'science', count: 5 })).toBe('松子 · 科学 · 5 题');
    expect(C.allTopics([{ topic: 'a' }, { topic: 'b' }, { topic: 'b' }])).toEqual(['b', 'a']);
  });
  it('判分：对错、没作答不得分、多余的选择忽略', () => {
    const qs = [{ answer: 1 }, { answer: 0 }, { answer: 2 }];
    expect(C.grade(qs, [1, 0, 2])).toEqual({ score: 3, total: 3, missed: [], blank: 0 });
    expect(C.grade(qs, [0, 0, null])).toEqual({ score: 1, total: 3, missed: [0, 2], blank: 1 });
    expect(C.grade(qs, [])).toEqual({ score: 0, total: 3, missed: [0, 1, 2], blank: 3 });
    expect(C.grade([], [1])).toEqual({ score: 0, total: 0, missed: [], blank: 0 });
  });
  it('评语与分享文字', () => {
    expect(C.verdict(5, 5)).toBe('全对！');
    expect(C.verdict(4, 5)).toBe('很接近了！');
    expect(C.verdict(3, 5)).toBe('过半了，再看看解析。');
    expect(C.verdict(2, 5)).toBe('没关系，看看解析再试一次。');
    expect(C.verdict(0, 0)).toBe('这套测验还没有题目。');
    expect(C.shareText('日常小测', 4, 5)).toBe('我在「日常小测」答对了 4/5（虚构示例题）');
  });
  it('本机成绩：解析坏数据、记录最好成绩与次数', () => {
    expect(C.parseBest(null)).toEqual({});
    expect(C.parseBest('not json')).toEqual({});
    expect(C.parseBest('[1]')).toEqual({});
    expect(C.parseBest('{"a-1":{"score":3,"total":5,"tries":2},"Bad Key":{"score":1,"total":2,"tries":1},"b":{"score":6,"total":5,"tries":1},"c":{"score":1,"total":0,"tries":1},"d":{"score":1.5,"total":2,"tries":1},"e":null}')).toEqual({ 'a-1': { score: 3, total: 5, tries: 2 } });
    const a = C.record({}, 'q1', 3, 5);
    expect(a).toEqual({ q1: { score: 3, total: 5, tries: 1 } });
    expect(C.record(a, 'q1', 2, 5)).toEqual({ q1: { score: 3, total: 5, tries: 2 } });
    expect(C.record(a, 'q1', 4, 5)).toEqual({ q1: { score: 4, total: 5, tries: 2 } });
    expect(C.record(a, 'q1', 3, 5).q1!.score).toBe(3);
    expect(C.record(a, 'q1', 9, 5)).toBe(a);
    expect(C.record(a, 'q1', 1, 0)).toBe(a);
    expect(C.bestLine({ score: 4, total: 5, tries: 2 })).toBe('最好 4/5 · 做过 2 次');
  });
  it('摘要有题数、没有题目与简介；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', topic: 'science', count: 2 });
    expect('questions' in s).toBe(false);
    expect('intro' in s).toBe(false);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 趣味测验', () => {
    expect(parseRoute('/quiz/')).toEqual({ name: 'quiz' });
    expect(parseRoute('/quiz/everyday-science/')).toEqual({ name: 'quizset', slug: 'everyday-science' });
    expect(routePath({ name: 'quizset', slug: 'x' } as never)).toBe('/quiz/x/');
    expect(sectionOf('quiz' as never)?.id).toBe('community');
    expect(findEntry('community', 'quiz' as never)?.href).toBe('/quiz/');
  });
  it('详情：转义；选项默认不可点；答案与解析在折叠里；有判分区域；指向社区守则', () => {
    const p = renderRoute({ name: 'quizset', slug: 'test-x' } as never, site, { quizset: base({ intro: '说明<b>x</b>', questions: [qn({ q: '题<i>干', options: ['<u>甲', '乙'], why: '因为<s>x' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;b&gt;x&lt;/b&gt;');
    expect(p.main).not.toContain('<b>x</b>');
    expect(p.main).toContain('题&lt;i&gt;干');
    expect(p.main).toContain('&lt;u&gt;甲');
    expect(p.main).toContain('因为&lt;s&gt;x');
    expect(p.main).not.toContain('<s>x');
    expect(p.main).toContain('data-quizset="test-x"');
    expect(p.main).toContain('data-qz-q="0" data-ans="1"');
    expect(p.main).toContain('type="radio" name="qz-0" value="1" disabled');
    expect(p.main).toContain('<details class="qz-why" data-qz-why><summary>看答案与解析</summary><p>答案：B。');
    expect(p.main).toContain('data-qz-actions hidden');
    expect(p.main).toContain('data-qz-result hidden');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('共 1 题，单选');
  });
  it('列表页：卡片带出题人 / 主题 / 题数；成绩默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', topic: 'tech', author: '北辰' }));
    const l = renderRoute({ name: 'quiz' } as never, site, { quiz: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('松子 · 科学 · 2 题');
    expect(l.main).toContain('北辰 · 科技 · 2 题');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-quiz');
    expect(l.main).toContain('data-qz-best="one" hidden');
    expect(renderRoute({ name: 'quiz' } as never, site, { quiz: [] } as never).main).toContain('还没有测验。');
    expect(renderRoute({ name: 'quizset', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/quiz', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有题目；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/quiz');
    const l = r.body as { quizzes: { slug: string; count: number }[] };
    expect(l.quizzes.map((x) => x.slug)).toEqual(['everyday-science', 'word-pairs', 'kitchen-tips', 'web-basics']);
    expect(l.quizzes[0]!.count).toBe(5);
    expect(JSON.stringify(r.body)).not.toContain('标准大气压');
    expect((await b.handle('GET', '/api/quiz/draft-quiz')).status).toBe(404);
  });
  it('详情含题目并通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/quiz')).body as { quizzes: { slug: string }[] };
    for (const s of list.quizzes) expect(validateItem(((await b.handle('GET', `/api/quiz/${s.slug}`)).body as { quiz: Item }).quiz).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/quiz/everyday-science')).body as { quiz: Item };
    expect(d.quiz.fictional).toBe(true);
    expect(d.quiz.questions).toHaveLength(5);
    expect((await b.handle('PUT', '/api/admin/quiz/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/quiz/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/quiz/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/quiz/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/quiz/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/quiz/test-x', base({ questions: [] }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/quiz', undefined, adm)).body as any).quizzes.map((x: any) => x.slug)).toContain('draft-quiz');
    expect((await b.handle('DELETE', '/api/admin/quiz/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/quiz/test-x', undefined, adm)).status).toBe(404);
  });
});
