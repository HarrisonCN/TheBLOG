/**
 * 1.63 通用内容后台（站长后台「内容栏目」，按需加载）：1.33–1.58 的 26 个内容栏目都在这里增删改，不用再手写 JSON 请求。
 * - 栏目一览：按 site-map 分组，显示每个栏目的条目数；
 * - 条目列表：标题 / 地址 / 日期 / 状态，编辑、复制为新建、在站点查看、删除；导出全部为 JSON、从 JSON 文件导入；
 * - 编辑：表单（有 content-kit 字段表的按字段表生成，其余按数据结构生成）与 JSON 两种视图，
 *   改动时用与 worker 同一份 core 校验实时提示（点问题跳到对应字段），保存走原有的 PUT /api/admin/<栏目>/:slug；
 * - 预览：用前台同一个懒加载详情页视图渲染（草稿也能看）。
 */
import { CONTENT_SECTIONS, contentSection, type ContentSectionKey } from '@blog/core/content-sections';
import { CONTENT_WEB, type ContentIssue, type ContentItem, type Validator } from './content-web';
import { CONTENT_TEMPLATES } from '@blog/core/content-templates';
import { addAt, cleanForSave, elementFor, moveAt, newItemFrom, readInput, removeAt, renderForm, setAt, type FormOptions } from './content-form';
import { icon } from './icons';
import { escapeHtml as e } from './markdown';
import { loadRouteView, needs, renderRoute, routePath, type Route } from './render';
import { SITE_SECTIONS } from './site-map';
import type { SiteData } from './types';

type Size = 'full' | 'twothird' | 'half' | 'third' | 'quarter';
export interface ContentAdminCtx {
  root: HTMLElement;
  mount(content: string): void;
  tile(size: Size, body: string, cls?: string, attrs?: string): string;
  head(ic: string, title: string, extra?: string): string;
  fetch<T>(path: string, init?: RequestInit): Promise<T>;
  put<T>(path: string, body: unknown, method?: string): Promise<T>;
  msg(text: string, err?: boolean): void;
  errText(err: unknown): string;
  /** 站点首页（部署前缀，结尾带 /） */
  siteHome: string;
  /** 预览用的站点数据（设置、资料） */
  site(): Promise<SiteData>;
}

type Summary = { slug: string; title?: string; name?: string; date?: string; status?: string };
interface Editing {
  key: ContentSectionKey;
  /** null = 新建 */
  slug: string | null;
  value: ContentItem;
  tab: 'form' | 'json';
  issues: ContentIssue[];
  known: string[];
  json?: string;
  jsonError?: string;
}

let ctx: ContentAdminCtx;
let sel: ContentSectionKey | null = null;
let list: Summary[] = [];
let editing: Editing | null = null;
const validators = new Map<ContentSectionKey, Validator>();
let bound = false;

const today = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
const api = (key: ContentSectionKey, slug?: string) => `/api/admin/${contentSection(key)!.api}${slug ? `/${encodeURIComponent(slug)}` : ''}`;
const entryOf = (key: ContentSectionKey) => {
  const id = contentSection(key)!.entry;
  for (const s of SITE_SECTIONS) for (const en of s.entries) if (en.id === id) return { section: s, entry: en };
  return null;
};
const iconOf = (key: ContentSectionKey) => entryOf(key)?.entry.icon ?? 'file';
const titleOf = (x: Summary) => x.title ?? x.name ?? x.slug;
const STATUS: Record<string, string> = { published: '已发布', draft: '草稿' };

async function validator(key: ContentSectionKey): Promise<Validator> {
  let v = validators.get(key);
  if (!v) validators.set(key, (v = await CONTENT_WEB[key].validator()));
  return v;
}
async function formOptions(key: ContentSectionKey, lockSlug: boolean): Promise<FormOptions> {
  const t = CONTENT_TEMPLATES[key];
  return { schema: await CONTENT_WEB[key].schema?.(), shape: t.shape, optional: new Set(t.optional), lockSlug };
}
const detailRoute = (key: ContentSectionKey, slug: string) => ({ name: CONTENT_WEB[key].detail, slug }) as Route;
const publicHref = (key: ContentSectionKey, slug: string) => `${ctx.siteHome.replace(/\/$/, '')}${routePath(detailRoute(key, slug))}`;

