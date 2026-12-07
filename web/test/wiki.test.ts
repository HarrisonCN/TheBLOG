/**
 * L75 / v1.75.0 社区维基：
 * - wiki-core（web = worker 同一份）：字段表校验（虚构声明、修订版编号与日期递增、互链）、[[互链]] 解析、逐段差异、被引用列表；
 * - 演示 mock 与 Worker 同形状：GET /api/wiki、/api/wiki/:slug、站长 PUT / DELETE /api/admin/wiki/:slug；
 * - 新路由 /wiki/（社区 › 社区维基）与 /wiki/:slug/：列表卡片、详情（正文互链、修订历史、版本差异）、转义、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/wiki-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/wiki-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';
import { seed } from '../src/demo/seed-wiki';

const base = (over: Partial<Item> = {}): Item => ({ ...structuredClone({
  "slug": "getting-started",
  "title": "新人入门",
  "summary": "刚来社区先看这一页：怎么逛、怎么发言、遇到问题找谁。",
  "fictional": true,
  "date": "2026-11-20",
  "status": "published",
  "topic": "guide",
  "tags": [
    "入门",
    "新人"
  ],
  "revisions": [
    {
      "rev": 1,
      "date": "2026-10-02",
      "editor": "阿禾",
      "note": "建立词条",
      "body": [
        "欢迎来到社区。先逛逛各个栏目，不用急着发言。",
        "有问题可以去问答区发帖。"
      ]
    },
    {
      "rev": 2,
      "date": "2026-10-25",
      "editor": "小满",
      "note": "补充提问方法",
      "body": [
        "欢迎来到社区。先逛逛各个栏目，不用急着发言。",
        "有问题可以去问答区发帖，提问前先读 [[how-to-ask]]。",
        "发帖前看一眼社区守则，守则很短。"
      ]
    },
    {
      "rev": 3,
      "date": "2026-11-20",
      "editor": "夏至",
      "note": "补充排版与术语入口",
      "body": [
        "欢迎来到社区。先逛逛各个栏目，不用急着发言。",
        "有问题可以去问答区发帖，提问前先读 [[how-to-ask]]。",
        "想把文章排得好看，可以看 [[markdown-basics]]。",
        "发帖前看一眼社区守则，守则很短。",
        "想了解常见说法，比如「连续打卡」，见 [[streak|连续打卡的算法]]。"
      ]
    }
  ]
}), slug: 'test-x', status: 'published', ...over }) as unknown as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown, known?: string[]) => validateItem(x, known).issues.map((i) => i.path);
const known = ['how-to-ask', 'markdown-basics', 'streak'];
const rv = (rev: number, date: string, body: string[]) => ({ rev, date, editor: '甲', note: '修改', body });

describe('wiki-core', () => {
  it('合法条目通过（带互链检查）', () => {
    expect(validateItem(base(), known).issues).toEqual([]);
    expect(validateItem(base()).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、日期、状态、分类、标签', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ title: '' }))).toEqual(['title']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ date: '2026/10/01' }))).toEqual(['date']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ topic: 'nope' as never }))).toEqual(['topic']);
    expect(paths(base({ tags: ['a', 'b', 'c', 'd', 'e', 'f'] }))).toEqual(['tags']);
  });
  it('修订版：1–8 个、版本号逐版递增、日期不倒退、正文 1–12 段', () => {
    const r1 = rv(1, '2026-10-01', ['甲']);
    expect(paths(base({ revisions: [] }))).toEqual(['revisions']);
    expect(paths(base({ revisions: Array.from({ length: 9 }, (_, i) => rv(i + 1, '2026-10-01', ['甲'])) }))).toEqual(['revisions']);
    expect(paths(base({ revisions: [r1, rv(1, '2026-10-02', ['乙'])] }))).toEqual(['revisions.1.rev']);
    expect(paths(base({ revisions: [rv(2, '2026-10-02', ['甲']), rv(3, '2026-10-01', ['乙'])] }))).toEqual(['revisions.1.date']);
    expect(paths(base({ revisions: [{ ...r1, body: [] }] }))).toEqual(['revisions.0.body']);
    expect(paths(base({ revisions: [{ ...r1, rev: 0 }] }))).toEqual(['revisions.0.rev']);
    expect(paths(base({ revisions: [{ ...r1, date: '10-01' }] }))).toEqual(['revisions.0.date']);
  });
  it('互链：不能链接自己；已发布词条不能链到不存在的词条，草稿可以先写后补；不传 known 不检查', () => {
    const withLink = (s: string, status: 'published' | 'draft' = 'published') => base({ status, revisions: [rv(1, '2026-10-01', [s])] });
    expect(paths(withLink('见 [[test-x]]'))).toEqual(['revisions']);
    expect(paths(withLink('见 [[ghost]]'), known)).toEqual(['revisions']);
    expect(paths(withLink('见 [[ghost]]', 'draft'), known)).toEqual([]);
    expect(paths(withLink('见 [[ghost]]'))).toEqual([]);
    expect(paths(withLink('见 [[streak|连续]]'), known)).toEqual([]);
    expect(paths(withLink('旧版链到 [[ghost]]'), known)).toEqual(['revisions']);
    const old = base({ revisions: [rv(1, '2026-10-01', ['旧版链到 [[ghost]]']), rv(2, '2026-10-02', ['新版没有链接'])] });
    expect(paths(old, known)).toEqual([]);
  });
  it('互链解析：segments / linksOf / plain', () => {
    expect(C.segments('前 [[a-b]] 中 [[c|显示]] 后')).toEqual([
      { t: 'text', s: '前 ' }, { t: 'link', slug: 'a-b', label: 'a-b' }, { t: 'text', s: ' 中 ' }, { t: 'link', slug: 'c', label: '显示' }, { t: 'text', s: ' 后' },
    ]);
    expect(C.segments('[[Bad Slug]] [[ ]] [[x|]]')).toEqual([{ t: 'text', s: '[[Bad Slug]] [[ ]] [[x|]]' }]);
    expect(C.segments('没有链接')).toEqual([{ t: 'text', s: '没有链接' }]);
    expect(C.linksOf(['[[a]] [[b]]', '[[a]] [[c|名]]'])).toEqual(['a', 'b', 'c']);
    expect(C.plain('见 [[a]] 和 [[b|乙]]')).toBe('见 a 和 乙');
  });
  it('当前版本 = 编号最大的修订版', () => {
    expect(C.currentRev({ revisions: [rv(2, '2026-10-02', ['b']), rv(5, '2026-10-03', ['c']), rv(3, '2026-10-02', ['d'])] }).rev).toBe(5);
  });
  it('逐段差异', () => {
    expect(C.diffParas(['a', 'b'], ['a', 'b'])).toEqual([{ op: '=', text: 'a' }, { op: '=', text: 'b' }]);
    expect(C.diffParas([], ['x'])).toEqual([{ op: '+', text: 'x' }]);
    expect(C.diffParas(['x'], [])).toEqual([{ op: '-', text: 'x' }]);
    expect(C.diffParas(['a', 'b', 'c'], ['a', 'c', 'd'])).toEqual([{ op: '=', text: 'a' }, { op: '-', text: 'b' }, { op: '=', text: 'c' }, { op: '+', text: 'd' }]);
    expect(C.diffParas(['a', 'b'], ['a', 'x'])).toEqual([{ op: '=', text: 'a' }, { op: '-', text: 'b' }, { op: '+', text: 'x' }]);
    expect(C.diffStat(C.diffParas(['a', 'b', 'c'], ['a', 'c', 'd']))).toBe('新增 1 段 · 删除 1 段 · 未变 2 段');
    expect(C.diffStat(C.diffParas(['a'], ['a']))).toBe('两个版本的正文完全相同');
  });
  it('被引用与失效互链', () => {
    const mk = (slug: string, body: string[], status: 'published' | 'draft' = 'published') => ({ slug, status, revisions: [rv(1, '2026-10-01', body)] });
    const list = [mk('a', ['[[b]]']), mk('b', ['[[a]] [[ghost]]']), mk('c', ['[[a]]'], 'draft'), mk('d', ['[[c]]'])];
    expect(C.backlinks(list, 'a')).toEqual(['b']);
    expect(C.backlinks(list, 'b')).toEqual(['a']);
    expect(C.brokenLinks(list)).toEqual([{ from: 'b', to: 'ghost' }, { from: 'd', to: 'c' }]);
  });
  it('摘要与排序', () => {
    expect(summarize(base())).toMatchObject({ slug: 'test-x', topic: 'guide', revs: 3, editors: 3, updated: '2026-11-20', links: 3 });
    expect(sortItems([base({ slug: 'a', date: '2026-01-01' }), base({ slug: 'b', date: '2026-02-01' })]).map((x) => x.slug)).toEqual(['b', 'a']);
  });
  it('演示数据：已发布词条互链都能解析，草稿允许保留未写的链接', () => {
    const items = seed().items;
    expect(C.brokenLinks(items)).toEqual([]);
    expect(C.backlinks(items, 'getting-started')).toEqual(['corner-bookshop', 'streak']);
    const draft = items.find((x) => x.status === 'draft')!;
    expect(C.linksOf(C.currentRev(draft).body)).toContain('not-yet-written');
  });
});

describe('路由与页面', () => {
  it('路由往返；社区 › 社区维基', () => {
    expect(parseRoute('/wiki/')).toEqual({ name: 'wiki' });
    expect(parseRoute('/wiki/how-to-ask/')).toEqual({ name: 'wikientry', slug: 'how-to-ask' });
    expect(routePath({ name: 'wikientry', slug: 'x' } as never)).toBe('/wiki/x/');
    expect(sectionOf('wiki' as never)?.id).toBe('community');
    expect(findEntry('community', 'wiki' as never)?.href).toBe('/wiki/');
  });
  it('详情页：虚构声明、简介与正文转义、互链成站内链接、修订历史、最新差异', () => {
    const it = base({ summary: '<b>简介</b>' });
    it.revisions[2]!.body[0] = '<i>正文</i> 见 [[streak|<u>连续</u>]]';
    const p = renderRoute({ name: 'wikientry', slug: 'test-x' } as never, site, { wikientry: it } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('&lt;b&gt;简介&lt;/b&gt;');
    expect(p.main).not.toContain('<b>简介</b>');
    expect(p.main).toContain('&lt;i&gt;正文&lt;/i&gt;');
    expect(p.main).not.toContain('<i>正文</i>');
    expect(p.main).toMatch(/<a class="wk-link" href="[^"]*\/wiki\/streak\/">&lt;u&gt;连续&lt;\/u&gt;<\/a>/);
    expect((p.main.match(/<li data-rev="/g) ?? []).length).toBe(3);
    expect(p.main.indexOf('data-rev="3"')).toBeLessThan(p.main.indexOf('data-rev="1"'));
    expect(p.main).toContain('第 2 版 → 第 3 版：新增 3 段 · 删除 1 段 · 未变 2 段');
    expect(p.main).toContain('wk-diff__add');
    expect(p.main).toContain('data-wk-cmp hidden');
    expect(p.main).toContain('data-wiki="test-x"');
  });
  it('只有一个版本：没有可对比的修改，也没有对比表单', () => {
    const p = renderRoute({ name: 'wikientry', slug: 'test-x' } as never, site, { wikientry: base({ revisions: [rv(1, '2026-10-01', ['只有一版'])] }) } as never);
    expect(p.main).toContain('还没有可对比的修改');
    expect(p.main).not.toContain('data-wk-cmp');
  });
  it('列表页卡片；空列表与 404', () => {
    const l = renderRoute({ name: 'wiki' } as never, site, { wiki: [summarize(base())] } as never);
    expect(l.main).toContain('/wiki/test-x/');
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(1);
    expect(l.main).toContain('指南 · 3 个版本 · 3 位编辑 · 2026-11-20 更新');
    expect(renderRoute({ name: 'wiki' } as never, site, { wiki: [] } as never).main).toContain('还没有词条。');
    expect(renderRoute({ name: 'wikientry', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/wiki', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 7, 12)) });
  it('示例：已发布按日期倒序、全部合法且虚构、草稿不公开', async () => {
    const b = api();
    const l = (await b.handle('GET', '/api/wiki')).body as { entries: { slug: string }[] };
    expect(l.entries.map((x) => x.slug)).toEqual(['streak', 'getting-started', 'how-to-ask', 'markdown-basics', 'corner-bookshop']);
    const slugs = seed().items.map((x) => x.slug);
    for (const s of l.entries) {
      const it = ((await b.handle('GET', `/api/wiki/${s.slug}`)).body as { entry: Item }).entry;
      expect(validateItem(it, slugs.filter((x) => x !== s.slug)).issues).toEqual([]);
      expect(it.fictional).toBe(true);
    }
    expect((await b.handle('GET', '/api/wiki/draft-cheatsheet')).status).toBe(404);
  });
  it('站长 PUT / DELETE；非站长 401；校验失败 400（失效互链）', async () => {
    const b = api();
    expect((await b.handle('PUT', '/api/admin/wiki/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/wiki/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/wiki/test-x')).status).toBe(200);
    const ghost = base({ revisions: [rv(1, '2026-10-01', ['见 [[ghost-page]]'])] });
    expect((await b.handle('PUT', '/api/admin/wiki/test-x', ghost, adm)).status).toBe(400);
    expect((await b.handle('PUT', '/api/admin/wiki/test-x', { ...ghost, status: 'draft' }, adm)).status).toBe(200);
    expect((await b.handle('DELETE', '/api/admin/wiki/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/wiki/test-x')).status).toBe(404);
  });
});
