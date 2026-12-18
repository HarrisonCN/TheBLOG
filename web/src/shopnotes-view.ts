/**
 * L97 / v1.97.0 探店笔记页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/shopnotes/ 笔记卡片（店名、街区、人均、次数、最近一次），
 * /shopnotes/:slug/ 详情：为什么推荐、氛围与避雷提醒、按日期排列的到店记录（点了什么、同行、一句话）。JS 加载后可点「我想去」，只记在本机。
 * 示例店名、昵称和评价全部虚构，不指任何真实店铺；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { VIBES, CATEGORIES, PRICES, shopLine, visitLine, type Item, type Summary } from '@blog/core/shopnotes-core';

function body(it: Item): string {
  const visits = it.visits
    .map((h, i) => `<li class="sn-visit"><span class="sn-visit__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.dish)} <span class="small muted">· ${e(h.who)} · <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>${e(h.note)}</p></div></li>`)
    .join('');
  return `<section class="sn-info" aria-labelledby="sn-i-h"><h2 id="sn-i-h">为什么推荐</h2><p>${e(it.intro)}</p><ul class="sn-facts small"><li>店名：${e(it.venue)}</li><li>街区：${e(it.area)}</li><li>类别：${CATEGORIES[it.category]}</li><li>人均：${PRICES[it.price]}</li><li>氛围：${VIBES[it.vibe]}</li></ul><p class="sn-tips"><strong>避雷与小提醒：</strong>${e(it.tips)}</p></section><section class="sn-route" aria-labelledby="sn-r-h"><h2 id="sn-r-h">到店记录</h2><p class="small muted">${e(visitLine(it.visits))}。</p><ol class="sn-visits">${visits}</ol></section><section class="sn-want" data-sn-want hidden aria-labelledby="sn-w-h"><h2 id="sn-w-h">想去这家？</h2><p class="sn-line" data-sn-line role="status"></p><button type="button" class="btn btn--sm" data-sn-toggle aria-pressed="false">我想去</button> <button type="button" class="btn btn--sm btn--ghost" data-sn-clear>清空我的想去清单</button></section><section class="sn-act"><p class="small muted">店名、昵称和评价均为虚构示例，不指任何真实店铺；「我想去」只记在你自己的浏览器里，不会发给任何人。写探店笔记前请看<a href="/guidelines/">社区守则</a>，不要在公开页面留私人电话，也不要点名攻击店家或店员。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'shopnoteitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '探店笔记', base: '/shopnotes/', cls: 'sn', title: it.title, summary: it.summary, sub: shopLine({ venue: it.venue, area: it.area, price: it.price, visits: it.visits.length }), note: '示例笔记：店名、昵称和评价全部虚构；「我想去」只在你自己的浏览器里。', body: body(it), attrs: `data-shopnoteitem="${e(it.slug)}"`, noteIcon: 'mapPin' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '探店笔记',
    desc: '一家店去了几次、每次点了什么、值不值得再去：带人均档位和避雷提醒；「想去清单」只存在你的浏览器里',
    base: '/shopnotes/',
    cls: 'sn',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(shopLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small sn-chip" data-sn-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有探店笔记。',
    top: '<p class="small muted">示例笔记：店名、昵称和评价全部虚构，不指任何真实店铺。</p>',
    attrs: 'data-shopnotes',
  });
}
