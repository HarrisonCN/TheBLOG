/**
 * L85 / v1.85.0 心愿墙：
 * - wishes-core（web = worker 同一份）：字段表校验（虚构声明、分类 / 大小在枚举内、已实现必须有结果、待实现不能带结果或帮忙的人）、状态、统计；
 * - 演示 mock 与 Worker 同形状：GET /api/wishes（只有已发布）、/api/wishes/:slug、站长 PUT / DELETE；
 * - 新路由 /wishes/（社区 › 心愿墙）与 /wishes/:slug/：转义、已实现晒结果、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/wishes-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/wishes-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '想要一个会唱歌的车铃',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    nick: '小满',
    category: 'make',
    size: 'small',
    granted: false,
    intro: '想让旧车铃发出三个音。',
    ...over,
  }) as Item;
const done = (over: Partial<Item> = {}): Item => base({ granted: true, result: '改好了，三个音。', helper: '松子', ...over });
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('wishes-core', () => {
  it('合法条目通过：待实现不带结果，已实现带结果，帮忙的人可以没有', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(done()).issues).toEqual([]);
    const { helper: _h, ...nohelper } = done();
    expect(validateItem(nohelper).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、分类、大小、是否已实现、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ nick: '' }))).toEqual(['nick']);
    expect(paths(base({ nick: 'x'.repeat(13) }))).toEqual(['nick']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ category: 'money' as never }))).toEqual(['category']);
    expect(paths(base({ size: 'huge' as never }))).toEqual(['size']);
    expect(paths(base({ granted: 'yes' as never }))).toEqual(['granted']);
    expect(paths(base({ intro: '' }))).toEqual(['intro']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(done({ result: 'x'.repeat(301) }))).toEqual(['result']);
  });
  it('已实现必须写结果；待实现不能带结果或帮忙的人', () => {
    expect(paths(base({ granted: true }))).toEqual(['result']);
    expect(paths(done({ result: '  ' }))).toEqual(['result']);
    expect(paths(base({ result: '已经好了' }))).toEqual(['result']);
    expect(paths(base({ helper: '松子' }))).toEqual(['helper']);
  });
  it('状态、标签、分类大小一行、统计', () => {
    expect(C.stateOf(base())).toBe('open');
    expect(C.stateOf(done())).toBe('granted');
    expect(C.STATE_LABEL).toEqual({ open: '待实现', granted: '已实现' });
    expect(C.sizeLine(base())).toBe('手作 · 一小时内');
    expect(C.sizeLine(base({ category: 'learn', size: 'big' }))).toBe('学习 · 一个周末');
    expect(C.allCategories([{ category: 'a' }, { category: 'b' }, { category: 'b' }])).toEqual(['b', 'a']);
    expect(C.grantedLine([])).toBe('');
    expect(C.grantedLine([{ granted: true }, { granted: false }, { granted: false }])).toBe('1 / 3 已实现');
  });
  it('摘要不含心愿内容与结果；公开与排序', () => {
    const s = summarize(done());
    expect(s).toMatchObject({ nick: '小满', category: 'make', size: 'small', granted: true });
    expect('intro' in s).toBe(false);
    expect('result' in s).toBe(false);
    expect('helper' in s).toBe(false);
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 心愿墙', () => {
    expect(parseRoute('/wishes/')).toEqual({ name: 'wishes' });
    expect(parseRoute('/wishes/wish-bike-bell/')).toEqual({ name: 'wishitem', slug: 'wish-bike-bell' });
    expect(routePath({ name: 'wishitem', slug: 'x' } as never)).toBe('/wishes/x/');
    expect(sectionOf('wishes' as never)?.id).toBe('community');
    expect(findEntry('community', 'wishes' as never)?.href).toBe('/wishes/');
  });
  it('待实现详情：心愿转义、有认领按钮（默认隐藏）、没有结果一节、指向社区守则', () => {
    const p = renderRoute({ name: 'wishitem', slug: 'test-x' } as never, site, { wishitem: base({ intro: '说明<b>x</b>' }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;b&gt;x&lt;/b&gt;');
    expect(p.main).not.toContain('<b>x</b>');
    expect(p.main).toContain('待实现');
    expect(p.main).toContain('data-wishitem="test-x"');
    expect(p.main).toContain('data-granted="0"');
    expect(p.main).toContain('data-wi-claim');
    expect(p.main).not.toContain('实现后的结果');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不收集任何联系方式');
  });
  it('已实现详情：晒出结果和帮忙的人（转义），没有认领按钮', () => {
    const p = renderRoute({ name: 'wishitem', slug: 'test-x' } as never, site, { wishitem: done({ result: '好了<i>', helper: '松<子>' }) } as never);
    expect(p.main).toContain('实现后的结果');
    expect(p.main).toContain('好了&lt;i&gt;');
    expect(p.main).toContain('帮忙的人：松&lt;子&gt;');
    expect(p.main).toContain('data-granted="1"');
    expect(p.main).not.toContain('data-wi-claim');
    expect(p.main).toContain('已实现');
  });
  it('列表页：卡片带昵称 / 分类 / 大小 / 状态；统计；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(done({ slug: 'two', category: 'learn', size: 'big' }));
    const l = renderRoute({ name: 'wishes' } as never, site, { wishes: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('小满 · 手作 · 一小时内');
    expect(l.main).toContain('小满 · 学习 · 一个周末');
    expect(l.main).toContain('data-state="open">待实现');
    expect(l.main).toContain('data-state="granted">已实现');
    expect(l.main).toContain('1 / 2 已实现');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-wishes');
    expect(l.main).toContain('data-wi-filter hidden');
    expect(renderRoute({ name: 'wishes' } as never, site, { wishes: [] } as never).main).toContain('还没有心愿。');
    expect(renderRoute({ name: 'wishitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/wishes', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 10, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有心愿内容和结果；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/wishes');
    const l = r.body as { wishes: { slug: string }[] };
    expect(l.wishes.map((x) => x.slug)).toEqual(['wish-bike-bell', 'wish-pasta-sauce', 'wish-chess-opening', 'wish-study-plan']);
    expect(JSON.stringify(r.body)).not.toContain('空盘子');
    expect((await b.handle('GET', '/api/wishes/draft-wish')).status).toBe(404);
  });
  it('详情含结果；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const d = (await b.handle('GET', '/api/wishes/wish-pasta-sauce')).body as { wish: Item };
    expect(d.wish.fictional).toBe(true);
    expect(d.wish.result).toContain('空盘子');
    expect((await b.handle('PUT', '/api/admin/wishes/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/wishes/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/wishes/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/wishes/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/wishes/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/wishes/test-x', base({ granted: true }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/wishes', undefined, adm)).body as any).wishes.map((x: any) => x.slug)).toContain('draft-wish');
    expect((await b.handle('DELETE', '/api/admin/wishes/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/wishes/test-x', undefined, adm)).status).toBe(404);
  });
});
