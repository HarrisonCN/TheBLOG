/**
 * L96 / v1.96.0 图书漂流页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/bookdrift/ 漂流书卡片（书名、作者、方式、站数、现在在哪），
 * /bookdrift/:slug/ 详情：为什么推荐、品相与接力规则、按日期排列的漂流记录（城市、持书人、一句话）。JS 加载后可点「我想接力」，只记在本机。
 * 示例书友昵称、城市记录和留言全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { CONDITIONS, GENRES, MODES, driftLine, routeLine, type Item, type Summary } from '@blog/core/bookdrift-core';

function body(it: Item): string {
  const hops = it.hops
    .map((h, i) => `<li class="dr-hop"><span class="dr-hop__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.city)} <span class="small muted">· ${e(h.holder)} · <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>${e(h.note)}</p></div></li>`)
    .join('');
  return `<section class="dr-info" aria-labelledby="dr-i-h"><h2 id="dr-i-h">为什么推荐</h2><p class="dr-book">《${e(it.book)}》 · ${e(it.bookAuthor)} · 发起人 ${e(it.author)}</p><p>${e(it.intro)}</p><ul class="dr-facts small"><li>类别：${GENRES[it.genre]}</li><li>漂流方式：${MODES[it.mode]}</li><li>品相：${CONDITIONS[it.condition]}</li></ul><p class="dr-rules"><strong>接力规则：</strong>${e(it.rules)}</p></section><section class="dr-route" aria-labelledby="dr-r-h"><h2 id="dr-r-h">漂流记录</h2><p class="small muted">${e(routeLine(it.hops))}。</p><ol class="dr-hops">${hops}</ol></section><section class="dr-want" data-dr-want hidden aria-labelledby="dr-w-h"><h2 id="dr-w-h">想接着读？</h2><p class="dr-line" data-dr-line role="status"></p><button type="button" class="btn btn--sm" data-dr-toggle aria-pressed="false">我想接力</button> <button type="button" class="btn btn--sm btn--ghost" data-dr-clear>清空我的接力单</button></section><section class="dr-act"><p class="small muted">书友昵称、城市记录和留言均为虚构示例；「我想接力」只记在你自己的浏览器里，不会发给任何人。寄书前请看<a href="/guidelines/">社区守则</a>，不要在公开页面留地址和电话。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'bookdriftitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '图书漂流', base: '/bookdrift/', cls: 'dr', title: it.title, summary: it.summary, sub: driftLine({ book: it.book, bookAuthor: it.bookAuthor, mode: it.mode, hops: it.hops.length }), note: '示例漂流：书友昵称、城市记录和留言全部虚构；「我想接力」只在你自己的浏览器里。', body: body(it), attrs: `data-bookdriftitem="${e(it.slug)}"`, noteIcon: 'box' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '图书漂流',
    desc: '一本书从一位书友手里传到下一位：每一站留下城市和一句话，读完送出、接力或还回；「我想接力」只存在你的浏览器里',
    base: '/bookdrift/',
    cls: 'dr',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(driftLine(s))} · ${GENRES[s.genre]}${s.now ? ` · 现在在${e(s.now)}` : ''}`, tail: `<span class="ck-card__meta small dr-chip" data-dr-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有漂流书。',
    top: '<p class="small muted">示例漂流：书友昵称和城市记录全部虚构。</p>',
    attrs: 'data-bookdrift',
  });
}
