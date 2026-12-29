/**
 * L117 / v1.117.0 事故复盘：
 * - postmortems-core（web = worker 同一份）：字段表校验（虚构声明、来源 / 类别 / 严重度枚举、标签、1–5 个节点、每段 ≤ 40 行、名字不重复）、
 *   行数统计、一行文字、语言统计、复制读出、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/postmortems（只有已发布）、/api/postmortems/:slug、站长 PUT / DELETE；
 * - 新路由 /postmortems/（项目 › 事故复盘）与 /postmortems/:slug/：转义、代码块原样保留换行、「复制」按钮和「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/postmortems-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/postmortems-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const piece = (over: Record<string, unknown> = {}) => ({ name: '时区别混', code: '存 UTC，显示再转本地', explain: '各地钟点不同。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一条复盘',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    lang: 'user',
    category: 'config',
    level: 'major',
    tags: ['时间', '习惯'],
    intro: '写下根因。',
    caveat: '还没弄清夏令时。',
    pieces: [piece(), piece({ name: '第二段', code: '第一行\n第二行\n第三行' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, setups: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('postmortems-core', () => {
  it('合法条目通过；5 个节点、3 行、空标签也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ pieces: Array.from({ length: 5 }, (_, i) => piece({ name: `段${i}` })) as never })).issues).toEqual([]);
    expect(validateItem(base({ pieces: [piece({ code: Array.from({ length: 3 }, () => 'x').join('\n') })] as never })).issues).toEqual([]);
    expect(validateItem(base({ tags: [] })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、语言 / 用途 / 难度、标签、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ lang: 'xx' as never }))).toEqual(['lang']);
    expect(paths(base({ category: 'xx' as never }))).toEqual(['category']);
    expect(paths(base({ level: 'xx' as never }))).toEqual(['level']);
    expect(paths(base({ tags: ['a', 'b', 'c', 'd', 'e', 'f'] }))).toEqual(['tags']);
    expect(paths(base({ tags: ['x'.repeat(17)] }))).toEqual(['tags.0']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ caveat: 'x'.repeat(121) }))).toEqual(['caveat']);
  });
  it('代码段：1–5 个节点、名字 / 代码 / 解释长度、每段最多 3 行、名字不能重复', () => {
    expect(paths(base({ pieces: [] as never }))).toEqual(['pieces']);
    expect(paths(base({ pieces: Array.from({ length: 6 }, (_, i) => piece({ name: `段${i}` })) as never }))).toEqual(['pieces']);
    expect(paths(base({ pieces: [piece({ name: '' })] as never }))).toEqual(['pieces.0.name']);
    expect(paths(base({ pieces: [piece({ code: 'x'.repeat(121) })] as never }))).toEqual(['pieces.0.code']);
    expect(paths(base({ pieces: [piece({ explain: 'x'.repeat(81) })] as never }))).toEqual(['pieces.0.explain']);
    expect(paths(base({ pieces: [piece({ code: Array.from({ length: 4 }, () => 'x').join('\n') })] as never }))).toEqual(['pieces.0.code']);
    expect(paths(base({ pieces: [piece(), piece({ code: 'b' }), piece({ name: '别的' })] as never }))).toEqual(['pieces.1.name']);
    expect(C.pieceIssues([{ name: 'a', code: Array.from({ length: 4 }, () => 'x').join('\n') }])[0]!.message).toContain('最多 3 行');
  });
  it('代码保留换行与缩进（只去掉首尾空白）', () => {
    const r = validateItem(base({ pieces: [piece({ code: 'if (a) {\n  b();\n}\n' })] as never }));
    expect(r.item!.pieces[0]!.code).toBe('if (a) {\n  b();\n}');
  });
  it('行数、读出', () => {
    expect(C.codeLines('')).toBe(0);
    expect(C.codeLines('a')).toBe(1);
    expect(C.codeLines('a\r\nb\rc\nd')).toBe(4);
    expect(C.totalLines(base().pieces)).toBe(23);
    expect(C.pieceLine(base().pieces)).toBe('共 2 个节点、23 字');
    expect(C.copyLine('时区别混', 'ab', true)).toBe('已收藏「时区别混」，2 字。');
    expect(C.copyLine('时区别混', 'a', false)).toContain('请按 Ctrl+C');
  });
  it('摘要有节点数、字数和标签、没有代码；一行文字；语言统计；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', lang: 'user', category: 'config', level: 'major', tags: ['时间', '习惯'], pieces: 2, lines: 23 });
    expect('intro' in s).toBe(false);
    expect(JSON.stringify(s)).not.toContain('存 UTC');
    expect(C.postmortemsLine(s)).toBe('用户可见 · 配置变更 · 较重 · 2 个节点');
    expect(C.allLangs([{ lang: 'user' }, { lang: 'internal' }, { lang: 'internal' }])).toEqual(['internal', 'user']);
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
    expect(C.toggleSave(full, 'minor')).toBe(full);
    expect(C.toggleSave(full, 's3')).toHaveLength(49);
  });
  it('读出与卡片标签', () => {
    expect(C.saveLine([], 'q')).toBe('收藏本还空着：想留着就点「收藏」。');
    expect(C.saveLine(['a', 'b'], 'q')).toBe('收藏本里有 2 条，这一条还没摘。');
    expect(C.saveLine(['a', 'q'], 'q')).toBe('收藏本里有 2 条，这一条排在第 2 位。');
    expect(C.saveChip(['q'], 'q')).toBe('已收藏');
    expect(C.saveChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；项目 › 事故复盘；不挂摄影主题', () => {
    expect(parseRoute('/postmortems/')).toEqual({ name: 'postmortems' });
    expect(parseRoute('/postmortems/cache-key-mixup/')).toEqual({ name: 'postmortemsitem', slug: 'cache-key-mixup' });
    expect(routePath({ name: 'postmortemsitem', slug: 'x' } as never)).toBe('/postmortems/x/');
    expect(sectionOf('postmortems' as never)?.id).toBe('tech');
    const en = findEntry('tech', 'postmortems' as never);
    expect(en?.href).toBe('/postmortems/');
    expect(en?.topic).toBeUndefined();
  });
  it('详情：转义；代码块保留换行、可聚焦；「复制」与「收藏」默认隐藏；提醒不要贴隐私', () => {
    const p = renderRoute({ name: 'postmortemsitem', slug: 'test-x' } as never, site, { postmortemsitem: base({ intro: '说明<i>x', caveat: '注意<b>', tags: ['标<u>'], pieces: [piece({ name: '名<s>', code: 'if (a < b) {\n  x();\n}' }), piece({ name: '二', explain: '一句<q>话' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('注意&lt;b&gt;');
    expect(p.main).toContain('标&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('名&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('if (a &lt; b) {\n  x();\n}');
    expect(p.main).toContain('<pre class="cx-code" tabindex="0"');
    expect(p.main).toContain('class="language-user"');
    expect(p.main).toContain('data-postmortemsitem="test-x"');
    expect((p.main.match(/class="cx-piece"/g) ?? []).length).toBe(2);
    expect((p.main.match(/data-cx-copy="\d" hidden/g) ?? []).length).toBe(2);
    expect(p.main).toContain('data-cx-want hidden');
    expect(p.main).toContain('影响面：用户可见');
    expect(p.main).toContain('严重度：较重');
    expect(p.main).toContain('共 2 个节点、');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要贴隐私');
  });
  it('列表页：卡片带语言 / 用途 / 难度 / 段数 / 行数 / 标签；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', lang: 'internal', category: 'deploy', tags: [] }));
    const l = renderRoute({ name: 'postmortems' } as never, site, { postmortems: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('用户可见 · 配置变更 · 较重 · 2 个节点 · 23 字 · #时间 #习惯');
    expect(l.main).toContain('仅内部 · 发布流程 · 较重 · 2 个节点 · 23 字');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-postmortems');
    expect(l.main).toContain('data-cx-chip="one"');
    expect(renderRoute({ name: 'postmortems' } as never, site, { postmortems: [] } as never).main).toContain('还没有事故复盘。');
    expect(renderRoute({ name: 'postmortemsitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/postmortems', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 28, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有代码；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/postmortems');
    const l = r.body as { setups: { slug: string; pieces: number; lines: number; lang: string }[] };
    expect(l.setups.map((x) => x.slug)).toEqual(['cache-key-mixup', 'disk-full-friday', 'config-typo-weekend']);
    expect(l.setups[0]).toMatchObject({ pieces: 3, lines: 50, lang: 'user' });
    expect(l.setups[1]).toMatchObject({ pieces: 2, lines: 26, lang: 'internal' });
    expect(l.setups[2]).toMatchObject({ pieces: 1, lines: 13, lang: 'none' });
    expect(JSON.stringify(r.body)).not.toContain('草稿。');
    expect((await b.handle('GET', '/api/postmortems/draft-postmortems')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/postmortems')).body as { setups: { slug: string }[] };
    for (const s of list.setups) expect(validateItem(((await b.handle('GET', `/api/postmortems/${s.slug}`)).body as { postmortems: Item }).postmortems).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/postmortems/cache-key-mixup')).body as { postmortems: Item };
    expect(d.postmortems.fictional).toBe(true);
    expect(d.postmortems.pieces[0]!.code).toContain('晚上九点');
    expect((await b.handle('PUT', '/api/admin/postmortems/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/postmortems/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/postmortems/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/postmortems/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/postmortems/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/postmortems/test-x', base({ pieces: [piece(), piece()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/postmortems', undefined, adm)).body as any).setups.map((x: any) => x.slug)).toContain('draft-postmortems');
    expect((await b.handle('DELETE', '/api/admin/postmortems/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/postmortems/test-x', undefined, adm)).status).toBe(404);
  });
});
