// @vitest-environment happy-dom
/**
 * 1.63 通用内容后台（web/src/content-web.ts、content-form.ts、admin-content.ts）：
 * - 登记表覆盖 38 个栏目：详情路由与懒加载视图一致、site-map 入口存在、校验函数能加载；
 * - 每个栏目的演示种子都能通过它自己的校验（证明三个旧栏目的适配也对）；
 * - 表单往返：用种子渲染表单，再从每个输入框读回来，值不变且仍然通过校验；
 * - 可选字段留空不写入；数组增删、上下移；字段表栏目生成下拉 / 日期 / 数值范围；
 * - 后台流程（happy-dom）：打开栏目 → 编辑 → 改字段 → 保存（PUT 的是清理后的整份 JSON）→ 新建从空白模板开始并实时校验。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTENT_SECTIONS, CONTENT_SECTION_KEYS, contentPath, type ContentSectionKey } from '@blog/core/content-sections';
import { CONTENT_WEB } from '../src/content-web';
import { CONTENT_TEMPLATES } from '@blog/core/content-templates';
import { addAt, blankObject, cleanForSave, elementFor, moveAt, newItemFrom, readInput, removeAt, renderForm, setAt, type FormOptions } from '../src/content-form';
import { ROUTE_VIEW } from '../src/route-views';
import { needs, routePath } from '../src/render';
import { SITE_SECTIONS } from '../src/site-map';
import { SEEDS } from './content-templates.test';

const opts = async (k: ContentSectionKey, lockSlug = false): Promise<FormOptions> => ({
  schema: await CONTENT_WEB[k].schema?.(),
  shape: CONTENT_TEMPLATES[k].shape,
  optional: new Set(CONTENT_TEMPLATES[k].optional),
  lockSlug,
});
const slugsOf = (items: unknown[]) => items.map((i) => String((i as { slug: string }).slug));
/**
 * 放进 document.body。happy-dom（20.x / 21.x）有个缺陷：同一次 innerHTML 里几个下拉有相同的选项值时，
 * 后面下拉的 selected 会串到前面的下拉上（真浏览器没有这个问题），这里按 selected 属性把值摆回去。
 */
const mount = (html: string) => {
  document.body.innerHTML = html;
  for (const s of document.querySelectorAll('select')) {
    const opt = s.querySelector<HTMLOptionElement>('option[selected]');
    if (opt) s.value = opt.value;
  }
};

describe('登记表', () => {
  it('覆盖 38 个栏目；详情路由由同一个懒加载视图渲染，并且有对应的数据键', () => {
    expect(Object.keys(CONTENT_WEB).sort()).toEqual([...CONTENT_SECTION_KEYS].sort());
    for (const k of CONTENT_SECTION_KEYS) {
      const detail = CONTENT_WEB[k].detail;
      expect(ROUTE_VIEW[detail], `${k} → ${detail}`).toBe(k);
      expect(needs({ name: detail, slug: 'x' } as never).length, detail).toBeGreaterThan(0);
      // 1.64：core 表里的公开路径（MCP 预览链接用）与前端路由表一致
      expect(contentPath(k, 'some-slug'), k).toBe(routePath({ name: detail, slug: 'some-slug' } as never));
    }
  });

  it('每个栏目在 site-map 里都有入口（名称、图标、公开网址从那里取）', () => {
    const ids = SITE_SECTIONS.flatMap((s) => s.entries.map((en) => en.id));
    for (const s of CONTENT_SECTIONS) expect(ids, s.key).toContain(s.entry);
  });

  it('content-kit 栏目（schema: true）都提供字段表，其余不提供', async () => {
    for (const s of CONTENT_SECTIONS) expect(!!CONTENT_WEB[s.key].schema, s.key).toBe(s.schema);
    for (const s of CONTENT_SECTIONS.filter((x) => x.schema)) expect(Object.keys((await CONTENT_WEB[s.key].schema!())!).length, s.key).toBeGreaterThan(0);
  });
});

describe('校验（与 worker 同一份 core）', () => {
  it('38 个栏目的演示种子都能通过各自的校验', async () => {
    for (const k of CONTENT_SECTION_KEYS) {
      const items = SEEDS[k]();
      const v = await CONTENT_WEB[k].validator();
      for (const it of items) {
        const r = v(it, slugsOf(items).filter((s) => s !== (it as { slug: string }).slug));
        expect(r.issues, `${k}/${(it as { slug: string }).slug}`).toEqual([]);
        expect(r.item, k).toBeTruthy();
      }
    }
  });

  it('空白模板不会让校验崩溃，并给出逐项问题', async () => {
    for (const k of CONTENT_SECTION_KEYS) {
      const v = await CONTENT_WEB[k].validator();
      const r = v(cleanForSave(newItemFrom(CONTENT_TEMPLATES[k].shape, '2026-11-29'), new Set(CONTENT_TEMPLATES[k].optional)), []);
      expect(r.issues.length, k).toBeGreaterThan(0);
      for (const i of r.issues) expect(typeof i.path === 'string' && typeof i.message === 'string', k).toBe(true);
    }
  });
});

