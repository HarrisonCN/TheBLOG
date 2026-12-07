/**
 * L77 / v1.77.0 每日一问：
 * - prompts-core（web = worker 同一份）：字段表校验（虚构声明、地址必须等于日期、回答编号唯一、回答日期不早于题目）、北京时间日界、今日一问、往期按月归档、本机记录读出与连续天数；
 * - 演示 mock 与 Worker 同形状：GET /api/prompts、/api/prompts/:slug、站长 PUT / DELETE /api/admin/prompts/:slug；
 * - 新路由 /prompts/（专题 › 每日一问）与 /prompts/<日期>/：按月归档的列表、详情（题目、示例回答）、转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/prompts-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/prompts-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "2026-12-07",
  "title": "今天有什么小事让你笑了一下？",
  "summary": "虚构示例：一句话记下今天的小确幸。",
  "fictional": true,
  "date": "2026-12-07",
  "status": "published",
  "theme": "life",
  "hint": "不用很大，一句话就行。",
  "answers": [
    {
      "id": "a1",
      "author": "阿禾",
      "day": "2026-12-07",
      "text": "早上公交司机把车窗开了一条缝，飘进来烤红薯的味道。"
    },
    {
      "id": "a2",
      "author": "小满",
      "day": "2026-12-07",
      "text": "同桌把我画歪的猫认成了狐狸，还夸画得像。"
    },
    {
      "id": "a3",
      "author": "木木",
      "day": "2026-12-07",
      "text": "晾在阳台的袜子被风吹成了一排小旗子。"
    }
  ]
}), slug: '2026-10-01', date: '2026-10-01', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('prompts-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、日期、状态、主题', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ date: '2026/10/01' }))).toContain('date');
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ theme: 'x' as never }))).toEqual(['theme']);
    expect(paths(base({ hint: '' }))).toEqual(['hint']);
  });
  it('地址必须等于日期：深链就是日期', () => {
    expect(paths(base({ slug: 'today' }))).toEqual(['slug']);
    expect(paths(base({ slug: '2026-10-02' }))).toEqual(['slug']);
    expect(paths(base({ slug: 'Bad Slug' }))).toContain('slug');
  });
  it('回答：编号唯一、1–10 条、日期有效且不早于题目、内容不超长', () => {
    const a = base().answers[0]!;
    expect(paths(base({ answers: [a, a] }))).toEqual(['answers.1.id']);
    expect(paths(base({ answers: [] }))).toEqual(['answers']);
    expect(paths(base({ answers: [{ ...a, day: '10-01' }] }))).toEqual(['answers.0.day']);
    expect(paths(base({ answers: [{ ...a, day: '2026-09-30' }] }))).toEqual(['answers.0.day']);
    expect(paths(base({ answers: [{ ...a, text: 'x'.repeat(201) }] }))).toEqual(['answers.0.text']);
    expect(paths(base({ answers: Array.from({ length: 11 }, (_, i) => ({ ...a, id: 'a' + i })) }))).toEqual(['answers']);
  });
  it('北京时间日界：UTC 16:00 换日；加减天数跨月跨年', () => {
    expect(C.shanghaiDay(Date.UTC(2026, 11, 6, 15, 59, 59))).toBe('2026-12-06');
    expect(C.shanghaiDay(Date.UTC(2026, 11, 6, 16, 0, 0))).toBe('2026-12-07');
    expect(C.addDays('2026-12-01', -1)).toBe('2026-11-30');
    expect(C.addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(C.addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('今日一问：不晚于今天的最近一天；相位', () => {
    const d = ['2026-12-08', '2026-12-05', '2026-12-07', '2026-11-30'];
    expect(C.pickToday(d, '2026-12-07')).toBe('2026-12-07');
    expect(C.pickToday(d, '2026-12-06')).toBe('2026-12-05');
    expect(C.pickToday(d, '2026-11-01')).toBe('');
    expect(C.pickToday([], '2026-12-07')).toBe('');
    expect(C.phase('2026-12-07', '2026-12-07')).toBe('today');
    expect(C.phase('2026-12-06', '2026-12-07')).toBe('past');
    expect(C.phase('2026-12-08', '2026-12-07')).toBe('future');
  });
  it('本机记录：答过的日子只留合法日期并去重排序；草稿截断到 200 字；连续天数', () => {
    expect(C.parseDone(['2026-12-06', '2026-12-05', '2026-12-06', 'x', 5, '2026-13-40'])).toEqual(['2026-12-05', '2026-12-06']);
    expect(C.parseDone('nope')).toEqual([]);
    expect(C.parseDone(null)).toEqual([]);
    expect(C.parseDraft(5)).toBe('');
    expect(C.parseDraft('你好')).toBe('你好');
    expect([...C.parseDraft('字'.repeat(300))].length).toBe(200);
    expect(C.streak([], '2026-12-07')).toBe(0);
    expect(C.streak(['2026-12-05', '2026-12-06', '2026-12-07'], '2026-12-07')).toBe(3);
    expect(C.streak(['2026-12-05', '2026-12-06'], '2026-12-07')).toBe(2); // 今天还没答，从昨天数起
    expect(C.streak(['2026-12-04', '2026-12-06', '2026-12-07'], '2026-12-07')).toBe(2); // 中间断了一天
    expect(C.streak(['2026-12-04'], '2026-12-07')).toBe(0);
    expect(C.DONE_KEY).toBe('ck:prompts:done');
    expect(C.DRAFT_KEY('2026-12-07')).toBe('ck:prompts:draft:2026-12-07');
  });
  it('往期按月归档：月份新的在前，月内新的在前', () => {
    const g = C.byMonth([{ date: '2026-11-15' }, { date: '2026-12-05' }, { date: '2026-12-07' }, { date: '2026-11-30' }]);
    expect(g.map((x) => x.month)).toEqual(['2026-12', '2026-11']);
    expect(g[0]!.items.map((x) => x.date)).toEqual(['2026-12-07', '2026-12-05']);
    expect(g[1]!.items.map((x) => x.date)).toEqual(['2026-11-30', '2026-11-15']);
    expect(C.byMonth([])).toEqual([]);
  });
  it('摘要与排序', () => {
    expect(summarize(base())).toMatchObject({ slug: '2026-10-01', theme: 'life', answers: 3, latest: '2026-12-07' });
    expect(sortItems([base({ slug: '2026-01-01', date: '2026-01-01' }), base({ slug: '2026-02-01', date: '2026-02-01' })]).map((x) => x.slug)).toEqual(['2026-02-01', '2026-01-01']);
  });
});

describe('路由与页面', () => {
  it('路由往返；专题 › 每日一问', () => {
    expect(parseRoute('/prompts/')).toEqual({ name: 'prompts' });
    expect(parseRoute('/prompts/2026-12-07/')).toEqual({ name: 'dailyprompt', slug: '2026-12-07' });
    expect(routePath({ name: 'dailyprompt', slug: '2026-12-07' } as never)).toBe('/prompts/2026-12-07/');
    expect(sectionOf('prompts' as never)?.id).toBe('curation');
    expect(findEntry('curation', 'prompts' as never)?.href).toBe('/prompts/');
  });
  it('详情页：虚构声明、转义、示例回答最新在前、写回答区默认隐藏', () => {
    const it = base({ summary: '<b>简介</b>', hint: '<i>提示</i>' });
    it.answers[0]!.text = '<u>回答</u>';
    const p = renderRoute({ name: 'dailyprompt', slug: '2026-10-01' } as never, site, { dailyprompt: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('&lt;b&gt;简介&lt;/b&gt;');
    expect(p.main).not.toContain('<b>简介</b>');
    expect(p.main).toContain('&lt;i&gt;提示&lt;/i&gt;');
    expect(p.main).toContain('&lt;u&gt;回答&lt;/u&gt;');
    expect(p.main).not.toContain('<u>回答</u>');
    expect(p.main).toContain('data-prompt="2026-10-01"');
    expect(p.main).toContain('data-pr-mine hidden');
    expect(p.main).toContain('maxlength="200"');
    const order = [...p.main.matchAll(/data-answer="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['a1', 'a2', 'a3']);
  });
  it('列表页：按月归档（新月在前）；空列表与 404', () => {
    const l = renderRoute({ name: 'prompts' } as never, site, { prompts: [summarize(base({ slug: '2026-11-03', date: '2026-11-03' })), summarize(base({ slug: '2026-12-02', date: '2026-12-02' })), summarize(base())] } as never);
    expect(l.main).toContain('/prompts/2026-12-02/');
    expect(l.main).toContain('/prompts/2026-11-03/');
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(3);
    expect(l.main.indexOf('>2026-12<')).toBeLessThan(l.main.indexOf('>2026-11<'));
    expect(l.main).toContain('2026-12-02 · 生活 · 3 条示例回答');
    expect(l.main).toContain('data-pr-today hidden');
    expect(l.main).toContain('data-pr-stats hidden');
    expect(l.main).toContain('data-prompts');
    expect(renderRoute({ name: 'prompts' } as never, site, { prompts: [] } as never).main).toContain('还没有题目。');
    expect(renderRoute({ name: 'dailyprompt', slug: '2026-01-01' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/prompts', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 7, 12)) });
  it('示例：已发布按日期倒序、全部合法且虚构、地址就是日期、草稿不公开', async () => {
    const b = api();
    const l = (await b.handle('GET', '/api/prompts')).body as { prompts: { slug: string }[] };
    expect(l.prompts.map((x) => x.slug)).toEqual(['2026-12-07', '2026-12-06', '2026-12-05', '2026-11-30', '2026-11-15']);
    for (const s of l.prompts) {
      const it = ((await b.handle('GET', `/api/prompts/${s.slug}`)).body as { prompt: Item }).prompt;
      expect(validateItem(it).issues).toEqual([]);
      expect(it.fictional).toBe(true);
      expect(it.slug).toBe(it.date);
    }
    expect((await b.handle('GET', '/api/prompts/2026-12-08')).status).toBe(404);
  });
  it('站长 PUT / DELETE；非站长 401；校验失败 400（地址不等于日期）', async () => {
    const b = api();
    expect((await b.handle('PUT', '/api/admin/prompts/2026-10-01', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/prompts/2026-10-01', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/prompts/2026-10-01')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/prompts/2026-10-02', base(), adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/prompts/2026-10-01', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/prompts/2026-10-01')).status).toBe(404);
  });
});
