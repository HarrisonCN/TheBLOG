/**
 * L114 / v1.114.0 代码片段：
 * - snippets-core（web = worker 同一份）：字段表校验（虚构声明、语言 / 用途 / 难度枚举、标签、1–8 段、每段 ≤ 40 行、名字不重复）、
 *   行数统计、一行文字、语言统计、复制读出、本机「收藏清单」（解析、加入 / 取消、上限、读出）；
 * - 演示 mock 与 Worker 同形状：GET /api/snippets（只有已发布）、/api/snippets/:slug、站长 PUT / DELETE；
 * - 新路由 /snippets/（项目 › 代码片段）与 /snippets/:slug/：转义、代码块原样保留换行、「复制」按钮和「收藏」区默认隐藏（没有 JS 也能看）、404。
 */
import { describe, expect, it } from 'vitest';
import * as C from '@blog/core/snippets-core';
import { sortItems, summarize, validateItem, type Item } from '@blog/core/snippets-core';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { findEntry, sectionOf } from '../src/site-map';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';

const piece = (over: Record<string, unknown> = {}) => ({ name: '撤回提交', code: 'git reset --soft HEAD~1', explain: '改动还在。', ...over });
const base = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x',
    title: '一份片段',
    summary: '虚构示例。',
    fictional: true,
    date: '2026-12-01',
    status: 'published',
    author: '松子',
    lang: 'ts',
    category: 'web',
    level: 'handy',
    tags: ['防抖', '输入框'],
    intro: '写下为什么存这段。',
    caveat: '用之前想一想。',
    pieces: [piece(), piece({ name: '第二段', code: 'const a = 1;\nconst b = 2;\nconsole.log(a + b);' })],
    ...over,
  }) as Item;
const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, snips: [], total: 0, tags: [], categories: [] } as never;
const paths = (x: unknown) => validateItem(x).issues.map((i) => i.path);

describe('snippets-core', () => {
  it('合法条目通过；8 段、40 行、空标签也通过', () => {
    expect(validateItem(base()).issues).toEqual([]);
    expect(validateItem(base({ pieces: Array.from({ length: 8 }, (_, i) => piece({ name: `段${i}` })) as never })).issues).toEqual([]);
    expect(validateItem(base({ pieces: [piece({ code: Array.from({ length: 40 }, () => 'x').join('\n') })] as never })).issues).toEqual([]);
    expect(validateItem(base({ tags: [] })).issues).toEqual([]);
  });
  it('虚构声明、必填、地址、状态、语言 / 用途 / 难度、标签、长度', () => {
    expect(paths(base({ fictional: false as never }))).toEqual(['fictional']);
    expect(paths(base({ author: '' }))).toEqual(['author']);
    expect(paths(base({ slug: 'Bad Slug' }))).toEqual(['slug']);
    expect(paths(base({ status: 'x' as never }))).toEqual(['status']);
    expect(paths(base({ lang: 'cobol' as never }))).toEqual(['lang']);
    expect(paths(base({ category: 'poetry' as never }))).toEqual(['category']);
    expect(paths(base({ level: 'guru' as never }))).toEqual(['level']);
    expect(paths(base({ tags: ['a', 'b', 'c', 'd', 'e', 'f'] }))).toEqual(['tags']);
    expect(paths(base({ tags: ['x'.repeat(17)] }))).toEqual(['tags.0']);
    expect(paths(base({ intro: 'x'.repeat(201) }))).toEqual(['intro']);
    expect(paths(base({ caveat: 'x'.repeat(121) }))).toEqual(['caveat']);
  });
  it('代码段：1–8 段、名字 / 代码 / 解释长度、每段最多 40 行、名字不能重复', () => {
    expect(paths(base({ pieces: [] as never }))).toEqual(['pieces']);
    expect(paths(base({ pieces: Array.from({ length: 9 }, (_, i) => piece({ name: `段${i}` })) as never }))).toEqual(['pieces']);
    expect(paths(base({ pieces: [piece({ name: '' })] as never }))).toEqual(['pieces.0.name']);
    expect(paths(base({ pieces: [piece({ code: 'x'.repeat(1201) })] as never }))).toEqual(['pieces.0.code']);
    expect(paths(base({ pieces: [piece({ explain: 'x'.repeat(121) })] as never }))).toEqual(['pieces.0.explain']);
    expect(paths(base({ pieces: [piece({ code: Array.from({ length: 41 }, () => 'x').join('\n') })] as never }))).toEqual(['pieces.0.code']);
    expect(paths(base({ pieces: [piece(), piece({ code: 'b' }), piece({ name: '别的' })] as never }))).toEqual(['pieces.1.name']);
    expect(C.pieceIssues([{ name: 'a', code: Array.from({ length: 41 }, () => 'x').join('\n') }])[0]!.message).toContain('最多 40 行');
  });
  it('代码保留换行与缩进（只去掉首尾空白）', () => {
    const r = validateItem(base({ pieces: [piece({ code: 'if (a) {\n  b();\n}\n' })] as never }));
    expect(r.item!.pieces[0]!.code).toBe('if (a) {\n  b();\n}');
  });
  it('行数、读出', () => {
    expect(C.codeLines('')).toBe(0);
    expect(C.codeLines('a')).toBe(1);
    expect(C.codeLines('a\r\nb\rc\nd')).toBe(4);
    expect(C.totalLines(base().pieces)).toBe(4);
    expect(C.pieceLine(base().pieces)).toBe('共 2 段、4 行代码');
    expect(C.copyLine('撤回提交', 'a\nb', true)).toBe('已复制「撤回提交」，2 行。');
    expect(C.copyLine('撤回提交', 'a', false)).toContain('请按 Ctrl+C');
  });
  it('摘要有段数、行数和标签、没有代码；一行文字；语言统计；公开与排序', () => {
    const s = summarize(base());
    expect(s).toMatchObject({ author: '松子', lang: 'ts', category: 'web', level: 'handy', tags: ['防抖', '输入框'], pieces: 2, lines: 4 });
    expect('intro' in s).toBe(false);
    expect(JSON.stringify(s)).not.toContain('git reset');
    expect(C.snippetLine(s)).toBe('TypeScript · 前端 · 常用 · 2 段');
    expect(C.allLangs([{ lang: 'ts' }, { lang: 'sql' }, { lang: 'sql' }])).toEqual(['sql', 'ts']);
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
    expect(C.saveLine([], 'q')).toBe('还没收藏：用得上就点「收藏」。');
    expect(C.saveLine(['a', 'b'], 'q')).toBe('你的清单有 2 条，这一条还没收藏。');
    expect(C.saveLine(['a', 'q'], 'q')).toBe('你的清单有 2 条，这一条排在第 2 位。');
    expect(C.saveChip(['q'], 'q')).toBe('已收藏');
    expect(C.saveChip([], 'q')).toBe('');
  });
});