describe('表单', () => {
  it('往返：每个栏目的每条种子渲染成表单，逐个读回输入框，值不变、仍然通过校验', async () => {
    for (const k of CONTENT_SECTION_KEYS) {
      const items = SEEDS[k]();
      for (const [n, raw] of items.entries()) {
        const item = structuredClone(raw) as Record<string, unknown>;
        const o = await opts(k, true);
        mount(`<form id="cf">${renderForm(item, o)}</form>`);
        const inputs = [...document.querySelectorAll<HTMLInputElement>('[data-k][data-path]')];
        expect(inputs.length, k).toBeGreaterThan(3);
        const back = structuredClone(item);
        for (const el of inputs) setAt(back, el.dataset.path!, readInput(el));
        // 表单会把条目里没有的可选字段显示成空输入框；读回后多出的空值由保存前的清理去掉
        expect(cleanForSave(back, o.optional), `${k}#${n}`).toEqual(item);
        const v = await CONTENT_WEB[k].validator();
        expect(v(cleanForSave(back, o.optional), slugsOf(items).filter((_, j) => j !== n)).issues, `${k}#${n}`).toEqual([]);
        // 每个输入都有关联的 label
        for (const el of inputs) expect(document.querySelector(`label[for="${el.id}"]`), `${k} ${el.dataset.path}`).not.toBeNull();
      }
    }
  });

  it('字段表栏目：下拉、日期时间、数值范围、开关', async () => {
    const o = await opts('meetups');
    const html = renderForm(newItemFrom(CONTENT_TEMPLATES.meetups.shape, '2026-11-29'), o);
    expect(html).toMatch(/type="datetime-local"[^>]*data-path="start"|data-path="start"[^>]*type="datetime-local"|id="cf-start" data-path="start" data-k="str"/);
    expect(html).toContain('min="1" max="500"');
    expect(html).toMatch(/type="checkbox" id="cf-online"/);
    expect(html).toMatch(/<select id="cf-status"/);
    expect(html).toContain('data-cf="add" data-path="agenda"');
  });

  it('编辑已有条目时地址只读；可选字段留空保存前去掉，整组没填的可选对象也去掉', async () => {
    expect(renderForm({ slug: 'a' }, await opts('glossary', true))).toMatch(/id="cf-slug"[^>]*readonly/);
    const opt = new Set(['credit', 'image', 'steps[].detail']);
    const out = cleanForSave({ slug: 'a', credit: '', image: { src: '', alt: '', w: 0 }, steps: [{ title: 't', detail: '' }], title: '' }, opt) as Record<string, unknown>;
    expect(out).toEqual({ slug: 'a', steps: [{ title: 't' }], title: '' });
  });

  it('数组：新增按字段表 / 模板生成元素，删除与上下移', async () => {
    const meet = await opts('meetups');
    const agenda = (await CONTENT_WEB.meetups.schema!())!.agenda!;
    expect(agenda.k).toBe('l');
    expect(elementFor('agenda', meet)).toEqual(blankObject((agenda as Extract<typeof agenda, { k: 'l' }>).of));
    const walk = await opts('walk');
    const el = elementFor('stops', walk) as Record<string, unknown>;
    expect(Object.keys(el)).toContain('name');
    const v: Record<string, unknown> = { stops: [{ name: 'a' }, { name: 'b' }] };
    expect(addAt(v, 'stops', el)).toBe(2);
    expect(moveAt(v, 'stops.2', -1)).toBe(1);
    expect((v.stops as { name: string }[])[2]!.name).toBe('b');
    removeAt(v, 'stops.0');
    expect((v.stops as unknown[]).length).toBe(2);
    expect(moveAt(v, 'stops.0', -1)).toBeNull();
  });

  it('所有值都经过转义', async () => {
    const html = renderForm({ slug: 'x', title: '<img src=x onerror=alert(1)>', body: ['"><script>'] }, await opts('glossary'));
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>');
  });
});

