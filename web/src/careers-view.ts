/**
 * L108 / v1.108.0 实习求职经验页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/careers/ 求职经历卡片（岗位、行业、阶段、环节数、最近一次），
 * /careers/:slug/ 详情：为什么写这份经历、适合谁看、按日期排列的环节（做了什么、学到的东西、感受）。JS 加载后可点「收藏」，只记在本机。
 * 示例岗位、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { RESULTS, CATEGORIES, STAGES, careersLine, stepLine, type Item, type Summary } from '@blog/core/careers-core';

function body(it: Item): string {
  const steps = it.steps
    .map((h, i) => `<li class="cr-entry"><span class="cr-day__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.doing)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>收获：${e(h.lesson)}</p><p>感受：${e(h.felt)}</p></div></li>`)
    .join('');
  return `<section class="cr-info" aria-labelledby="cr-i-h"><h2 id="cr-i-h">为什么写这份经历</h2><p>${e(it.intro)}</p><ul class="cr-facts small"><li>岗位：${e(it.role)}</li><li>行业：${e(it.field)}</li><li>类别：${CATEGORIES[it.category]}</li><li>阶段：${STAGES[it.stage]}</li><li>结果：${RESULTS[it.result]}</li></ul><p class="cr-fit"><strong>适合谁看：</strong>${e(it.fit)}</p></section><section class="cr-route" aria-labelledby="cr-r-h"><h2 id="cr-r-h">环节</h2><p class="small muted">${e(stepLine(it.steps))}。</p><ol class="cr-steps">${steps}</ol></section><section class="cr-want" data-cr-want hidden aria-labelledby="cr-w-h"><h2 id="cr-w-h">想收藏这份实习求职经验？</h2><p class="cr-line" data-cr-line role="status"></p><button type="button" class="btn btn--sm" data-cr-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-cr-clear>清空我的收藏清单</button></section><section class="cr-act"><p class="small muted">岗位、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写实习求职经验前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'careersitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '实习求职经验', base: '/careers/', cls: 'cr', title: it.title, summary: it.summary, sub: careersLine({ role: it.role, field: it.field, stage: it.stage, steps: it.steps.length }), note: '示例求职经历：岗位、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-careersitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '实习求职经验',
    desc: '找求职经验：什么岗位、阶段和结果、环节；收藏清单只存在你的浏览器里',
    base: '/careers/',
    cls: 'cr',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(careersLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small cr-chip" data-cr-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有求职经历。',
    top: '<p class="small muted">示例求职经历：岗位、昵称和内容全部虚构。</p>',
    attrs: 'data-careers',
  });
}