describe('路由与页面', () => {
  it('路由往返；项目 › 代码片段；不挂摄影主题', () => {
    expect(parseRoute('/snippets/')).toEqual({ name: 'snippets' });
    expect(parseRoute('/snippets/git-undo-commit/')).toEqual({ name: 'snippetitem', slug: 'git-undo-commit' });
    expect(routePath({ name: 'snippetitem', slug: 'x' } as never)).toBe('/snippets/x/');
    expect(sectionOf('snippets' as never)?.id).toBe('tech');
    const en = findEntry('tech', 'snippets' as never);
    expect(en?.href).toBe('/snippets/');
    expect(en?.topic).toBeUndefined();
  });
  it('详情：转义；代码块保留换行、可聚焦；「复制」与「收藏」默认隐藏；提醒不要贴密钥', () => {
    const p = renderRoute({ name: 'snippetitem', slug: 'test-x' } as never, site, { snippetitem: base({ intro: '说明<i>x', caveat: '注意<b>', tags: ['标<u>'], pieces: [piece({ name: '名<s>', code: 'if (a < b) {\n  x();\n}' }), piece({ name: '二', explain: '一句<q>话' })] as never }) } as never);
    expect(p.main).toContain('ck-note');
    expect(p.main).toContain('说明&lt;i&gt;x');
    expect(p.main).toContain('注意&lt;b&gt;');
    expect(p.main).toContain('标&lt;u&gt;');
    expect(p.main).not.toContain('<u>');
    expect(p.main).toContain('名&lt;s&gt;');
    expect(p.main).toContain('一句&lt;q&gt;话');
    expect(p.main).toContain('if (a &lt; b) {\n  x();\n}');
    expect(p.main).toContain('<pre class="cx-code" tabindex="0"');
    expect(p.main).toContain('class="language-ts"');
    expect(p.main).toContain('data-snippetitem="test-x"');
    expect((p.main.match(/class="cx-piece"/g) ?? []).length).toBe(2);
    expect((p.main.match(/data-cx-copy="\d" hidden/g) ?? []).length).toBe(2);
    expect(p.main).toContain('data-cx-want hidden');
    expect(p.main).toContain('语言：TypeScript');
    expect(p.main).toContain('难度：常用');
    expect(p.main).toContain('共 2 段、4 行代码');
    expect(p.main).toContain('href="/guidelines/"');
    expect(p.main).toContain('不要贴密钥');
  });
  it('列表页：卡片带语言 / 用途 / 难度 / 段数 / 行数 / 标签；标签默认隐藏；空列表与 404', () => {
    const a = summarize(base({ slug: 'one', title: '<x>' }));
    const b = summarize(base({ slug: 'two', lang: 'sql', category: 'data', tags: [] }));
    const l = renderRoute({ name: 'snippets' } as never, site, { snippets: [a, b] } as never);
    expect((l.main.match(/class="ck-card"/g) ?? []).length).toBe(2);
    expect(l.main).toContain('TypeScript · 前端 · 常用 · 2 段 · 4 行 · #防抖 #输入框');
    expect(l.main).toContain('SQL · 数据 · 常用 · 2 段 · 4 行');
    expect(l.main).toContain('&lt;x&gt;');
    expect(l.main).not.toContain('<x>');
    expect(l.main).toContain('data-snippets');
    expect(l.main).toContain('data-cx-chip="one"');
    expect(renderRoute({ name: 'snippets' } as never, site, { snippets: [] } as never).main).toContain('还没有代码片段。');
    expect(renderRoute({ name: 'snippetitem', slug: 'nope' } as never, site, {} as never).title).toMatch(/404|找不到|不存在/);
  });
});