describe('后台流程（happy-dom）', () => {
  let m: typeof import('../src/admin-content');
  const glossary = SEEDS.glossary() as Record<string, unknown>[];
  const calls: { path: string; method: string; body?: unknown }[] = [];
  const ctx = () => {
    const root = document.getElementById('admin')!;
    return {
      root,
      mount: (c: string) => void (root.innerHTML = `<p class="adm-msg"></p><div>${c}</div>`),
      tile: (_s: string, body: string, cls = '') => `<section class="tile ${cls}">${body}</section>`,
      head: (_i: string, t: string, extra = '') => `<h2>${t}</h2>${extra}`,
      fetch: async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
        calls.push({ path, method: init.method ?? 'GET' });
        if (path === '/api/admin/glossary') return { terms: glossary.map((g) => ({ slug: g.slug, title: g.title, date: g.date, status: g.status })) } as T;
        const slug = decodeURIComponent(path.split('/').pop()!);
        if (path.startsWith('/api/admin/glossary/')) return { term: structuredClone(glossary.find((g) => g.slug === slug)) } as T;
        return {} as T;
      },
      put: async <T,>(path: string, body: unknown): Promise<T> => {
        calls.push({ path, method: 'PUT', body });
        return { term: body } as T;
      },
      msg: vi.fn(),
      errText: (e: unknown) => String(e),
      siteHome: '/',
      site: async () => ({ settings: {}, profile: {}, posts: [], total: 0, tags: [], categories: [] }) as never,
    };
  };
  const click = async (sel: string) => {
    document.querySelector<HTMLElement>(sel)!.click();
    await new Promise((r) => setTimeout(r, 30));
  };

  beforeEach(async () => {
    document.body.innerHTML = '<div id="admin"></div>';
    calls.length = 0;
    m = await import('../src/admin-content');
    m.resetContentAdmin();
  });

  it('栏目一览 → 术语表 → 编辑 → 改标题 → 保存', async () => {
    const c = ctx();
    await m.renderContentAdmin(c);
    expect(document.querySelectorAll('[data-cadm="open"]').length).toBe(38);
    await click('[data-cadm="open"][data-key="glossary"]');
    expect(document.querySelectorAll('tbody tr').length).toBe(glossary.length);
    const first = glossary[0]!;
    await click(`[data-cadm="edit"][data-slug="${String(first.slug)}"]`);
    const title = document.querySelector<HTMLInputElement>('#cf-title')!;
    expect(title.value).toBe(first.title);
    title.value = '改过的标题';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    await click('[data-cadm="save"]');
    const put = calls.find((x) => x.method === 'PUT')!;
    expect(put.path).toBe(`/api/admin/glossary/${String(first.slug)}`);
    expect((put.body as Record<string, unknown>).title).toBe('改过的标题');
    expect((put.body as Record<string, unknown>).reading).toBe(first.reading);
  });

  it('新建：从空白模板开始，实时校验列出问题，有问题时不提交', async () => {
    const c = ctx();
    await m.renderContentAdmin(c);
    await click('[data-cadm="open"][data-key="glossary"]');
    await click('[data-cadm="new"]');
    await new Promise((r) => setTimeout(r, 30));
    expect(document.querySelector<HTMLInputElement>('#cf-slug')!.readOnly).toBe(false);
    expect(document.querySelector('#cadm-issues')!.textContent).toMatch(/处需要修改/);
    await click('[data-cadm="save"]');
    expect(calls.some((x) => x.method === 'PUT')).toBe(false);
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull();
  });

  it('JSON 视图：改坏了提示解析失败、不丢内容；改好了切回表单', async () => {
    const c = ctx();
    await m.renderContentAdmin(c);
    await click('[data-cadm="open"][data-key="glossary"]');
    await click(`[data-cadm="edit"][data-slug="${String(glossary[0]!.slug)}"]`);
    await click('[data-cadm="tab"][data-tab="json"]');
    const ta = document.querySelector<HTMLTextAreaElement>('#cf-json')!;
    ta.value = '{ broken';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    await click('[data-cadm="tab"][data-tab="form"]');
    expect(document.querySelector('[role="alert"]')!.textContent).toMatch(/JSON 解析失败/);
    expect(document.querySelector<HTMLTextAreaElement>('#cf-json')!.value).toBe('{ broken');
    const fixed = { ...glossary[0], title: 'JSON 改的' };
    const ta2 = document.querySelector<HTMLTextAreaElement>('#cf-json')!;
    ta2.value = JSON.stringify(fixed);
    ta2.dispatchEvent(new Event('input', { bubbles: true }));
    await click('[data-cadm="tab"][data-tab="form"]');
    expect(document.querySelector<HTMLInputElement>('#cf-title')!.value).toBe('JSON 改的');
  });
});
