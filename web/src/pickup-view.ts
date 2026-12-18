/**
 * L109 / v1.109.0 线下约局页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/pickup/ 约局卡片（玩什么、区域、频率、场数、最近一次），
 * /pickup/:slug/ 详情：为什么组这个局、适合谁来、按日期排列的场次（玩什么、带什么、感受）。JS 加载后可点「收藏」，只记在本机。
 * 示例玩什么、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { SEATS, CATEGORIES, RHYTHMS, pickupLine, meetLine, type Item, type Summary } from '@blog/core/pickup-core';

function body(it: Item): string {
  const meets = it.meets
    .map((h, i) => `<li class="pk-entry"><span class="pk-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.play)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>物品：${e(h.bring)}</p><p>感受：${e(h.felt)}</p></div></li>`)
    .join('');
  return `<section class="pk-info" aria-labelledby="pk-i-h"><h2 id="pk-i-h">为什么组这个局</h2><p>${e(it.intro)}</p><ul class="pk-facts small"><li>玩什么：${e(it.activity)}</li><li>区域：${e(it.area)}</li><li>类别：${CATEGORIES[it.category]}</li><li>频率：${RHYTHMS[it.rhythm]}</li><li>席位：${SEATS[it.seats]}</li></ul><p class="pk-fit"><strong>适合谁来：</strong>${e(it.fit)}</p></section><section class="pk-route" aria-labelledby="pk-r-h"><h2 id="pk-r-h">场次</h2><p class="small muted">${e(meetLine(it.meets))}。</p><ol class="pk-meets">${meets}</ol></section><section class="pk-want" data-pk-want hidden aria-labelledby="pk-w-h"><h2 id="pk-w-h">想收藏这份线下约局？</h2><p class="pk-line" data-pk-line role="status"></p><button type="button" class="btn btn--sm" data-pk-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-pk-clear>清空我的收藏清单</button></section><section class="pk-act"><p class="small muted">玩什么、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。组约局前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'pickupitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '线下约局', base: '/pickup/', cls: 'pk', title: it.title, summary: it.summary, sub: pickupLine({ activity: it.activity, area: it.area, rhythm: it.rhythm, meets: it.meets.length }), note: '示例约局：玩什么、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-pickupitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '线下约局',
    desc: '找约局：玩什么、频率和席位、每场安排；收藏清单只存在你的浏览器里',
    base: '/pickup/',
    cls: 'pk',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(pickupLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small pk-chip" data-pk-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有约局。',
    top: '<p class="small muted">示例约局：玩什么、昵称和内容全部虚构。</p>',
    attrs: 'data-pickup',
  });
}