describe('演示 mock /api/snippets', () => {
  const api = () => new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date(Date.UTC(2026, 11, 28, 12)) });
  it('示例：只有已发布、按发布日期倒序；摘要没有代码；草稿不公开', async () => {
    const b = api();
    const r = await b.handle('GET', '/api/snippets');
    const l = r.body as { snips: { slug: string; pieces: number; lines: number; lang: string }[] };
    expect(l.snips.map((x) => x.slug)).toEqual(['git-undo-commit', 'ts-debounce', 'sql-monthly-count']);
    expect(l.snips[0]).toMatchObject({ pieces: 3, lines: 4, lang: 'bash' });
    expect(l.snips[1]).toMatchObject({ pieces: 2, lines: 9, lang: 'ts' });
    expect(l.snips[2]).toMatchObject({ pieces: 1, lines: 5, lang: 'sql' });
    expect(JSON.stringify(r.body)).not.toContain('clearTimeout');
    expect((await b.handle('GET', '/api/snippets/draft-snippet')).status).toBe(404);
  });
  it('详情通过校验；站长 PUT / DELETE；非站长 401；校验失败 400', async () => {
    const b = api();
    const list = (await b.handle('GET', '/api/snippets')).body as { snips: { slug: string }[] };
    for (const s of list.snips) expect(validateItem(((await b.handle('GET', `/api/snippets/${s.slug}`)).body as { snip: Item }).snip).issues).toEqual([]);
    const d = (await b.handle('GET', '/api/snippets/ts-debounce')).body as { snip: Item };
    expect(d.snip.fictional).toBe(true);
    expect(d.snip.pieces[0]!.code).toContain('\n  let t');
    expect((await b.handle('PUT', '/api/admin/snippets/test-x', base())).status).toBe(401);
    const adm = { 'x-csrf-token': ((await b.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    expect((await b.handle('PUT', '/api/admin/snippets/test-x', base(), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/snippets/test-x')).status).toBe(200);
    expect((await b.handle('PUT', '/api/admin/snippets/test-x', base({ status: 'draft' }), adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/snippets/test-x')).status).toBe(404);
    expect((await b.handle('PUT', '/api/admin/snippets/test-x', base({ pieces: [piece(), piece()] as never }), adm)).status).toBe(400);
    expect(((await b.handle('GET', '/api/admin/snippets', undefined, adm)).body as any).snips.map((x: any) => x.slug)).toContain('draft-snippet');
    expect((await b.handle('DELETE', '/api/admin/snippets/test-x', undefined, adm)).status).toBe(200);
    expect((await b.handle('GET', '/api/admin/snippets/test-x', undefined, adm)).status).toBe(404);
  });
});
