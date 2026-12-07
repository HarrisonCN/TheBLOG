/**
 * L75 / v1.75.0 社区维基页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/wiki/ 词条卡片（分类、标签、修订数、最近更新）；
 * /wiki/:slug/ 当前版正文（[[互链]] 转成站内链接）、修订历史（每一版都可展开阅读）、最新一版与上一版的差异。JS 加载后可以任选两个版本对比。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { chips, ckDetail, ckList } from './ck-view';
import { currentRev, diffParas, diffStat, segments, TOPICS, type Item, type Op, type Summary } from '@blog/core/wiki-core';
import type { SiteData } from './types';
void icon;

const para = (t: string) =>
  `<p>${segments(t)
    .map((s) => (s.t === 'text' ? e(s.s) : `<a class="wk-link" href="${url(`/wiki/${s.slug}/`)}">${e(s.label)}</a>`))
    .join('')}</p>`;
const sub = (it: Item) => `社区维基 · ${TOPICS[it.topic]} · ${it.revisions.length} 个版本`;
const attrs = (it: Item) => `data-wiki="${e(it.slug)}"`;
const meta = (s: Summary) => `${TOPICS[s.topic]} · ${s.revs} 个版本 · ${s.editors} 位编辑 · ${s.updated} 更新`;
const sorted = (it: Item) => [...it.revisions].sort((a, b) => b.rev - a.rev);
/** 差异块：删除 / 新增 / 未变各一行，带文字标记，不只靠颜色 */
export function diffHtml(ops: Op[]): string {
  const mark = { '=': '　', '+': '＋', '-': '－' } as const;
  const cls = { '=': 'same', '+': 'add', '-': 'del' } as const;
  const word = { '=': '未变', '+': '新增', '-': '删除' } as const;
  return `<ul class="wk-diff" role="list">${ops.map((o) => `<li class="wk-diff__${cls[o.op]}"><span class="wk-diff__m" aria-hidden="true">${mark[o.op]}</span><span class="visually-hidden">${word[o.op]}：</span>${e(o.text)}</li>`).join('')}</ul>`;
}
function body(it: Item): string {
  const list = sorted(it);
  const cur = currentRev(it);
  const prev = list[1];
  const hist = list
    .map((r) => `<li data-rev="${r.rev}"><details><summary>第 ${r.rev} 版 · ${e(r.date)} · ${e(r.editor)} · ${e(r.note)}${r.rev === cur.rev ? '（当前）' : ''}</summary><div class="wk-rev">${r.body.map((t) => `<p data-wk-p>${e(t)}</p>`).join('')}</div></details></li>`)
    .join('');
  const diff = prev
    ? `<p class="small muted" data-wk-stat role="status">第 ${prev.rev} 版 → 第 ${cur.rev} 版：${e(diffStat(diffParas(prev.body, cur.body)))}</p><div data-wk-diff>${diffHtml(diffParas(prev.body, cur.body))}</div>`
    : '<p class="muted small">这个词条只有一个版本，还没有可对比的修改。</p>';
  return `<section aria-labelledby="wk-body-h"><h2 id="wk-body-h">正文</h2><div class="wk-text">${cur.body.map(para).join('')}</div><p class="small muted">${chips(it.tags)} 当前是第 ${cur.rev} 版（${e(cur.date)} · ${e(cur.editor)}：${e(cur.note)}）。</p></section>
<section aria-labelledby="wk-hist-h"><h2 id="wk-hist-h">修订历史</h2><ol class="wk-revs" reversed role="list">${hist}</ol></section>
<section aria-labelledby="wk-diff-h"><h2 id="wk-diff-h">版本差异</h2>${diff}${list.length > 1 ? `<form class="wk-cmp" data-wk-cmp hidden><label class="small">从 <select name="from" data-wk-from>${list.map((r) => `<option value="${r.rev}">第 ${r.rev} 版</option>`).join('')}</select></label> <label class="small">到 <select name="to" data-wk-to>${list.map((r) => `<option value="${r.rev}">第 ${r.rev} 版</option>`).join('')}</select></label> <button type="submit" class="btn btn--sm">对比这两个版本</button></form>` : ''}</section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'wikientry' }>, it: Item): Page {
  return ckDetail(site, route, { label: '社区维基', base: '/wiki/', cls: 'wk', title: it.title, summary: it.summary, sub: sub(it), note: '示例维基词条：内容、编辑者和修订记录全部虚构；词条里的 [[互链]] 会指向本站的其他词条。', body: body(it), attrs: attrs(it), noteIcon: 'book' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '社区维基',
    desc: '大家一起写的词条：每次修改都留下版本，随时对比差异，词条之间可以互相链接',
    base: '/wiki/',
    cls: 'wk',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: e(meta(s)) })),
    empty: '还没有词条。',
    top: '<p class="small muted">词条由社区一起维护。每次修改都是一个新版本，旧版本不会丢。</p>',
  });
}
