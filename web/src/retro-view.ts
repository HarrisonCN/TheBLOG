/**
 * L98 / v1.98.0 每周复盘页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/retro/ 复盘册卡片（主题、范围、强度、周数、最近一次），
 * /retro/:slug/ 详情：为什么写、心情与给自己的提醒、按日期排列的复盘记录（做了什么、收获、下周打算）。JS 加载后可点「收藏」，只记在本机。
 * 示例主题、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { MOODS, CATEGORIES, PACES, retroLine, weekLine, type Item, type Summary } from '@blog/core/retro-core';

function body(it: Item): string {
  const weeks = it.weeks
    .map((h, i) => `<li class="rt-week"><span class="rt-week__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.done)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>收获：${e(h.learned)}</p><p>下周打算：${e(h.next)}</p></div></li>`)
    .join('');
  return `<section class="rt-info" aria-labelledby="rt-i-h"><h2 id="rt-i-h">为什么写这本复盘</h2><p>${e(it.intro)}</p><ul class="rt-facts small"><li>主题：${e(it.goal)}</li><li>范围：${e(it.scope)}</li><li>类别：${CATEGORIES[it.category]}</li><li>投入：${PACES[it.pace]}</li><li>心情：${MOODS[it.mood]}</li></ul><p class="rt-reminder"><strong>给自己的提醒：</strong>${e(it.reminder)}</p></section><section class="rt-route" aria-labelledby="rt-r-h"><h2 id="rt-r-h">复盘记录</h2><p class="small muted">${e(weekLine(it.weeks))}。</p><ol class="rt-weeks">${weeks}</ol></section><section class="rt-want" data-rt-want hidden aria-labelledby="rt-w-h"><h2 id="rt-w-h">想参考这本？</h2><p class="rt-line" data-rt-line role="status"></p><button type="button" class="btn btn--sm" data-rt-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-rt-clear>清空我的复盘收藏</button></section><section class="rt-act"><p class="small muted">店名、昵称和评价均为虚构示例，不指任何真实店铺；「我想去」只记在你自己的浏览器里，不会发给任何人。写每周复盘前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'retroitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '每周复盘', base: '/retro/', cls: 'rt', title: it.title, summary: it.summary, sub: retroLine({ goal: it.goal, scope: it.scope, pace: it.pace, weeks: it.weeks.length }), note: '示例复盘：主题、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-retroitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '每周复盘',
    desc: '按周写下做了什么、学到什么、下周打算：一本复盘册带投入强度和给自己的提醒；「复盘收藏」只存在你的浏览器里',
    base: '/retro/',
    cls: 'rt',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(retroLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small rt-chip" data-rt-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有复盘册。',
    top: '<p class="small muted">示例复盘：主题、昵称和内容全部虚构。</p>',
    attrs: 'data-retro',
  });
}
