/**
 * L103 / v1.103.0 小账页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/trips/ 小账卡片（目的地、住处、花费档、天数、最近一天），
 * /trips/:slug/ 详情：为什么记这次旅行、适合谁去、按日期排列的行程（去了哪、花费、避坑提示）。JS 加载后可点「收藏」，只记在本机。
 * 示例目的地、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { RIDES, CATEGORIES, BUDGETS, tripsLine, dayLine, type Item, type Summary } from '@blog/core/trips-core';

function body(it: Item): string {
  const legs = it.legs
    .map((h, i) => `<li class="tp-day"><span class="tp-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.spot)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>花费：${e(h.spend)}</p><p>避坑提示：${e(h.warn)}</p></div></li>`)
    .join('');
  return `<section class="tp-info" aria-labelledby="tp-i-h"><h2 id="tp-i-h">为什么记这次旅行</h2><p>${e(it.intro)}</p><ul class="tp-facts small"><li>目的地：${e(it.dest)}</li><li>住处：${e(it.stay)}</li><li>类别：${CATEGORIES[it.category]}</li><li>花费档：${BUDGETS[it.budget]}</li><li>出行方式：${RIDES[it.ride]}</li></ul><p class="tp-fit"><strong>适合谁去：</strong>${e(it.fit)}</p></section><section class="tp-route" aria-labelledby="tp-r-h"><h2 id="tp-r-h">行程</h2><p class="small muted">${e(dayLine(it.legs))}。</p><ol class="tp-legs">${legs}</ol></section><section class="tp-want" data-tp-want hidden aria-labelledby="tp-w-h"><h2 id="tp-w-h">想收藏这份小账？</h2><p class="tp-line" data-tp-line role="status"></p><button type="button" class="btn btn--sm" data-tp-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-tp-clear>清空我的收藏清单</button></section><section class="tp-act"><p class="small muted">目的地、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写小账前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'tripsitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '旅行小账', base: '/trips/', cls: 'tp', title: it.title, summary: it.summary, sub: tripsLine({ dest: it.dest, stay: it.stay, budget: it.budget, legs: it.legs.length }), note: '示例小账：目的地、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-tripsitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '旅行小账',
    desc: '找旅行小账：去哪、花费档和出行方式、行程；收藏清单只存在你的浏览器里',
    base: '/trips/',
    cls: 'tp',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(tripsLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一天 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small tp-chip" data-tp-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有小账。',
    top: '<p class="small muted">示例小账：目的地、昵称和内容全部虚构。</p>',
    attrs: 'data-trips',
  });
}
