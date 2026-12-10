/**
 * L82 / v1.82.0 笔友信：
 * - penpals-core（web = worker 同一份）：字段表校验（虚构声明、兴趣至少一个、信箱在枚举内、同地距离 ≤ 50 公里）、在途天数按距离算（每 500 公里 +1 天，最多 14 天）、
 *   送达日北京时间 0 点整即到、公开视图（在途：正文清空）、私信不公开、按共同兴趣配对排序；
 * - 演示 mock 与 Worker 同形状：GET /api/penpals（只有公开信箱，摘要带 inTransit / arrives）、/api/penpals/:slug（在途没有正文；私信 404）、站长 PUT / DELETE；
 * - 新路由 /penpals/（社区 › 笔友信）与 /penpals/:slug/：在途只显示路线与预计送达，送达后显示全文，转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/penpals-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/penpals-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '交换冬天的菜谱',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    pen: '豆包',
    from: '柳湾',
    to: '石桥镇',
    km: 420,
    interests: ['做饭', '手写'],
    box: 'open',
    body: '萝卜切滚刀块。\n最后撒一把葱花。',
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);
const NOW = Date.UTC(2026, 11, 10, 12);

describe('penpals-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、信箱、距离、兴趣、正文长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toContain('date');
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ box: 'public' as never }))).toEqual(['box']);
    expect(paths(base({ km: -1 }))).toEqual(['km']);
    expect(paths(base({ km: 20001 }))).toEqual(['km']);
    expect(paths(base({ km: 1.5 }))).toEqual(['km']);
    expect(paths(base({ interests: [] }))).toEqual(['interests']);
    expect(paths(base({ interests: ['a', 'b', 'c', 'd', 'e', 'f'] }))).toEqual(['interests']);
    expect(paths(base({ body: '' }))).toEqual(['body']);
    expect(paths(base({ body: 'x'.repeat(801) }))).toEqual(['body']);
    expect(paths(base({ pen: 'x'.repeat(21) }))).toEqual(['pen']);
  });
  it('同一个地方的距离不超过 50 公里', () => {
    expect(paths(base({ from: '云杉镇', to: '云杉镇', km: 6 }))).toEqual([]);
    expect(paths(base({ from: '云杉镇', to: '云杉镇', km: 51 }))).toEqual(['km']);
  });
  it('在途天数：500 公里以内 1 天，每 500 公里多 1 天，最多 14 天', () => {
    expect(C.transitDays(0)).toBe(1);
    expect(C.transitDays(499)).toBe(1);
    expect(C.transitDays(500)).toBe(2);
    expect(C.transitDays(1800)).toBe(4);
    expect(C.transitDays(3200)).toBe(7);
    expect(C.transitDays(6499)).toBe(13);
    expect(C.transitDays(6500)).toBe(14);
    expect(C.transitDays(20000)).toBe(14);
  });
  it('送达日期与时刻：跨月跨年；送达日北京时间 0 点整即到', () => {
    expect(C.arrivesOn('2026-12-30', 1800)).toBe('2027-01-03');
    expect(C.arrivesOn('2028-02-27', 600)).toBe('2028-02-29');
    expect(C.arrivesAt('2026-12-08', 1800)).toBe(Date.UTC(2026, 11, 11, 16));
    const t = C.arrivesAt('2026-12-08', 1800);
    expect(C.inTransit({ date: '2026-12-08', km: 1800 }, t - 1)).toBe(true);
    expect(C.inTransit({ date: '2026-12-08', km: 1800 }, t)).toBe(false);
    expect(C.daysToArrive({ date: '2026-12-08', km: 1800 }, t - 1)).toBe(1);
    expect(C.daysToArrive({ date: '2026-12-08', km: 1800 }, t - 86_400_001)).toBe(2);
    expect(C.daysToArrive({ date: '2026-12-08', km: 1800 }, t)).toBe(0);
  });
  it('公开视图：在途正文清空、其余原样；送达后全文；不改原对象', () => {
    const it = base({ date: '2026-12-08', km: 1800, body: '秘密内容' });
    const t = C.publicItem(it, NOW);
    expect(t).toMatchObject({ inTransit: true, body: '', from: '柳湾', km: 1800 });
    expect(JSON.stringify(t)).not.toContain('秘密内容');
    expect(C.publicItem(it, C.arrivesAt('2026-12-08', 1800))).toMatchObject({ inTransit: false, body: '秘密内容' });
    expect(it.body).toBe('秘密内容');
    expect(it.inTransit).toBeUndefined();
  });
  it('公开信箱与私信分开：只有「已发布 + 公开信箱」才公开', () => {
    expect(C.isPublic(base())).toBe(true);
    expect(C.isPublic(base({ box: 'private' }))).toBe(false);
    expect(C.isPublic(base({ status: 'draft' }))).toBe(false);
  });
  it('按兴趣配对：共同兴趣个数忽略大小写与空格；多的在前，一样多保持原顺序；没选兴趣原样', () => {
    expect(C.matchScore(['读书', ' Tea '], ['tea', '读书', '读书'])).toBe(2);
    expect(C.matchScore([], ['读书'])).toBe(0);
    const l = [
      { slug: 'a', interests: ['做饭'] },
      { slug: 'b', interests: ['读书', '手写'] },
      { slug: 'c', interests: ['手写'] },
      { slug: 'd', interests: ['读书'] },
    ];
    expect(C.rankByInterests(l, ['读书', '手写']).map((x) => x.slug)).toEqual(['b', 'c', 'd', 'a']);
    expect(C.rankByInterests(l, []).map((x) => x.slug)).toEqual(['a', 'b', 'c', 'd']);
    expect(C.allInterests(l)).toEqual(['读书', '手写', '做饭']);
  });
  it('路线文字、摘要与排序', () => {
    expect(C.routeLabel(base())).toBe('从 柳湾 寄往 石桥镇 · 约 420 公里 · 路上 1 天');
    expect(summarize(base(), NOW)).toMatchObject({ slug: 'test-x', pen: '豆包', arrives: '2026-12-02', inTransit: false, interests: ['做饭', '手写'] });
    expect(summarize(base({ date: '2026-12-08', km: 1800 }), NOW).inTransit).toBe(true);
    expect('body' in summarize(base(), NOW)).toBe(false);
    expect(sortItems([base({ slug: 'a', date: '2025-01-01' }), base({ slug: 'b', date: '2025-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 笔友信', () => {
    expect(parseRoute('/penpals/')).toEqual({ name: 'penpals' });
    expect(parseRoute('/penpals/slow-train/')).toEqual({ name: 'penletter', slug: 'slow-train' });
    expect(routePath({ name: 'penletter', slug: 'x' } as never)).toBe('/penpals/x/');
    expect(sectionOf('penpals' as never)?.id).toBe('community');
    expect(findEntry('community', 'penpals' as never)?.href).toBe('/penpals/');
  });
  it('详情页（在途）：只有路线、兴趣和预计送达，没有正文；交互区默认隐藏；提示私信不在这里', () => {
    const it = C.publicItem(base({ date: '2026-12-08', km: 1800, body: '不能出现的正文', from: '<b>柳湾</b>' }), NOW);
    const p = renderRoute({ name: 'penletter', slug: 'test-x' } as never, site, { penletter: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('这封信还在路上');
    expect(p.main).toContain('&lt;b&gt;柳湾&lt;/b&gt;');
    expect(p.main).not.toContain('<b>柳湾</b>');
    expect(p.main).toContain('2026-12-12');
    expect(p.main).not.toContain('不能出现的正文');
    expect(p.main).toContain('data-penletter="test-x"');
    expect(p.main).toContain('data-km="1800"');
    expect(p.main).toContain('data-pp-tools hidden');
    expect(p.main).toContain('私信不会出现在这里');
  });
  it('详情页（已送达）：全文分段并转义，没有倒计时区', () => {
    const it = C.publicItem(base({ body: '第一段<i>x</i>\n第二段' }), NOW);
    const p = renderRoute({ name: 'penletter', slug: 'test-x' } as never, site, { penletter: it } as never);
    expect(p.main).toContain('<p>第一段&lt;i&gt;x&lt;/i&gt;</p>');
    expect(p.main).toContain('<p>第二段</p>');
    expect(p.main).not.toContain('<i>x</i>');
    expect(p.main).not.toContain('这封信还在路上');
    expect(p.main).not.toContain('data-pp-tools');
    expect(p.main).toContain('路上 1 天');
  });
  it('列表页：「在路上」在前，「已送达」在后；卡片带兴趣；配对区默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'moving', date: '2026-12-08', km: 1800 }), NOW);
    const b = summarize(base({ slug: 'done', interests: ['读书<x>'] }), NOW);
    const l = renderRoute({ name: 'penpals' } as never, site, { penpals: [b, a] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main.indexOf('>在路上<')).toBeLessThan(l.main.indexOf('>已送达<'));
    expect(l.main.indexOf('/penpals/moving/')).toBeLessThan(l.main.indexOf('/penpals/done/'));
    expect(l.main).toContain('预计 2026-12-12 送达');
    expect(l.main).toContain('data-interests="读书&lt;x&gt;"');
    expect(l.main).not.toContain('读书<x>');
    expect(l.main).toContain('data-penpals');
    expect(l.main).toContain('data-pp-match hidden');
    expect(renderRoute({ name: 'penpals' } as never, site, { penpals: [] } as never).main).toContain('公开信箱里还没有信。');
    expect(renderRoute({ name: 'penletter', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/penpals', () => {
  const api = (now = NOW) => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(now) });
  it('示例：只有公开信箱、按寄出日期倒序；摘要带 inTransit 且没有正文；私信和草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/penpals');
    const l = r.body as { letters: { slug: string; inTransit: boolean }[] };
    expect(l.letters.map((x) => `${x.slug}:${x.inTransit}`)).toEqual(['same-town:false', 'lighthouse-postcard:true', 'slow-train:true', 'winter-recipes:false', 'star-map:false']);
    expect(JSON.stringify(r.body)).not.toContain('萝卜');
    expect((await b.handle('GET', '/api/penpals/private-reply')).status).toBe(404);
    expect((await b.handle('GET', '/api/penpals/draft-letter')).status).toBe(404);
  });
  it('在途：公开详情没有正文；送达那一刻（北京时间 0 点整）才有；站长随时看得到全文和私信', async () => {
    const moving = await api().handle('GET', '/api/penpals/lighthouse-postcard');
    expect(moving.status).toBe(200);
    expect((moving.body as any).letter).toMatchObject({ inTransit: true, body: '', km: 1800 });
    expect(JSON.stringify(moving.body)).not.toContain('灯塔，傍晚');
    const t = C.arrivesAt('2026-12-08', 1800);
    expect(((await api(t - 1).handle('GET', '/api/penpals/lighthouse-postcard')).body as any).letter.inTransit).toBe(true);
    const done = (await api(t).handle('GET', '/api/penpals/lighthouse-postcard')).body as any;
    expect(done.letter.inTransit).toBe(false);
    expect(done.letter.body).toContain('灯塔');
    const b = api();
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    const full = (await b.handle('GET', '/api/admin/penpals/lighthouse-postcard', undefined, adm)).body as any;
    expect(full.letter.body).toContain('灯塔');
    expect(full.letter.inTransit).toBeUndefined();
    expect(((await b.handle('GET', '/api/admin/penpals/private-reply', undefined, adm)).body as any).letter.box).toBe('private');
    const all = ((await b.handle('GET', '/api/admin/penpals', undefined, adm)).body as any).letters.map((x: any) => x.slug);
    expect(all).toContain('private-reply');
    expect(all).toContain('draft-letter');
  });
  it('示例全部合法且虚构；站长 PUT / DELETE；非站长 401；校验失败 400（没有兴趣）', async () => {
    const b = api();
    for (const s of ['same-town', 'winter-recipes']) {
      const it = ((await b.handle('GET', `/api/penpals/${s}`)).body as { letter: Item }).letter;
      expect(it.fictional).toBe(true);
    }
    expect((await b.handle('PUT', '/api/admin/penpals/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/penpals/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/penpals/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/penpals/test-x', base({ box: 'private' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/penpals/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/penpals/test-x', base({ interests: [] }), adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/penpals/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/penpals/test-x', undefined, adm)).status).toBe(404);
  });
});
