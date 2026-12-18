/**
 * L107 / v1.107.0 志愿与公益页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/volunteer/ 志愿活动卡片（事由、地点、节奏、班次数、最近一次），
 * /volunteer/:slug/ 详情：为什么做这件事、适合谁参加、按日期排列的班次（做了什么、用到的技能、感受）。JS 加载后可点「收藏」，只记在本机。
 * 示例事由、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { BRINGS, CATEGORIES, PACES, volunteerLine, shiftLine, type Item, type Summary } from '@blog/core/volunteer-core';

function body(it: Item): string {
  const shifts = it.shifts
    .map((h, i) => `<li class="vl-entry"><span class="vl-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.task)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>技能：${e(h.skill)}</p><p>感受：${e(h.felt)}</p></div></li>`)
    .join('');
  return `<section class="vl-info" aria-labelledby="vl-i-h"><h2 id="vl-i-h">为什么做这件事</h2><p>${e(it.intro)}</p><ul class="vl-facts small"><li>事由：${e(it.cause)}</li><li>地点：${e(it.place)}</li><li>类别：${CATEGORIES[it.category]}</li><li>节奏：${PACES[it.pace]}</li><li>物资：${BRINGS[it.bring]}</li></ul><p class="vl-fit"><strong>适合谁参加：</strong>${e(it.fit)}</p></section><section class="vl-route" aria-labelledby="vl-r-h"><h2 id="vl-r-h">班次</h2><p class="small muted">${e(shiftLine(it.shifts))}。</p><ol class="vl-shifts">${shifts}</ol></section><section class="vl-want" data-vl-want hidden aria-labelledby="vl-w-h"><h2 id="vl-w-h">想收藏这份志愿与公益？</h2><p class="vl-line" data-vl-line role="status"></p><button type="button" class="btn btn--sm" data-vl-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-vl-clear>清空我的收藏清单</button></section><section class="vl-act"><p class="small muted">事由、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写志愿与公益前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'volunteeritem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '志愿与公益', base: '/volunteer/', cls: 'vl', title: it.title, summary: it.summary, sub: volunteerLine({ cause: it.cause, place: it.place, pace: it.pace, shifts: it.shifts.length }), note: '示例志愿活动：事由、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-volunteeritem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '志愿与公益',
    desc: '找志愿活动：做什么、节奏和物资、班次；收藏清单只存在你的浏览器里',
    base: '/volunteer/',
    cls: 'vl',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(volunteerLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small vl-chip" data-vl-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有志愿活动。',
    top: '<p class="small muted">示例志愿活动：事由、昵称和内容全部虚构。</p>',
    attrs: 'data-volunteer',
  });
}
