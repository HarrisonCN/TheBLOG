/**
 * L104 / v1.104.0 运动记录页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/fitness/ 运动记录卡片（目标、地点、强度、组数、最近一次），
 * /fitness/:slug/ 详情：为什么练这一套、适合谁练、按日期排列的训练（动作、量、感受）。JS 加载后可点「收藏」，只记在本机。
 * 示例目标、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { SLOTS, CATEGORIES, INTENSITIES, fitnessLine, roundLine, type Item, type Summary } from '@blog/core/fitness-core';

function body(it: Item): string {
  const sets = it.sets
    .map((h, i) => `<li class="ft-round"><span class="ft-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.move)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>量：${e(h.reps)}</p><p>感受：${e(h.felt)}</p></div></li>`)
    .join('');
  return `<section class="ft-info" aria-labelledby="ft-i-h"><h2 id="ft-i-h">为什么练这一套</h2><p>${e(it.intro)}</p><ul class="ft-facts small"><li>目标：${e(it.aim)}</li><li>地点：${e(it.place)}</li><li>类别：${CATEGORIES[it.category]}</li><li>强度：${INTENSITIES[it.intensity]}</li><li>时段：${SLOTS[it.slot]}</li></ul><p class="ft-fit"><strong>适合谁练：</strong>${e(it.fit)}</p></section><section class="ft-route" aria-labelledby="ft-r-h"><h2 id="ft-r-h">训练</h2><p class="small muted">${e(roundLine(it.sets))}。</p><ol class="ft-sets">${sets}</ol></section><section class="ft-want" data-ft-want hidden aria-labelledby="ft-w-h"><h2 id="ft-w-h">想收藏这份运动记录？</h2><p class="ft-line" data-ft-line role="status"></p><button type="button" class="btn btn--sm" data-ft-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-ft-clear>清空我的收藏清单</button></section><section class="ft-act"><p class="small muted">目标、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写运动记录前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'fitnessitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '运动记录', base: '/fitness/', cls: 'ft', title: it.title, summary: it.summary, sub: fitnessLine({ aim: it.aim, place: it.place, intensity: it.intensity, sets: it.sets.length }), note: '示例运动记录：目标、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-fitnessitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '运动记录',
    desc: '找运动记录：练什么、强度和时段、训练；收藏清单只存在你的浏览器里',
    base: '/fitness/',
    cls: 'ft',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(fitnessLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small ft-chip" data-ft-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有运动记录。',
    top: '<p class="small muted">示例运动记录：目标、昵称和内容全部虚构。</p>',
    attrs: 'data-fitness',
  });
}
