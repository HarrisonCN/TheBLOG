/**
 * 1.63 通用内容后台的表单（纯函数，单测直接测）：
 * - shapeOf / optionalPaths：从一组样本推导「只有结构、没有内容」的模板与可选字段（@blog/core/content-templates 由此生成）；
 * - renderForm：按 content-kit 字段表（有的话）或数据本身的类型生成表单——文字 / 长文本 / 数字 / 开关 / 下拉 / 日期，
 *   嵌套对象是 fieldset，数组可以增删、上移下移；每个输入框带 data-path（点号路径，与校验问题的 path 一致）；
 * - setAt / getAt / readInput / addAt / removeAt / moveAt：表单事件改的是内存里的 JSON 值，结构变了再重绘（按钮用 data-cf，不和后台全局的 data-act 冲突）；
 * - cleanForSave：可选字段留空时不写入（各栏目的校验对「给了但为空」会报错）。
 * 所有输出都转义，值从不进 innerHTML 的属性以外的地方。
 */
import type { Field, Schema } from '@blog/core/content-kit';
import { escapeHtml as e } from './markdown';

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);

// ------------------------------------------------------------ 结构模板
/** 从一组样本推导结构模板：对象取所有样本键的并集，数组保留一个元素的结构（字符串 / 数字数组为空数组），字符串变空，数字 0，布尔 false。 */
export function shapeOf(values: unknown[]): unknown {
  const vs = values.filter((v) => v !== undefined && v !== null);
  if (!vs.length) return '';
  if (vs.every(Array.isArray)) {
    const els = (vs as unknown[][]).flat();
    return els.length && els.every(isObj) ? [shapeOf(els)] : [];
  }
  if (vs.every(isObj)) {
    const out: Obj = {};
    const keys: string[] = [];
    for (const v of vs as Obj[]) for (const k of Object.keys(v)) if (!keys.includes(k)) keys.push(k);
    for (const k of keys) out[k] = shapeOf((vs as Obj[]).map((v) => v[k]));
    return out;
  }
  const v = vs[0];
  return typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : '';
}

/** 不是每个样本都有的键 = 可选字段；路径里数组元素写成 []（例如 steps[].note）。 */
export function optionalPaths(values: unknown[], path = ''): string[] {
  const vs = values.filter((v) => v !== undefined && v !== null);
  if (vs.length && vs.every(Array.isArray)) {
    const els = (vs as unknown[][]).flat();
    return els.length && els.every(isObj) ? optionalPaths(els, `${path}[]`) : [];
  }
  if (!vs.length || !vs.every(isObj)) return [];
  const keys: string[] = [];
  for (const v of vs as Obj[]) for (const k of Object.keys(v)) if (!keys.includes(k)) keys.push(k);
  const out: string[] = [];
  for (const k of keys) {
    const p = path ? `${path}.${k}` : k;
    const present = (vs as Obj[]).map((v) => v[k]);
    if (present.some((x) => x === undefined)) out.push(p);
    out.push(...optionalPaths(present, p));
  }
  return out;
}

/** 点号路径（steps.0.note）→ 模板路径（steps[].note） */
export const shapePath = (path: string) => path.replace(/\.(\d+)(?=\.|$)/g, '[]');

/** 新条目：模板的深拷贝，日期填今天，状态草稿，虚构声明为 true。 */
export function newItemFrom(shape: unknown, today: string): Obj {
  const item = structuredClone(isObj(shape) ? shape : {}) as Obj;
  if ('date' in item && !item.date) item.date = today;
  if ('status' in item) item.status = 'draft';
  if ('fictional' in item) item.fictional = true;
  return item;
}

// ------------------------------------------------------------ 路径读写
const keysOf = (path: string) => (path ? path.split('.') : []);
export function getAt(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const k of keysOf(path)) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Obj)[k];
  }
  return cur;
}
export function setAt(root: Obj, path: string, v: unknown): void {
  const ks = keysOf(path);
  let cur: Obj = root;
  ks.forEach((k, i) => {
    if (i === ks.length - 1) {
      if (Array.isArray(cur)) cur[Number(k)] = v;
      else cur[k] = v;
      return;
    }
    const next = Array.isArray(cur) ? cur[Number(k)] : cur[k];
    if (next === null || typeof next !== 'object') {
      const fresh = /^\d+$/.test(ks[i + 1]!) ? [] : {};
      if (Array.isArray(cur)) cur[Number(k)] = fresh;
      else cur[k] = fresh;
      cur = fresh as Obj;
    } else cur = next as Obj;
  });
}

/** 一个输入控件的值（按 data-k 解析）。 */
export function readInput(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): unknown {
  const k = el.dataset.k;
  if (k === 'bool') return (el as HTMLInputElement).checked;
  if (k === 'num') return el.value.trim() === '' ? '' : Number(el.value);
  return el.value;
}