// ------------------------------------------------------------ 入口
export async function renderContentAdmin(c: ContentAdminCtx): Promise<void> {
  ctx = c;
  bind();
  if (editing) return renderEditor();
  if (sel) return renderList(sel);
  return renderIndex();
}

/** 栏目一览：按 site-map 分组，条目数并行拉取。 */
async function renderIndex(): Promise<void> {
  sel = null;
  editing = null;
  const counts = await Promise.all(
    CONTENT_SECTIONS.map(async (s) => {
      try {
        const r = await ctx.fetch<Record<string, Summary[]>>(api(s.key));
        const items = r[s.list] ?? [];
        return [s.key, { n: items.length, drafts: items.filter((x) => x.status === 'draft').length }] as const;
      } catch {
        return [s.key, null] as const;
      }
    }),
  );
  const count = new Map(counts);
  const groups = SITE_SECTIONS.map((sec) => ({
    sec,
    keys: CONTENT_SECTIONS.filter((s) => sec.entries.some((en) => en.id === s.entry)).map((s) => s.key),
  })).filter((g) => g.keys.length);
  const card = (key: ContentSectionKey) => {
    const s = contentSection(key)!;
    const n = count.get(key);
    const meta = n ? `${n.n} 条${n.drafts ? ` · ${n.drafts} 篇草稿` : ''}` : '接口未启用';
    return `<li><button type="button" class="cadm-card" data-cadm="open" data-key="${key}"><span class="cadm-card__ic">${icon(iconOf(key))}</span><span class="cadm-card__t"><b>${e(s.label)}</b><span class="muted small">${e(meta)} · ${e(s.since)} 起</span></span></button></li>`;
  };
  ctx.mount(
    ctx.tile(
      'full',
      `${ctx.head('grid', '内容栏目')}<p class="muted">1.33–1.58 新增的 ${CONTENT_SECTIONS.length} 个内容栏目都在这里管理：表单编辑、实时校验、预览，与前台、MCP 用同一套规则。</p>${groups
        .map((g) => `<h2 class="cadm-h">${icon(g.sec.icon)}<span>${e(g.sec.title)}</span></h2><ul class="cadm-grid">${g.keys.map(card).join('')}</ul>`)
        .join('')}`,
    ),
  );
}

