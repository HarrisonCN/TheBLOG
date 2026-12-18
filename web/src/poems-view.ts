/**
 * L106 / v1.106.0 诗歌角页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/poems/ 诗歌角卡片（主题、来处、情绪、节数、最近一次），
 * /poems/:slug/ 详情：为什么写这首诗、适合谁读、按日期排列的诗节（诗句、意象、感受）。JS 加载后可点「收藏」，只记在本机。
 * 示例主题、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { RHYMES, CATEGORIES, MOODS, poemsLine, stanzaLine, type Item, type Summary } from '@blog/core/poems-core';

function body(it: Item): string {
  const stanzas = it.stanzas
    .map((h, i) => `<li class="pm-entry"><span class="pm-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.couplet)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>意象：${e(h.imagery)}</p><p>感受：${e(h.felt)}</p></div></li>`)
    .join('');
  return `<section class="pm-info" aria-labelledby="pm-i-h"><h2 id="pm-i-h">为什么写这首诗</h2><p>${e(it.intro)}</p><ul class="pm-facts small"><li>主题：${e(it.theme)}</li><li>来处：${e(it.place)}</li><li>类别：${CATEGORIES[it.category]}</li><li>情绪：${MOODS[it.mood]}</li><li>韵脚：${RHYMES[it.rhyme]}</li></ul><p class="pm-fit"><strong>适合谁读：</strong>${e(it.fit)}</p></section><section class="pm-route" aria-labelledby="pm-r-h"><h2 id="pm-r-h">诗节</h2><p class="small muted">${e(stanzaLine(it.stanzas))}。</p><ol class="pm-stanzas">${stanzas}</ol></section><section class="pm-want" data-pm-want hidden aria-labelledby="pm-w-h"><h2 id="pm-w-h">想收藏这份诗歌角？</h2><p class="pm-line" data-pm-line role="status"></p><button type="button" class="btn btn--sm" data-pm-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-pm-clear>清空我的收藏清单</button></section><section class="pm-act"><p class="small muted">主题、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写诗歌角前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'poemsitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '诗歌角', base: '/poems/', cls: 'pm', title: it.title, summary: it.summary, sub: poemsLine({ theme: it.theme, place: it.place, mood: it.mood, stanzas: it.stanzas.length }), note: '示例诗歌：主题、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-poemsitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '诗歌角',
    desc: '找诗：写什么、情绪和韵脚、诗节；收藏清单只存在你的浏览器里',
    base: '/poems/',
    cls: 'pm',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(poemsLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small pm-chip" data-pm-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有诗。',
    top: '<p class="small muted">示例诗歌：主题、昵称和内容全部虚构。</p>',
    attrs: 'data-poems',
  });
}
