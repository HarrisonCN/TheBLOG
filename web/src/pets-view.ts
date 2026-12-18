/**
 * L105 / v1.105.0 养宠小记页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/pets/ 养宠小记卡片（名字、住处、性格、篇数、最近一次），
 * /pets/:slug/ 详情：为什么记这只宠物、适合谁看、按日期排列的小记（事件、照料、感受）。JS 加载后可点「收藏」，只记在本机。
 * 示例名字、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { FEEDS, CATEGORIES, TEMPERS, petsLine, diaryLine, type Item, type Summary } from '@blog/core/pets-core';

function body(it: Item): string {
  const diary = it.diary
    .map((h, i) => `<li class="pn-entry"><span class="pn-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.happening)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>量：${e(h.care)}</p><p>感受：${e(h.felt)}</p></div></li>`)
    .join('');
  return `<section class="pn-info" aria-labelledby="pn-i-h"><h2 id="pn-i-h">为什么记这只宠物</h2><p>${e(it.intro)}</p><ul class="pn-facts small"><li>名字：${e(it.pet)}</li><li>住处：${e(it.nest)}</li><li>类别：${CATEGORIES[it.category]}</li><li>性格：${TEMPERS[it.temper]}</li><li>喂养方式：${FEEDS[it.feed]}</li></ul><p class="pn-fit"><strong>适合谁看：</strong>${e(it.fit)}</p></section><section class="pn-route" aria-labelledby="pn-r-h"><h2 id="pn-r-h">小记</h2><p class="small muted">${e(diaryLine(it.diary))}。</p><ol class="pn-diary">${diary}</ol></section><section class="pn-want" data-pn-want hidden aria-labelledby="pn-w-h"><h2 id="pn-w-h">想收藏这份养宠小记？</h2><p class="pn-line" data-pn-line role="status"></p><button type="button" class="btn btn--sm" data-pn-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-pn-clear>清空我的收藏清单</button></section><section class="pn-act"><p class="small muted">名字、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写养宠小记前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'petsitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '养宠小记', base: '/pets/', cls: 'pn', title: it.title, summary: it.summary, sub: petsLine({ pet: it.pet, nest: it.nest, temper: it.temper, diary: it.diary.length }), note: '示例养宠小记：名字、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-petsitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '养宠小记',
    desc: '找养宠小记：养什么、性格和喂养方式、小记；收藏清单只存在你的浏览器里',
    base: '/pets/',
    cls: 'pn',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(petsLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small pn-chip" data-pn-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有养宠小记。',
    top: '<p class="small muted">示例养宠小记：名字、昵称和内容全部虚构。</p>',
    attrs: 'data-pets',
  });
}