/** 一个栏目的条目列表。 */
async function renderList(key: ContentSectionKey): Promise<void> {
  sel = key;
  editing = null;
  const s = contentSection(key)!;
  const r = await ctx.fetch<Record<string, Summary[]>>(api(key));
  list = r[s.list] ?? [];
  const rows = list
    .map(
      (x) => `<tr><th scope="row">${e(titleOf(x))}</th><td><code>${e(x.slug)}</code></td><td>${e(x.date ?? '—')}</td><td><span class="chip chip--${x.status === 'draft' ? 'draft' : 'pub'}">${e(STATUS[x.status ?? ''] ?? x.status ?? '—')}</span></td><td class="cadm-acts"><button type="button" class="btn btn--soft btn--sm" data-cadm="edit" data-slug="${e(x.slug)}">编辑</button><button type="button" class="btn btn--ghost btn--sm" data-cadm="dup" data-slug="${e(x.slug)}" aria-label="复制「${e(titleOf(x))}」为新条目">复制</button>${x.status === 'published' ? `<a class="btn btn--ghost btn--sm" href="${e(publicHref(key, x.slug))}" target="_blank" rel="noopener" aria-label="在站点查看「${e(titleOf(x))}」">查看</a>` : ''}<button type="button" class="btn btn--ghost btn--sm" data-cadm="del" data-slug="${e(x.slug)}" aria-label="删除「${e(titleOf(x))}」">删除</button></td></tr>`,
    )
    .join('');
  ctx.mount(
    ctx.tile(
      'full',
      `${ctx.head(iconOf(key), s.label, `<button type="button" class="btn btn--ghost btn--sm" data-cadm="index">${icon('arrowLeft')}全部栏目</button>`)}
<div class="cadm-bar"><button type="button" class="btn btn--primary btn--sm" data-cadm="new">${icon('plus')}新建</button><button type="button" class="btn btn--soft btn--sm" data-cadm="export"${list.length ? '' : ' disabled'}>${icon('download')}导出 JSON</button><label class="btn btn--soft btn--sm cadm-import">${icon('upload')}导入 JSON<input type="file" accept="application/json,.json" data-cadm="import" class="visually-hidden"></label></div>
${list.length ? `<div class="adm-table-wrap" tabindex="0" role="region" aria-label="${e(s.label)}条目"><table class="adm-table cadm-table"><caption class="visually-hidden">${e(s.label)}：共 ${list.length} 条</caption><thead><tr><th scope="col">标题</th><th scope="col">地址</th><th scope="col">日期</th><th scope="col">状态</th><th scope="col">操作</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="empty">还没有条目。点「新建」从空白模板开始，或导入 JSON。</p>'}`,
    ),
  );
}

// ------------------------------------------------------------ 编辑
async function openEditor(key: ContentSectionKey, slug: string | null, from?: ContentItem): Promise<void> {
  const s = contentSection(key)!;
  let value: ContentItem;
  if (slug) value = (await ctx.fetch<Record<string, ContentItem>>(api(key, slug)))[s.item]!;
  else if (from) value = { ...structuredClone(from), slug: `${String(from.slug ?? 'item')}-copy`.slice(0, 60), status: 'draft' };
  else value = newItemFrom(CONTENT_TEMPLATES[key].shape, today());
  editing = { key, slug, value, tab: 'form', issues: [], known: list.map((x) => x.slug).filter((x) => x !== slug) };
  await renderEditor();
  await revalidate();
}

async function renderEditor(): Promise<void> {
  const ed = editing!;
  const s = contentSection(ed.key)!;
  const o = await formOptions(ed.key, !!ed.slug);
  const title = ed.slug ? `编辑：${String(ed.value.title ?? ed.slug)}` : `新建${s.label}条目`;
  const tabs = `<div class="adm-seg cadm-tabs" role="group" aria-label="编辑方式">${(['form', 'json'] as const).map((t) => `<button type="button" class="adm-seg__b${ed.tab === t ? ' is-on' : ''}" data-cadm="tab" data-tab="${t}" aria-pressed="${ed.tab === t}">${t === 'form' ? '表单' : 'JSON'}</button>`).join('')}</div>`;
  const body =
    ed.tab === 'form'
      ? `<form class="cf" id="cf" novalidate>${renderForm(ed.value, o)}</form>`
      : `<div class="cf-field"><label for="cf-json">整份 JSON <span class="cf-key">改完切回「表单」或直接保存</span></label><textarea id="cf-json" class="cf-json" rows="24" spellcheck="false">${e(ed.json ?? JSON.stringify(ed.value, null, 2))}</textarea>${ed.jsonError ? `<p class="cf-err" role="alert">${e(ed.jsonError)}</p>` : ''}</div>`;
  ctx.mount(
    ctx.tile(
      'twothird',
      `${ctx.head(iconOf(ed.key), title, `<button type="button" class="btn btn--ghost btn--sm" data-cadm="back">${icon('arrowLeft')}${e(s.label)}</button>`)}${tabs}${body}
<div class="cadm-bar cadm-bar--end"><button type="button" class="btn btn--primary" data-cadm="save">${icon('check')}保存</button><button type="button" class="btn btn--soft" data-cadm="preview">${icon('eye')}预览</button>${ed.slug ? `<button type="button" class="btn btn--ghost" data-cadm="del" data-slug="${e(ed.slug)}">删除</button>` : ''}</div>`,
      'cadm-editor',
    ) +
      ctx.tile('third', `${ctx.head('check', '校验')}<div id="cadm-issues" role="status" aria-live="polite">${issuesHtml(ed.issues)}</div>`, 'cadm-side') +
      ctx.tile('full', `${ctx.head('eye', '预览')}<div id="cadm-preview" class="cadm-preview"><p class="muted">点「预览」用前台详情页的样子看这一条（草稿也能看）。</p></div>`, 'cadm-preview-tile'),
  );
  markInvalid(ed.issues);
}

