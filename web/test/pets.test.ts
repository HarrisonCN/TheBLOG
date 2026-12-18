/**
 * L105 / v1.105.0 养宠小记：
 * - pets-core（web = worker 同一份）：字段表校验（虚构声明、类别 / 性格 / 喂养方式枚举、1–12 篇、日期不倒退）、量统计、跨度天数、
 *   一行文字、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/pets（只有已发布）、/api/pets/:slug、站长 PUT / DELETE；
 * - 新路由 /pets/（社区 › 养宠小记）与 /pets/:slug/：转义、小记、「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/pets-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/pets-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const entry = (over: Record<string, unknown> = {}) => ({ date: '2026-10-01', happening: '早晨喂食（虚构）', care: '一小时', felt: '先换水再喂食。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一份养宠小记',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    pet: '小橘猫',
    nest: '阳台小窝',
    category: 'cat',
    temper: 'gentle',
    feed: 'fresh',
    intro: '写下这只宠物想讲什么。',
    fit: '适合短途的人。',
    diary: [entry(), entry({ date: '2026-10-21', happening: '午后晒太阳（虚构）', care: '一小时' }), entry({ date: '2026-11-10', happening: '睡前梳毛（虚构）', care: '五分钟' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, pals: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('pets-core', () => {
  it('合法条目通过；12 篇也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ diary: Array.from({ length: 12 }, () => entry()) as never })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、类别 / 性格 / 喂养方式、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'poem' as never }))).toEqual(['category']);
    expect(paths(base({ temper: 'loud' as never }))).toEqual(['temper']);
    expect(paths(base({ feed: 'sad' as never }))).toEqual(['feed']);
    expect(paths(base({ pet: 'x'.repeat(41) }))).toEqual(['pet']);
    expect(paths(base({ nest: '' }))).toEqual(['nest']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ fit: 'x'.repeat(121) }))).toEqual(['fit']);
  });
  it('小记：1–12 篇、日期格式、事件 / 照料 / 感受长度、日期不能倒退', () => {
    expect(paths(base({ diary: [] as never }))).toEqual(['diary']);
    expect(paths(base({ diary: Array.from({ length: 13 }, () => entry()) as never }))).toEqual(['diary']);
    expect(paths(base({ diary: [entry({ date: '2026/10/01' })] as never }))).toEqual(['diary.0.date']);
    expect(paths(base({ diary: [entry({ happening: '' })] as never }))).toEqual(['diary.0.happening']);
    expect(paths(base({ diary: [entry({ care: 'x'.repeat(41) })] as never }))).toEqual(['diary.0.care']);
    expect(paths(base({ diary: [entry({ felt: 'x'.repeat(81) })] as never }))).toEqual(['diary.0.felt']);
    expect(paths(base({ diary: [entry({ date: '2026-10-05' }), entry({ date: '2026-10-05' }), entry({ date: '2026-10-01' })] as never }))).toEqual(['diary.2.date']);
    expect(C.diaryOrderIssues([{ date: '2026-01-02' }, { date: '2026-01-01' }])[0]!.message).toContain('早于上一次');
  });
  it('量（去重保序）、跨度天数、读出', () => {
    const it_ = base();
    expect(C.cares(it_.diary)).toEqual(['一小时', '五分钟']);
    expect(C.spanDays(it_.diary)).toBe(40);
    expect(C.spanDays([entry()])).toBe(0);
    expect(C.spanDays([])).toBe(0);
    expect(C.diaryLine(it_.diary)).toBe('累计 2 条照料，跨度 40 天，最近一次 2026-11-10');
    expect(C.diaryLine([entry({ happening: '读书' })])).toBe('累计 1 条照料，最近一次 2026-10-01');
  });
  it('摘要有天数、照料的条数和最近一次、没有正文；一行文字；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', pet: '小橘猫', temper: 'gentle', category: 'cat', diary: 3, cares: 2, last: '2026-11-10' });
    expect('intro' in s).toBe(false);
    expect('fit' in s).toBe(false);
    expect(C.petsLine(s)).toBe('小橘猫 · 阳台小窝 · 温和 · 3 篇小记');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('本机收藏清单：解析坏数据、去重、非法地址丢弃', () => {
    expect(C.parseSaves(null)).toEqual([]);
    expect(C.parseSaves('not json')).toEqual([]);
    expect(C.parseSaves('{"a":1}')).toEqual([]);
    expect(C.parseSaves('["a-1","Bad Key","a-1",3,"b"]')).toEqual(['a-1', 'b']);
    expect(C.parseSaves(JSON.stringify(Array.from({ length: 60 }, (_, i) => `s${i}`)))).toHaveLength(50);
  });
  it('加入 / 取消：保序、不改原数组、上限 50、非法地址不变', () => {
    const a = C.toggleSave([], 'q1');
    expect(a).toEqual(['q1']);
    const b = C.toggleSave(a, 'q2');
    expect(b).toEqual(['q1', 'q2']);
    expect(a).toEqual(['q1']);
    expect(C.toggleSave(b, 'q1')).toEqual(['q2']);
    expect(C.toggleSave(b, 'Bad')).toBe(b);
    const full = Array.from({ length: 50 }, (_, i) => `s${i}`);
    expect(C.toggleSave(full, 'new')).toBe(full);
    expect(C.toggleSave(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.saveLine([], 'q')).toBe('还没收藏：喜欢就点「收藏」。');
    expect(C.saveLine(['a', 'b'], 'q')).toBe('你的清单有 2 条，这一条还没收藏。');
    expect(C.saveLine(['a', 'q'], 'q')).toBe('你的清单有 2 条，这一条排在第 2 位。');
    expect(C.saveChip(['q'], 'q')).toBe('已收藏');
    expect(C.saveChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 养宠小记', () => {
    expect(parseRoute('/pets/')).toEqual({ name: 'pets' });
    expect(parseRoute('/pets/commute-corner-cafe/')).toEqual({ name: 'petsitem', slug: 'commute-corner-cafe' });
    expect(routePath({ name: 'petsitem', slug: 'x' } as never)).toBe('/pets/x/');
    expect(sectionOf('pets' as never)?.id).toBe('community');
    expect(findEntry('community', 'pets' as never)?.href).toBe('/pets/');
  });
  it('详情：转义；小记按篇编号、带日期；「收藏」区默认隐藏；提醒指向社区守则', () => {
    const p = renderRoute({ name: 'petsitem', slug: 'test-x' } as never, site, { petsitem: base({ intro: '说明<i>x', fit: '规则<b>', pet: '名字<u>', diary: [entry({ happening: '城<s>' }), entry({ date: '2026-10-09', felt: '一句<q>话', care: '量<z>' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('规则&lt;b&gt;');
    expect(p.main).toContain('名字&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('城&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('data-petsitem="test-x"');
    expect((p.main.match(/class="pn-entry"/g) ?? []).length).toBe(2);
    expect(p.main).toContain('<time datetime="2026-10-09">');
    expect(p.main).toContain('data-pn-want hidden');
    expect(p.main).toContain('性格：温和');
    expect(p.main).toContain('喂养方式：鲜食');
    expect(p.main).toContain('跨度 8 天');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要在公开页面写私人电话');
  });
  it('列表页：卡片带名字 / 住处 / 性格 / 组数 / 最近一次；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', temper: 'calm', category: 'small' }));
    const l = renderRoute({ name: 'pets' } as never, site, { pets: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('小橘猫 · 阳台小窝 · 温和 · 3 篇小记 · 跑步 · 最近一次 2026-11-10');
    expect(l.main).toContain('安静 · 3 篇小记 · 拉伸');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-pets');
    expect(l.main).toContain('data-pn-chip="one"');
    expect(renderRoute({ name: 'pets' } as never, site, { pets: [] } as never).main).toContain('还没有养宠小记。');
    expect(renderRoute({ name: 'petsitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/pets', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 18, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有正文；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/pets');
    const l = r.body as { pals: { slug: string; diary: number; cares: number; last: string }[] };
    expect(l.pals.map((x) => x.slug)).toEqual(['calm-cat', 'lively-dog', 'small-rabbit']);
    expect(l.pals[0]).toMatchObject({ diary: 3, cares: 3, last: '2026-11-03' });
    expect(l.pals[1]).toMatchObject({ diary: 3, cares: 3, last: '2026-11-09' });
    expect(l.pals[2]).toMatchObject({ diary: 2, cares: 2, last: '2026-11-09' });
    expect(JSON.stringify(r.body)).not.toContain('每月做一次');
    expect((await b.handle('GET', '/api/pets/drapn-log')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/pets')).body as { pals: { slug: string }[] };
    for (const s of list.pals) expect(validateItem(((await b.handle('GET', `/api/pets/${s.slug}`)).body as { pal: Item }).pal).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/pets/calm-cat')).body as { pal: Item };
    expect(d.pal.fictional).toBe(true);
    expect(d.pal.diary).toHaveLength(3);
    expect((await b.handle('PUT', '/api/admin/pets/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/pets/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/pets/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/pets/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/pets/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/pets/test-x', base({ diary: [entry({ date: '2026-11-01' }), entry()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/pets', undefined, adm)).body as any).pals.map((x: any) => x.slug)).toContain('drapn-log');
    expect((await b.handle('DELETE', '/api/admin/pets/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/pets/test-x', undefined, adm)).status).toBe(404);
  });
});