/** 数组操作：新元素按字段表 / 模板生成。 */
export function addAt(root: Obj, path: string, element: unknown): number {
  const arr = getAt(root, path);
  const list = Array.isArray(arr) ? arr : [];
  if (!Array.isArray(arr)) setAt(root, path, list);
  list.push(structuredClone(element));
  return list.length - 1;
}
export function removeAt(root: Obj, path: string): void {
  const ks = keysOf(path);
  const idx = Number(ks.pop());
  const arr = getAt(root, ks.join('.'));
  if (Array.isArray(arr)) arr.splice(idx, 1);
}
export function moveAt(root: Obj, path: string, delta: -1 | 1): number | null {
  const ks = keysOf(path);
  const idx = Number(ks.pop());
  const arr = getAt(root, ks.join('.'));
  if (!Array.isArray(arr)) return null;
  const to = idx + delta;
  if (to < 0 || to >= arr.length) return null;
  [arr[idx], arr[to]] = [arr[to], arr[idx]];
  return to;
}

/** 整个值都是空的：空串 / 空数组 / 0 / false，或只由这些组成的对象。 */
function blankDeep(v: unknown): boolean {
  if (v === '' || v === 0 || v === false || v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (isObj(v)) return Object.values(v).every(blankDeep);
  return false;
}

/** 保存前：可选字段留空就去掉（空串、没勾的可选勾选框、空数组，或者整组都没填的可选对象，例如可选的配图）。 */
export function cleanForSave(value: unknown, optional: ReadonlySet<string>, path = ''): unknown {
  if (Array.isArray(value)) return value.map((v, i) => cleanForSave(v, optional, path ? `${path}.${i}` : String(i)));
  if (!isObj(value)) return value;
  const out: Obj = {};
  for (const [k, v] of Object.entries(value)) {
    const p = path ? `${path}.${k}` : k;
    const blank = v === '' || v === false || (Array.isArray(v) && v.length === 0) || (isObj(v) && blankDeep(v));
    if (blank && optional.has(shapePath(p))) continue;
    out[k] = cleanForSave(v, optional, p);
  }
  return out;
}

// ------------------------------------------------------------ 表单
/** 常见字段的中文名（没有字段表的栏目用；其余显示原始键名）。 */
export const LABELS: Record<string, string> = {
  slug: '地址', title: '标题', summary: '简介', date: '日期', status: '状态', fictional: '虚构声明', body: '正文', text: '文字', note: '备注',
  notes: '备注', tags: '标签', alt: '替代文字', src: '图片地址', w: '宽', h: '高', credit: '署名', caption: '说明', name: '名称', id: '编号',
  intro: '导语', items: '条目', steps: '步骤', image: '图片', cover: '封面', author: '作者', quote: '引语', quotes: '引语', reading: '读音',
  aliases: '别名', category: '分类', related: '相关', en: '英文', url: '链接', lat: '纬度', lng: '经度', tip: '拍摄提示', stops: '站点',
  no: '编号', start: '开始', end: '结束', place: '地点', host: '主办', capacity: '名额', person: '受访人', role: '身份', answer: '回答', question: '问题',
  editor: '编者按', pages: '篇目', layout: '版式', photos: '照片', groups: '分组', rubric: '评分量表', weight: '权重', score: '得分', due: '截止',
  deadline: '截止时间', organizer: '主办方', week: '周次', theme: '主题', iso: 'ISO', stock: '片种', format: '画幅', push: '推拉', lights: '光源',
  angle: '角度', power: '功率', points: '兴趣点', guides: '辅助线', palette: '配色', hex: '色值', use: '用途', lessons: '课时', assignment: '作业',
  replies: '回复', options: '选项', correct: '正确答案', explain: '解析', segments: '段落', rules: '规则', members: '成员', posts: '帖子',
};
const LONG = new Set(['summary', 'body', 'text', 'note', 'intro', 'editor', 'answer', 'quote', 'caption', 'description', 'desc', 'transcript', 'explain', 'brief', 'statement', 'story', 'rules', 'tip']);
const STATUS = ['draft', 'published'] as const;
const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布' };

const idOf = (path: string) => `cf-${path.replace(/[^\w-]/g, '_')}`;
const labelOf = (key: string, f?: Field) => f?.label ?? LABELS[key] ?? key;

export interface FormOptions {
  /** content-kit：BASE 之外的字段表（BASE 的 slug / title / summary 自动补上） */
  schema?: Schema;
  /** 结构模板（新增数组元素时用） */
  shape: unknown;
  optional: ReadonlySet<string>;
  /** 编辑已有条目时锁定地址：改地址会变成另一个条目 */
  lockSlug?: boolean;
}

const BASE_SCHEMA: Schema = { slug: { k: 's', label: '地址', max: 60 }, title: { k: 's', label: '标题', max: 60 }, summary: { k: 's', label: '简介', max: 160 } };

/** 按字段表给数组新元素 / 新字段一个空值。 */
export function blankFor(f: Field): unknown {
  switch (f.k) {
    case 's': case 'd': case 'dt': case 'u': return '';
    case 'e': return f.vals[0] ?? '';
    case 'i': return f.lo;
    case 'b': return false;
    case 'p': case 't': return [];
    case 'l': return [];
  }
}
export function blankObject(schema: Schema): Obj {
  return Object.fromEntries(Object.entries(schema).filter(([, f]) => !('opt' in f && f.opt)).map(([k, f]) => [k, blankFor(f)]));
}

function hint(key: string, f?: Field): string {
  const bits: string[] = [];
  if (f && 'max' in f && f.k === 's') bits.push(`≤ ${f.max} 字`);
  if (f?.k === 'i') bits.push(`${f.lo}–${f.hi}`);
  if (f && (f.k === 'l' || f.k === 'p')) bits.push(`${f.min}–${f.max} 项`);
  if (f?.k === 't') bits.push(`最多 ${f.max} 个`);
  if (f && 'opt' in f && f.opt) bits.push('可选');
  return `<span class="cf-key"><code>${e(key)}</code>${bits.length ? ` · ${e(bits.join(' · '))}` : ''}</span>`;
}

function leaf(key: string, value: unknown, path: string, f: Field | undefined, o: FormOptions): string {
  const id = idOf(path);
  const label = `<label for="${id}">${e(labelOf(key, f))} ${hint(key, f)}</label>`;
  const common = `id="${id}" data-path="${e(path)}"`;
  const v = value === undefined || value === null ? '' : value;
  if (key === 'status' && !f) {
    return `<div class="cf-field">${label}<select ${common} data-k="str">${STATUS.map((s) => `<option value="${s}"${v === s ? ' selected' : ''}>${STATUS_LABEL[s]}（${s}）</option>`).join('')}</select></div>`;
  }
  if (f?.k === 'e') {
    return `<div class="cf-field">${label}<select ${common} data-k="str">${f.vals.map((s) => `<option value="${e(s)}"${v === s ? ' selected' : ''}>${e(s)}</option>`).join('')}</select></div>`;
  }
  if (f?.k === 'b' || (!f && typeof v === 'boolean')) {
    return `<div class="cf-field cf-field--check"><input type="checkbox" ${common} data-k="bool"${v === true ? ' checked' : ''}>${label}</div>`;
  }
  if (f?.k === 'i' || (!f && typeof v === 'number')) {
    const range = f?.k === 'i' ? ` min="${f.lo}" max="${f.hi}" step="1"` : ' step="any"';
    return `<div class="cf-field">${label}<input type="number" ${common} data-k="num" value="${e(String(v))}"${range}></div>`;
  }
  if (f?.k === 'd' || (!f && key === 'date')) return `<div class="cf-field">${label}<input type="date" ${common} data-k="str" value="${e(String(v))}"></div>`;
  if (f?.k === 'dt') return `<div class="cf-field">${label}<input type="datetime-local" ${common} data-k="str" value="${e(String(v))}"></div>`;
  if (f?.k === 'u') return `<div class="cf-field">${label}<input type="url" ${common} data-k="str" value="${e(String(v))}" placeholder="https://"></div>`;
  const s = String(v);
  const max = f && f.k === 's' ? ` maxlength="${f.max}"` : '';
  const ro = key === 'slug' && o.lockSlug && path === 'slug' ? ' readonly aria-readonly="true"' : '';
  if (LONG.has(key) || s.length > 80 || s.includes('\n')) return `<div class="cf-field">${label}<textarea ${common} data-k="str" rows="${Math.min(8, Math.max(3, Math.ceil(s.length / 60)))}"${max}>${e(s)}</textarea></div>`;
  return `<div class="cf-field">${label}<input type="text" ${common} data-k="str" value="${e(s)}"${max}${ro}></div>`;
}

function rowTools(path: string, i: number, n: number, what: string): string {
  return `<span class="cf-tools"><button type="button" class="btn btn--ghost btn--sm" data-cf="up" data-path="${e(path)}"${i === 0 ? ' disabled' : ''} aria-label="上移${e(what)}">↑</button><button type="button" class="btn btn--ghost btn--sm" data-cf="down" data-path="${e(path)}"${i === n - 1 ? ' disabled' : ''} aria-label="下移${e(what)}">↓</button><button type="button" class="btn btn--ghost btn--sm" data-cf="del" data-path="${e(path)}" aria-label="删除${e(what)}">删除</button></span>`;
}

function field(key: string, value: unknown, shape: unknown, path: string, f: Field | undefined, o: FormOptions): string {
  const isList = f ? f.k === 'l' || f.k === 'p' || f.k === 't' : Array.isArray(value ?? shape);
  if (isList) {
    const list = Array.isArray(value) ? value : [];
    const elShape = Array.isArray(shape) ? shape[0] : undefined;
    const objects = f ? f.k === 'l' : list.some(isObj) || isObj(elShape);
    const label = labelOf(key, f);
    const items = list
      .map((v, i) => {
        const p = `${path}.${i}`;
        const what = `${label}第 ${i + 1} 项`;
        if (objects) return `<fieldset class="cf-group cf-item"><legend>${e(label)} #${i + 1}${rowTools(p, i, list.length, what)}</legend>${fields(v, elShape, p, f?.k === 'l' ? f.of : undefined, o)}</fieldset>`;
        const id = idOf(p);
        const long = f?.k === 'p' || LONG.has(key) || String(v ?? '').length > 80;
        const ctl = long ? `<textarea id="${id}" data-path="${e(p)}" data-k="str" rows="3">${e(String(v ?? ''))}</textarea>` : `<input type="text" id="${id}" data-path="${e(p)}" data-k="${typeof v === 'number' ? 'num' : 'str'}" value="${e(String(v ?? ''))}">`;
        return `<div class="cf-row"><label for="${id}" class="visually-hidden">${e(what)}</label>${ctl}${rowTools(p, i, list.length, what)}</div>`;
      })
      .join('');
    return `<fieldset class="cf-group cf-list" data-list="${e(path)}"><legend>${e(label)} ${hint(key, f)}</legend>${items || '<p class="muted small">（空）</p>'}<button type="button" class="btn btn--soft btn--sm" data-cf="add" data-path="${e(path)}">添加${e(label)}</button></fieldset>`;
  }
  if (!f && (isObj(value) || (value === undefined && isObj(shape)))) {
    return `<fieldset class="cf-group"><legend>${e(labelOf(key))} ${hint(key)}</legend>${fields(value ?? {}, shape, path, undefined, o)}</fieldset>`;
  }
  return leaf(key, value, path, f, o);
}

function fields(value: unknown, shape: unknown, path: string, schema: Schema | undefined, o: FormOptions): string {
  const v = isObj(value) ? value : {};
  const sh = isObj(shape) ? shape : {};
  const keys: string[] = [];
  const push = (k: string) => void (keys.includes(k) || keys.push(k));
  if (schema) Object.keys(schema).forEach(push);
  Object.keys(sh).forEach(push);
  Object.keys(v).forEach(push);
  return keys.map((k) => field(k, v[k], sh[k], path ? `${path}.${k}` : k, schema?.[k], o)).join('');
}

/** 整份表单。顶层字段：有字段表时 BASE + 字段表在前，其余（模板 / 值里出现的）在后，日期 / 状态 / 虚构声明放最后。 */
export function renderForm(value: Obj, o: FormOptions): string {
  const top = o.schema ? { ...BASE_SCHEMA, ...o.schema } : undefined;
  const tail = ['date', 'status', 'fictional'];
  const sh = isObj(o.shape) ? o.shape : {};
  const keys: string[] = [];
  const push = (k: string) => void (keys.includes(k) || tail.includes(k) || keys.push(k));
  if (top) Object.keys(top).forEach(push);
  Object.keys(sh).forEach(push);
  Object.keys(value).forEach(push);
  for (const k of tail) if (k in sh || k in value || o.schema) keys.push(k);
  return keys.map((k) => field(k, value[k], sh[k], k, top?.[k], o)).join('');
}

/** 数组新元素：字段表里的子表 → 空对象；模板里的元素结构 → 深拷贝；否则空字符串。 */
export function elementFor(path: string, o: FormOptions): unknown {
  const sp = shapePath(path);
  const top = o.schema ? { ...BASE_SCHEMA, ...o.schema } : undefined;
  // 沿字段表走：a[].b → a.of.b
  if (top) {
    let sch: Schema | undefined = top;
    let f: Field | undefined;
    for (const k of sp.split('.')) {
      const name = k.replace(/\[\]$/, '');
      f = sch?.[name];
      sch = f?.k === 'l' ? f.of : undefined;
    }
    if (f?.k === 'l') return blankObject(f.of);
    if (f?.k === 'p' || f?.k === 't') return '';
  }
  const node = getAt(o.shape, sp.replace(/\[\]/g, '.0'));
  if (Array.isArray(node)) return node.length ? structuredClone(node[0]) : '';
  return '';
}
