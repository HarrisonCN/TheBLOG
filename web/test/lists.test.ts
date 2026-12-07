/**
 * L78 / v1.78.0 推荐清单：
 * - lists-core（web = worker 同一份）：字段表校验（虚构声明、条目编号与名称不重复、3–12 项）、本机收藏的读出与切换、本机条目顺序的读出（丢未知、补新增）、上移 / 下移、还原判断；
 * - 演示 mock 与 Worker 同形状：GET /api/lists、/api/lists/:slug、站长 PUT / DELETE /api/admin/lists/:slug；
 * - 新路由 /lists/（专题 › 推荐清单）与 /lists/:slug/：按类别分组的列表、详情（条目按整理人的顺序）、转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/lists-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/lists-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "winter-books",
  "title": "冬天窝在家读的五本书",
  "summary": "虚构示例：节奏慢、读完心里暖一点的书。",
  "fictional": true,
  "date": "2026-12-05",
  "status": "published",
  "cat": "book",
  "curator": "阿禾",
  "entries": [
    {
      "id": "e1",
      "name": "《山脚的信》（虚构）",
      "note": "一封封慢慢写的信，适合睡前读两页。"
    },
    {
      "id": "e2",
      "name": "《渡口早班船》（虚构）",
      "note": "短篇合集，每篇十分钟能读完。"
    },
    {
      "id": "e3",
      "name": "《旧书店的猫》（虚构）",
      "note": "温吞的日常，没有什么大事发生。"
    },
    {
      "id": "e4",
      "name": "《河湾笔记》（虚构）",
      "note": "一年四季的散步记录。"
    },
    {
      "id": "e5",
      "name": "《晚饭之前》（虚构）",
      "note": "写做饭和等人的小散文。"
    }
  ]
}), slug: 'test-x', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('lists-core', () => {
  it('合法条目通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、类别、整理人', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toEqual(['date']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ cat: 'x' as never }))).toEqual(['cat']);
    expect(paths(base({ curator: '' }))).toEqual(['curator']);
  });
  it('条目：3–12 项、编号唯一、名称唯一、理由不超长', () => {
    const e = base().entries;
    expect(paths(base({ entries: e.slice(0, 2) }))).toEqual(['entries']);
    expect(paths(base({ entries: Array.from({ length: 13 }, (_, i) => ({ id: 'e' + i, name: 'n' + i, note: 'x' })) }))).toEqual(['entries']);
    expect(paths(base({ entries: [e[0]!, e[1]!, { ...e[2]!, id: e[0]!.id }] }))).toEqual(['entries.2.id']);
    expect(paths(base({ entries: [e[0]!, e[1]!, { ...e[2]!, name: e[0]!.name }] }))).toEqual(['entries.2.name']);
    expect(paths(base({ entries: [e[0]!, e[1]!, { ...e[2]!, note: 'x'.repeat(101) }] }))).toEqual(['entries.2.note']);
  });
  it('本机收藏：只留合法地址并去重；列表页只认存在的清单；再点一次取消', () => {
    expect(C.readFav(['a', 'a', 'Bad Slug', 5, 'b-c'])).toEqual(['a', 'b-c']);
    expect(C.readFav('nope')).toEqual([]);
    expect(C.readFav(null)).toEqual([]);
    expect(C.readFav(Array.from({ length: 150 }, (_, i) => 's' + i)).length).toBe(100);
    expect(C.parseFav(['a', 'zzz', 'b'], ['a', 'b'])).toEqual(['a', 'b']);
    expect(C.toggleFav(['a'], 'b')).toEqual(['a', 'b']);
    expect(C.toggleFav(['a', 'b'], 'a')).toEqual(['b']);
    expect(C.FAV_KEY).toBe('ck:lists:fav');
    expect(C.ORDER_KEY('x')).toBe('ck:lists:order:x');
  });
  it('本机顺序：丢掉未知和重复的编号，新增的条目补在最后；上移 / 下移到头尾不动；还原判断', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(C.parseOrder(['c', 'a', 'c', 'zzz', 5], ids)).toEqual(['c', 'a', 'b', 'd']);
    expect(C.parseOrder('nope', ids)).toEqual(ids);
    expect(C.parseOrder(null, ids)).toEqual(ids);
    expect(C.parseOrder(['a', 'b', 'c'], ids)).toEqual(ids);
    expect(C.moveEntry(ids, 'b', -1)).toEqual(['b', 'a', 'c', 'd']);
    expect(C.moveEntry(ids, 'b', 1)).toEqual(['a', 'c', 'b', 'd']);
    expect(C.moveEntry(ids, 'a', -1)).toEqual(ids);
    expect(C.moveEntry(ids, 'd', 1)).toEqual(ids);
    expect(C.moveEntry(ids, 'zzz', 1)).toEqual(ids);
    expect(C.moveEntry(ids, 'b', 1)).not.toBe(ids);
    expect(C.isOriginal(ids, ids)).toBe(true);
    expect(C.isOriginal(['b', 'a', 'c', 'd'], ids)).toBe(false);
    expect(C.isOriginal(['a', 'b'], ids)).toBe(false);
    const es = ids.map((id) => ({ id }));
    expect(C.arrange(es, ['d', 'a']).map((x) => x.id)).toEqual(['d', 'a', 'b', 'c']);
  });
  it('摘要与排序', () => {
    expect(summarize(base())).toMatchObject({ slug: 'test-x', cat: 'book', curator: '阿禾', count: 5, first: '《山脚的信》（虚构）' });
    expect(sortItems([base({ slug: 'a', date: '2026-01-01' }), base({ slug: 'b', date: '2026-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});

describe('路由与页面', () => {
  it('路由往返；专题 › 推荐清单', () => {
    expect(parseRoute('/lists/')).toEqual({ name: 'lists' });
    expect(parseRoute('/lists/winter-books/')).toEqual({ name: 'reclist', slug: 'winter-books' });
    expect(routePath({ name: 'reclist', slug: 'x' } as never)).toBe('/lists/x/');
    expect(sectionOf('lists' as never)?.id).toBe('curation');
    expect(findEntry('curation', 'lists' as never)?.href).toBe('/lists/');
  });
  it('详情页：虚构声明、转义、条目按整理人的顺序、交互区默认隐藏', () => {
    const it = base({ summary: '<b>简介</b>' });
    it.entries[0]!.name = '<u>书</u>';
    it.entries[1]!.note = '<i>理由</i>';
    const p = renderRoute({ name: 'reclist', slug: 'test-x' } as never, site, { reclist: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('&lt;b&gt;简介&lt;/b&gt;');
    expect(p.main).not.toContain('<b>简介</b>');
    expect(p.main).toContain('&lt;u&gt;书&lt;/u&gt;');
    expect(p.main).not.toContain('<u>书</u>');
    expect(p.main).toContain('&lt;i&gt;理由&lt;/i&gt;');
    expect(p.main).toContain('data-reclist="test-x"');
    expect([...p.main.matchAll(/data-entry="(\w+)"/g)].map((m) => m[1])).toEqual(['e1', 'e2', 'e3', 'e4', 'e5']);
    expect(p.main).toContain('data-ls-tools hidden');
    expect(p.main).toContain('data-ls-reset hidden');
  });
  it('列表页：按类别分组（书在影视前）；空列表与 404', () => {
    const l = renderRoute({ name: 'lists' } as never, site, { lists: [summarize(base({ slug: 'v', cat: 'video' })), summarize(base())] } as never);
    expect(l.main).toContain('/lists/test-x/');
    expect(l.main).toContain('/lists/v/');
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main.indexOf('>书<')).toBeLessThan(l.main.indexOf('>影视<'));
    expect(l.main).toContain('书 · 阿禾 整理 · 5 项 · 第一项：《山脚的信》（虚构）');
    expect(l.main).toContain('data-ls-favbox hidden');
    expect(l.main).toContain('data-reclists');
    expect(renderRoute({ name: 'lists' } as never, site, { lists: [] } as never).main).toContain('还没有清单。');
    expect(renderRoute({ name: 'reclist', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/lists', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 7, 12)) });
  it('示例：已发布按日期倒序、全部合法且虚构、草稿不公开', async () => {
    const b = api();
    const l = (await b.handle('GET', '/api/lists')).body as { lists: { slug: string }[] };
    expect(l.lists.map((x) => x.slug)).toEqual(['winter-books', 'cozy-series', 'writing-music', 'desk-tools', 'handy-goods']);
    for (const s of l.lists) {
      const it = ((await b.handle('GET', `/api/lists/${s.slug}`)).body as { list: Item }).list;
      expect(validateItem(it).issues).toEqual([]);
      expect(it.fictional).toBe(true);
    }
    expect((await b.handle('GET', '/api/lists/draft-list')).status).toBe(404);
  });
  it('站长 PUT / DELETE；非站长 401；校验失败 400（条目名称重复）', async () => {
    const b = api();
    expect((await b.handle('PUT', '/api/admin/lists/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/lists/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/lists/test-x')).status).toBe(200);
    const e = base().entries;
    expect((await b.handle('PUT', '/api/admin/lists/test-x', base({ entries: [e[0]!, e[1]!, { ...e[2]!, name: e[0]!.name }] }), adm)).status).toBe(400);
    expect((await b.handle('DELETE', '/api/admin/lists/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/lists/test-x')).status).toBe(404);
  });
});
