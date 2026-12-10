/**
 * L86 / v1.86.0 线上自习室：
 * - study-core（web = worker 同一份）：字段表校验（虚构声明、科目枚举、专注 / 休息 / 轮数范围、整场不超过 8 小时、目标数量）、番茄钟阶段表与时间推算、本机专注记录；
 * - 演示 mock 与 Worker 同形状：GET /api/study（只有已发布）、/api/study/:slug、站长 PUT / DELETE；
 * - 新路由 /study/（社区 › 线上自习室）与 /study/:slug/：转义、目标清单、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/study-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/study-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '晚间阅读室',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    host: '松子',
    subject: 'read',
    focus: 25,
    rest: 5,
    rounds: 3,
    when: '每晚 20:00–21:25',
    intro: '每晚一起读一小时。',
    goals: ['读完一章'],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('study-core', () => {
  it('合法条目通过；今日目标可以没有', () => {
    expect(validateItem(base()).issues).toEqual([]);
    const { goals: _g, ...nogoals } = base();
    expect(validateItem(nogoals).issues).toEqual([]);
    expect(validateItem(base({ goals: [] })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、科目、范围、长度、目标数量', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ host: '' }))).toEqual(['host']);
    expect(paths(base({ host: 'x'.repeat(13) }))).toEqual(['host']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ subject: 'dance' as never }))).toEqual(['subject']);
    expect(paths(base({ focus: 14 }))).toEqual(['focus']);
    expect(paths(base({ focus: 91 }))).toEqual(['focus']);
    expect(paths(base({ focus: 25.5 }))).toEqual(['focus']);
    expect(paths(base({ rest: 2 }))).toEqual(['rest']);
    expect(paths(base({ rest: 31 }))).toEqual(['rest']);
    expect(paths(base({ rounds: 0 }))).toEqual(['rounds']);
    expect(paths(base({ rounds: 9 }))).toEqual(['rounds']);
    expect(paths(base({ when: '' }))).toEqual(['when']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ goals: ['a', 'b', 'c', 'd', 'e', 'f'] }))).toEqual(['goals']);
    expect(paths(base({ goals: ['x'.repeat(31)] }))).toEqual(['goals.0']);
  });
  it('整场自习不能超过 8 小时', () => {
    expect(validateItem(base({ focus: 60, rest: 20, rounds: 6 })).issues).toEqual([]); // 460
    expect(paths(base({ focus: 90, rest: 30, rounds: 5 }))).toEqual(['rounds']); // 570
  });
  it('安排、总时长、专注时长、文字', () => {
    expect(C.planLine(base())).toBe('25 分钟专注 + 5 分钟休息 × 3 轮');
    expect(C.totalMinutes(base())).toBe(85);
    expect(C.totalMinutes(base({ rounds: 1 }))).toBe(25);
    expect(C.focusMinutes(base())).toBe(75);
    expect(C.minutesLabel(0)).toBe('0 分钟');
    expect(C.minutesLabel(45)).toBe('45 分钟');
    expect(C.minutesLabel(60)).toBe('1 小时');
    expect(C.minutesLabel(90)).toBe('1 小时 30 分');
    expect(C.minutesLabel(-5)).toBe('0 分钟');
    expect(C.roomLine(base())).toBe('阅读 · 25 分钟专注 × 3 轮');
    expect(C.allSubjects([{ subject: 'a' }, { subject: 'b' }, { subject: 'b' }])).toEqual(['b', 'a']);
  });
  it('阶段表：专注与休息交替，最后一轮不休息', () => {
    const p = C.phases(base({ focus: 25, rest: 5, rounds: 2 }));
    expect(p).toEqual([
      { kind: 'focus', round: 1, start: 0, len: 1500 },
      { kind: 'rest', round: 1, start: 1500, len: 300 },
      { kind: 'focus', round: 2, start: 1800, len: 1500 },
    ]);
    expect(C.phases(base({ rounds: 1 }))).toHaveLength(1);
  });
  it('时间推算：阶段、剩余秒数、已专注整分钟、结束', () => {
    const p = C.phases(base({ focus: 25, rest: 5, rounds: 2 }));
    expect(C.tickAt(p, 0)).toMatchObject({ left: 1500, done: false, focused: 0, phase: { kind: 'focus', round: 1 } });
    expect(C.tickAt(p, 119.9)).toMatchObject({ left: 1500 - 119, focused: 1 });
    expect(C.tickAt(p, 1500)).toMatchObject({ phase: { kind: 'rest' }, left: 300, focused: 25 });
    expect(C.tickAt(p, 1800)).toMatchObject({ phase: { kind: 'focus', round: 2 }, left: 1500, focused: 25 });
    expect(C.tickAt(p, 1860)).toMatchObject({ focused: 26 });
    expect(C.tickAt(p, 3300)).toEqual({ phase: null, left: 0, done: true, focused: 50 });
    expect(C.tickAt(p, 99999).focused).toBe(50);
    expect(C.tickAt(p, -5)).toMatchObject({ left: 1500, focused: 0 });
  });
  it('时钟显示', () => {
    expect(C.clock(125)).toBe('02:05');
    expect(C.clock(0)).toBe('00:00');
    expect(C.clock(-3)).toBe('00:00');
    expect(C.clock(1500)).toBe('25:00');
  });
  it('本机记录：解析坏数据、累计、连续天数、近 7 天', () => {
    expect(C.parseLog(null)).toEqual({});
    expect(C.parseLog('not json')).toEqual({});
    expect(C.parseLog('[1,2]')).toEqual({});
    expect(C.parseLog('{"2026-12-01":25,"bad":3,"2026-12-02":-4,"2026-12-03":1.5,"2026-12-04":2000}')).toEqual({ '2026-12-01': 25 });
    expect(C.addFocus({}, '2026-12-01', 25)).toEqual({ '2026-12-01': 25 });
    expect(C.addFocus({ '2026-12-01': 25 }, '2026-12-01', 10)).toEqual({ '2026-12-01': 35 });
    expect(C.addFocus({ '2026-12-01': 1400 }, '2026-12-01', 100)).toEqual({ '2026-12-01': 1440 });
    const log = { '2026-12-01': 25 };
    expect(C.addFocus(log, '2026-12-01', 0)).toBe(log);
    expect(C.addFocus(log, '2026-12-01', -3)).toBe(log);
    const l = { '2026-12-08': 30, '2026-12-09': 20, '2026-12-10': 40, '2026-12-05': 60, '2026-11-30': 99 };
    expect(C.streak(l, '2026-12-10')).toBe(3);
    expect(C.streak(l, '2026-12-11')).toBe(0);
    expect(C.weekTotal(l, '2026-12-10')).toBe(150);
    expect(C.weekTotal({}, '2026-12-10')).toBe(0);
  });
  it('摘要不含简介与目标；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ host: '松子', subject: 'read', focus: 25, rest: 5, rounds: 3 });
    expect('intro' in s).toBe(false);
    expect('goals' in s).toBe(false);
    expect('when' in s).toBe(false);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 线上自习室', () => {
    expect(parseRoute('/study/')).toEqual({ name: 'study' });
    expect(parseRoute('/study/evening-reading/')).toEqual({ name: 'studyroom', slug: 'evening-reading' });
    expect(routePath({ name: 'studyroom', slug: 'x' } as never)).toBe('/study/x/');
    expect(sectionOf('study' as never)?.id).toBe('community');
    expect(findEntry('community', 'study' as never)?.href).toBe('/study/');
  });
  it('详情：简介转义、安排与总时长、目标清单（默认不可点）、番茄钟默认隐藏、指向社区守则', () => {
    const p = renderRoute({ name: 'studyroom', slug: 'test-x' } as never, site, { studyroom: base({ intro: '说明<b>x</b>', goals: ['读<i>章'] }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;b&gt;x&lt;/b&gt;');
    expect(p.main).not.toContain('<b>x</b>');
    expect(p.main).toContain('读&lt;i&gt;章');
    expect(p.main).toContain('data-studyroom="test-x"');
    expect(p.main).toContain('25 分钟专注 + 5 分钟休息 × 3 轮');
    expect(p.main).toContain('共 1 小时 25 分，其中专注 1 小时 15 分');
    expect(p.main).toContain('data-st-goal="0" disabled');
    expect(p.main).toContain('data-st-timer data-focus="25" data-rest="5" data-rounds="3" hidden');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('没有实时语音或视频');
  });
  it('没有目标时不出现目标一节', () => {
    const p = renderRoute({ name: 'studyroom', slug: 'test-x' } as never, site, { studyroom: base({ goals: undefined }) } as never);
    expect(p.main).not.toContain('今日目标');
  });
  it('列表页：卡片带房主 / 科目 / 安排；本机统计默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', subject: 'code', focus: 45, rest: 10, rounds: 4 }));
    const l = renderRoute({ name: 'study' } as never, site, { study: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('松子 · 阅读 · 25 分钟专注 × 3 轮');
    expect(l.main).toContain('松子 · 编程 · 45 分钟专注 × 4 轮');
    expect(l.main).toContain('45 分钟专注 + 10 分钟休息 × 4 轮');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-study');
    expect(l.main).toContain('data-st-board hidden');
    expect(renderRoute({ name: 'study' } as never, site, { study: [] } as never).main).toContain('还没有自习室。');
    expect(renderRoute({ name: 'studyroom', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/study', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有简介和目标；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/study');
    const l = r.body as { rooms: { slug: string }[] };
    expect(l.rooms.map((x) => x.slug)).toEqual(['evening-reading', 'code-sprint', 'morning-japanese', 'exam-night']);
    expect(JSON.stringify(r.body)).not.toContain('记下一句喜欢的话');
    expect((await b.handle('GET', '/api/study/draft-room')).status).toBe(404);
  });
  it('详情含目标；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const d = (await b.handle('GET', '/api/study/evening-reading')).body as { room: Item };
    expect(d.room.fictional).toBe(true);
    expect(d.room.goals).toContain('读完一章');
    expect((await b.handle('PUT', '/api/admin/study/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/study/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/study/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/study/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/study/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/study/test-x', base({ rounds: 99 }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/study', undefined, adm)).body as any).rooms.map((x: any) => x.slug)).toContain('draft-room');
    expect((await b.handle('DELETE', '/api/admin/study/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/study/test-x', undefined, adm)).status).toBe(404);
  });
});
