/**
 * L100 / v1.100.0 里程碑页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/milestones/ 里程碑卡片（主题、场景、分量、段数、最近一次），
 * /milestones/:slug/ 详情：为什么重要、心情与想感谢的人、按日期排列的经过（做了什么、感受、下一步）。JS 加载后可点「鼓掌」，只记在本机。
 * 示例主题、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { MOODS, CATEGORIES, SCALES, milestonesLine, stepLine, type Item, type Summary } from '@blog/core/milestones-core';

function body(it: Item): string {
  const steps = it.steps
    .map((h, i) => `<li class="mw-step"><span class="mw-step__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.did)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>感受：${e(h.felt)}</p><p>下一步：${e(h.plan)}</p></div></li>`)
    .join('');
  return `<section class="mw-info" aria-labelledby="mw-i-h"><h2 id="mw-i-h">为什么这件事重要</h2><p>${e(it.intro)}</p><ul class="mw-facts small"><li>主题：${e(it.theme)}</li><li>场景：${e(it.scene)}</li><li>类别：${CATEGORIES[it.category]}</li><li>分量：${SCALES[it.scale]}</li><li>心情：${MOODS[it.mood]}</li></ul><p class="mw-thanks"><strong>想感谢：</strong>${e(it.thanks)}</p></section><section class="mw-route" aria-labelledby="mw-r-h"><h2 id="mw-r-h">经过记录</h2><p class="small muted">${e(stepLine(it.steps))}。</p><ol class="mw-steps">${steps}</ol></section><section class="mw-want" data-mw-want hidden aria-labelledby="mw-w-h"><h2 id="mw-w-h">想为它鼓掌？</h2><p class="mw-line" data-mw-line role="status"></p><button type="button" class="btn btn--sm" data-mw-toggle aria-pressed="false">鼓掌</button> <button type="button" class="btn btn--sm btn--ghost" data-mw-clear>清空我的鼓掌清单</button></section><section class="mw-act"><p class="small muted">主题、昵称和内容均为虚构示例；「鼓掌」只记在你自己的浏览器里，不会发给任何人。写里程碑前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'milestoneitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '里程碑墙', base: '/milestones/', cls: 'mw', title: it.title, summary: it.summary, sub: milestonesLine({ theme: it.theme, scene: it.scene, scale: it.scale, steps: it.steps.length }), note: '示例里程碑：主题、昵称和内容全部虚构；「鼓掌」只在你自己的浏览器里。', body: body(it), attrs: `data-milestoneitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '里程碑墙',
    desc: '个人里程碑：怎么走到这一步、想感谢谁；鼓掌清单只存在你的浏览器里',
    base: '/milestones/',
    cls: 'mw',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(milestonesLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small mw-chip" data-mw-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有里程碑。',
    top: '<p class="small muted">示例里程碑：主题、昵称和内容全部虚构。</p>',
    attrs: 'data-milestones',
  });
}
