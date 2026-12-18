/**
 * L101 / v1.101.0 搭子帖页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/studybuddy/ 搭子帖卡片（主题、场合、节奏、次数、最近一次），
 * /studybuddy/:slug/ 详情：为什么想找搭子、方式与能带给搭子的、按日期排列的碰面记录（学了什么、收获、下次打算）。JS 加载后可点「想约」，只记在本机。
 * 示例主题、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { MODES, CATEGORIES, PACES, studybuddyLine, stepLine, type Item, type Summary } from '@blog/core/studybuddy-core';

function body(it: Item): string {
  const steps = it.steps
    .map((h, i) => `<li class="sb-step"><span class="sb-step__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.did)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>收获：${e(h.gain)}</p><p>下次打算：${e(h.plan)}</p></div></li>`)
    .join('');
  return `<section class="sb-info" aria-labelledby="sb-i-h"><h2 id="sb-i-h">为什么想找搭子</h2><p>${e(it.intro)}</p><ul class="sb-facts small"><li>主题：${e(it.subject)}</li><li>场合：${e(it.place)}</li><li>类别：${CATEGORIES[it.category]}</li><li>节奏：${PACES[it.pace]}</li><li>方式：${MODES[it.mode]}</li></ul><p class="sb-offer"><strong>我能带给搭子：</strong>${e(it.offer)}</p></section><section class="sb-route" aria-labelledby="sb-r-h"><h2 id="sb-r-h">碰面记录</h2><p class="small muted">${e(stepLine(it.steps))}。</p><ol class="sb-steps">${steps}</ol></section><section class="sb-want" data-sb-want hidden aria-labelledby="sb-w-h"><h2 id="sb-w-h">想约这位搭子？</h2><p class="sb-line" data-sb-line role="status"></p><button type="button" class="btn btn--sm" data-sb-toggle aria-pressed="false">想约</button> <button type="button" class="btn btn--sm btn--ghost" data-sb-clear>清空我的想约清单</button></section><section class="sb-act"><p class="small muted">主题、昵称和内容均为虚构示例；「想约」只记在你自己的浏览器里，不会发给任何人。写搭子帖前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'studybuddyitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '学习搭子', base: '/studybuddy/', cls: 'sb', title: it.title, summary: it.summary, sub: studybuddyLine({ subject: it.subject, place: it.place, pace: it.pace, steps: it.steps.length }), note: '示例搭子帖：主题、昵称和内容全部虚构；「想约」只在你自己的浏览器里。', body: body(it), attrs: `data-studybuddyitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '学习搭子',
    desc: '找学习搭子：学什么、节奏和方式、碰面记录；想约清单只存在你的浏览器里',
    base: '/studybuddy/',
    cls: 'sb',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(studybuddyLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small sb-chip" data-sb-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有搭子帖。',
    top: '<p class="small muted">示例搭子帖：主题、昵称和内容全部虚构。</p>',
    attrs: 'data-studybuddy',
  });
}