function issuesHtml(issues: ContentIssue[]): string {
  if (!issues.length) return '<p class="cadm-ok">没有问题，可以保存。</p>';
  return `<p><b>${issues.length}</b> 处需要修改：</p><ul class="cadm-issues">${issues.map((i) => `<li><button type="button" class="link" data-cadm="goto" data-path="${e(i.path)}"><code>${e(i.path || '(整体)')}</code></button> ${e(i.message)}</li>`).join('')}</ul>`;
}

let timer: ReturnType<typeof setTimeout> | undefined;
async function revalidate(): Promise<void> {
  const ed = editing;
  if (!ed) return;
  const o = await formOptions(ed.key, !!ed.slug);
  const v = await validator(ed.key);
  ed.issues = v(cleanForSave(ed.value, o.optional), ed.known).issues;
  const box = ctx.root.querySelector('#cadm-issues');
  if (box) box.innerHTML = issuesHtml(ed.issues);
  markInvalid(ed.issues);
}
/** 有问题的输入控件标 aria-invalid（只找输入控件：增删按钮也带 data-path）。 */
function markInvalid(issues: ContentIssue[]): void {
  ctx.root.querySelectorAll<HTMLElement>('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
  for (const i of issues) ctx.root.querySelector<HTMLElement>(`[data-k][data-path="${CSS.escape(i.path)}"]`)?.setAttribute('aria-invalid', 'true');
}
const later = () => {
  clearTimeout(timer);
  timer = setTimeout(() => void revalidate(), 250);
};

/** JSON 视图的文字 → 值；解析失败时留在 JSON 视图并提示。 */
function syncJson(): boolean {
  const ed = editing!;
  if (ed.tab !== 'json') return true;
  const raw = ctx.root.querySelector<HTMLTextAreaElement>('#cf-json')?.value ?? ed.json ?? '';
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('需要一个 JSON 对象');
    ed.value = v as ContentItem;
    ed.json = undefined;
    ed.jsonError = undefined;
    return true;
  } catch (err) {
    ed.json = raw;
    ed.jsonError = `JSON 解析失败：${(err as Error).message}`;
    return false;
  }
}

async function save(): Promise<void> {
  const ed = editing!;
  if (!syncJson()) return void (await renderEditor());
  const o = await formOptions(ed.key, !!ed.slug);
  const clean = cleanForSave(ed.value, o.optional) as ContentItem;
  const v = (await validator(ed.key))(clean, ed.known);
  if (v.issues.length) {
    ed.issues = v.issues;
    await renderEditor();
    ctx.msg(`还有 ${v.issues.length} 处需要修改`, true);
    return;
  }
  const slug = String(clean.slug ?? '');
  if (!ed.slug && list.some((x) => x.slug === slug) && !confirm(`地址「${slug}」已经有条目了，覆盖它吗？`)) return;
  const s = contentSection(ed.key)!;
  try {
    const r = await ctx.put<Record<string, ContentItem>>(api(ed.key, slug), clean);
    ed.value = r[s.item] ?? clean;
    ed.slug = slug;
    if (!list.some((x) => x.slug === slug)) list.push({ slug, title: String(clean.title ?? slug), status: String(clean.status ?? '') });
    ed.issues = [];
    await renderEditor();
    ctx.msg(`已保存「${String(ed.value.title ?? slug)}」`);
  } catch (err) {
    ctx.msg(ctx.errText(err), true);
  }
}

