/**
 * L90 / v1.90.0 年度回顾页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/year/ 回顾卡片列表（编辑、年份、气质、大事数），
 * /year/:slug/ 详情：简介、年度数据、按月份排列的年度大事（每件带去哪一页的链接）、致谢。JS 加载后：每件大事可点「我也在」，显示你在其中的件数。
 * 示例昵称、数据和内容全部虚构；「我也在」只记在本机，不统计；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { busiestMonth, byMonth, monthName, placeName, yearLine, type Item, type Summary } from '@blog/core/year-core';

function body(it: Item): string {
  const hl = byMonth(it.highlights)
    .map((h, i) => `<li class="yr-highlight" data-yr-highlight="${i}"><label class="yr-check" hidden><input type="checkbox" data-yr-box="${i}" aria-label="我也在：${e(h.title)}"> 我也在</label><div><h3><span class="ck-chip">${monthName(h.month)}</span> ${e(h.title)}</h3><p>${e(h.text)}</p><p class="small"><a href="${e(h.path)}">去「${e(placeName(h.path))}」</a></p></div></li>`)
    .join('');
  const stats = it.stats.map((s) => `<li class="yr-stat"><span class="yr-stat__v">${e(s.value)}</span> <span class="yr-stat__l">${e(s.label)}</span><span class="small muted"> ${e(s.note)}</span></li>`).join('');
  const busy = busiestMonth(it.highlights);
  return `<section class="yr-info" aria-labelledby="yr-i-h"><h2 id="yr-i-h">这一年</h2><p>${e(it.intro)}</p><p class="small muted">共 ${it.highlights.length} 件大事${busy ? `，${monthName(busy)}最热闹` : ''}。</p></section><section class="yr-stats" aria-labelledby="yr-d-h"><h2 id="yr-d-h">年度数据</h2><ul class="yr-stat-list">${stats}</ul></section><section class="yr-highlights" aria-labelledby="yr-s-h"><h2 id="yr-s-h">年度大事</h2><div class="yr-prog" data-yr-prog hidden><p class="yr-line" data-yr-line role="status"></p><progress class="yr-bar" data-yr-bar max="100" value="0" aria-label="我在其中的比例"></progress> <button type="button" class="btn btn--sm btn--ghost" data-yr-clear>清除标记</button></div><ol class="yr-list" data-yr-list>${hl}</ol></section><section class="yr-thanks" aria-labelledby="yr-b-h"><h2 id="yr-b-h">致谢 ${e(it.thanks)}</h2><p class="yr-quote">“${e(it.thanksLine)}”</p></section><section class="yr-act"><p class="small muted">编辑和致谢对象均为虚构示例。遇到问题，先看<a href="/guidelines/">社区守则</a>。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'yearitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '年度回顾', base: '/year/', cls: 'yr', title: it.title, summary: it.summary, sub: yearLine({ author: it.author, year: it.year, mood: it.mood, highlights: it.highlights.length }), note: '示例回顾：编辑、数据和内容全部虚构；「我也在」只在你自己的浏览器里。', body: body(it), attrs: `data-yearitem="${e(it.slug)}" data-total="${it.highlights.length}"`, noteIcon: 'globe' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '年度回顾',
    desc: '社区的一年：年度数据与按月份排的大事，每件都带你去对应的页面；「我也在」只存在你的浏览器里',
    base: '/year/',
    cls: 'yr',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: e(yearLine(s)), tail: `<span class="ck-card__meta small muted yr-chip" data-yr-chip="${e(s.slug)}" data-total="${s.highlights}" hidden></span>` })),
    empty: '还没有回顾。',
    top: '<p class="small muted">示例回顾：编辑、数据和内容全部虚构。</p>',
    attrs: 'data-year',
  });
}