async function preview(): Promise<void> {
  const ed = editing!;
  if (!syncJson()) return void (await renderEditor());
  const box = ctx.root.querySelector<HTMLElement>('#cadm-preview');
  if (!box) return;
  const o = await formOptions(ed.key, !!ed.slug);
  const clean = cleanForSave(ed.value, o.optional) as ContentItem;
  const v = (await validator(ed.key))(clean, ed.known);
  const route = detailRoute(ed.key, String(clean.slug ?? 'preview'));
  try {
    await loadRouteView(route);
    const [k] = needs(route);
    const page = renderRoute(route, await ctx.site(), k ? { [k]: v.item ?? clean } : {});
    box.innerHTML = `${v.issues.length ? `<p class="cf-err" role="note">还有 ${v.issues.length} 处问题没改，预览可能不完整。</p>` : ''}<div class="cadm-preview__page" inert>${page.top}${page.main}</div>`;
    box.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    box.innerHTML = `<p class="cf-err" role="alert">预览失败：${e((err as Error).message)}（先按校验提示改好再预览）</p>`;
  }
}

async function remove(slug: string): Promise<void> {
  const key = (editing?.key ?? sel)!;
  const x = list.find((i) => i.slug === slug);
  if (!confirm(`删除「${x ? titleOf(x) : slug}」？删除后不能恢复。`)) return;
  try {
    await ctx.fetch(api(key, slug), { method: 'DELETE' });
    ctx.msg('已删除');
    await renderList(key);
  } catch (err) {
    ctx.msg(ctx.errText(err), true);
  }
}

async function exportAll(): Promise<void> {
  const key = sel!;
  const s = contentSection(key)!;
  const items = await Promise.all(list.map(async (x) => (await ctx.fetch<Record<string, ContentItem>>(api(key, x.slug)))[s.item]));
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${s.api}-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  ctx.msg(`已导出 ${items.length} 条`);
}

/** 导入：一个对象或对象数组；逐条校验，合格的整份写入，结果汇总在提示里。 */
async function importFile(file: File): Promise<void> {
  const key = sel!;
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return ctx.msg('不是合法的 JSON 文件', true);
  }
  const items = (Array.isArray(data) ? data : [data]) as ContentItem[];
  const v = await validator(key);
  const slugs = new Set([...list.map((x) => x.slug), ...items.map((i) => String(i?.slug ?? ''))]);
  let ok = 0;
  const bad: string[] = [];
  for (const it of items) {
    const slug = String(it?.slug ?? '');
    const r = v(it, [...slugs].filter((x) => x !== slug));
    if (r.issues.length || !r.item) {
      bad.push(`${slug || '(无地址)'}：${r.issues[0]?.path ?? ''} ${r.issues[0]?.message ?? ''}`);
      continue;
    }
    try {
      await ctx.put(api(key, slug), it);
      ok++;
    } catch (err) {
      bad.push(`${slug}：${ctx.errText(err)}`);
    }
  }
  await renderList(key);
  ctx.msg(`导入 ${ok} 条${bad.length ? `，${bad.length} 条未通过：${bad.slice(0, 3).join('；')}${bad.length > 3 ? '…' : ''}` : ''}`, bad.length > 0);
}

// ------------------------------------------------------------ 事件
function bind(): void {
  if (bound) return;
  bound = true;
  const root = ctx.root;
  root.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    const a = t.closest<HTMLElement>('[data-cadm]');
    const cf = t.closest<HTMLElement>('[data-cf]');
    if (cf && editing) return void formOp(cf);
    if (!a) return;
    const act = a.dataset.cadm!;
    const slug = a.dataset.slug ?? '';
    const run = (p: Promise<unknown>) => void p.catch((err) => ctx.msg(ctx.errText(err), true));
    switch (act) {
      case 'open':
        return run(renderList(a.dataset.key as ContentSectionKey));
      case 'index':
        return run(renderIndex());
      case 'back':
        editing = null;
        return run(renderList(sel!));
      case 'new':
        return run(openEditor(sel!, null));
      case 'edit':
        return run(openEditor(sel!, slug));
      case 'dup':
        return run(
          (async () => {
            const s = contentSection(sel!)!;
            const item = (await ctx.fetch<Record<string, ContentItem>>(api(sel!, slug)))[s.item]!;
            await openEditor(sel!, null, item);
          })(),
        );
      case 'del':
        return run(remove(slug));
      case 'export':
        return run(exportAll());
      case 'tab': {
        const ed = editing!;
        const to = a.dataset.tab as 'form' | 'json';
        if (to === ed.tab) return;
        if (ed.tab === 'json' && !syncJson()) return run(renderEditor());
        ed.tab = to;
        ed.json = undefined;
        return run(renderEditor().then(revalidate));
      }
      case 'save':
        return run(save());
      case 'preview':
        return run(preview());
      case 'goto': {
        const path = a.dataset.path ?? '';
        if (editing?.tab === 'json') return void ctx.root.querySelector<HTMLElement>('#cf-json')?.focus();
        const el = ctx.root.querySelector<HTMLElement>(`[data-k][data-path="${CSS.escape(path)}"]`) ?? ctx.root.querySelector<HTMLElement>(`[data-list="${CSS.escape(path)}"] button, [data-list="${CSS.escape(path)}"]`);
        el?.focus();
        el?.scrollIntoView({ block: 'center' });
        return;
      }
    }
  });
  const onInput = (ev: Event) => {
    const t = ev.target as HTMLInputElement;
    if (!editing) return;
    if (t.id === 'cf-json') {
      editing.json = t.value;
      return;
    }
    const path = t.dataset.path;
    if (!path || !t.closest('#cf')) return;
    setAt(editing.value, path, readInput(t));
    later();
  };
  root.addEventListener('input', onInput);
  root.addEventListener('change', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.dataset.cadm === 'import' && t.files?.[0]) return void importFile(t.files[0]).catch((err) => ctx.msg(ctx.errText(err), true));
    onInput(ev);
  });
}

/** 表单里的增删、上下移：改值、重绘、把焦点放回合适的位置。 */
function formOp(btn: HTMLElement): void {
  const ed = editing!;
  const op = btn.dataset.cf!;
  const path = btn.dataset.path ?? '';
  void (async () => {
    const o = await formOptions(ed.key, !!ed.slug);
    let focus = '';
    if (op === 'add') {
      const i = addAt(ed.value, path, elementFor(path, o));
      focus = `${path}.${i}`;
    } else if (op === 'del') {
      removeAt(ed.value, path);
      focus = path.split('.').slice(0, -1).join('.');
    } else if (op === 'up' || op === 'down') {
      const to = moveAt(ed.value, path, op === 'up' ? -1 : 1);
      if (to !== null) focus = `${path.split('.').slice(0, -1).join('.')}.${to}`;
    }
    await renderEditor();
    await revalidate();
    const target =
      ctx.root.querySelector<HTMLElement>(`[data-k][data-path="${CSS.escape(focus)}"]`) ??
      ctx.root.querySelector<HTMLElement>(`[data-k][data-path^="${CSS.escape(`${focus}.`)}"]`) ??
      ctx.root.querySelector<HTMLElement>(`[data-list="${CSS.escape(focus)}"] [data-cf="add"]`);
    target?.focus();
  })();
}

/** 从后台导航进入：回到栏目一览。 */
export function resetContentView(): void {
  sel = null;
  editing = null;
}

/** 测试用：重置模块状态。 */
export function resetContentAdmin(): void {
  sel = null;
  editing = null;
  list = [];
  validators.clear();
  bound = false;
}
export const _state = () => ({ sel, editing, list });
export { setAt };
