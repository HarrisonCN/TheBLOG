/**
 * L99 / v1.99.0 经验帖页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/howto/ 经验帖卡片（主题、场景、难度、步数、最近一次），
 * /howto/:slug/ 详情：为什么写、效果与最大的坑、按日期排列的做法记录（怎么做、结果、小贴士）。JS 加载后可点「有用」，只记在本机。
 * 示例主题、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { VERDICTS, CATEGORIES, EFFORTS, howtoLine, stepLine, type Item, type Summary } from '@blog/core/howto-core';

function body(it: Item): string {
  const steps = it.steps
    .map((h, i) => `<li class="ht-step"><span class="ht-step__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.doing)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>结果：${e(h.outcome)}</p><p>小贴士：${e(h.hint)}</p></div></li>`)
    .join('');
  return `<section class="ht-info" aria-labelledby="ht-i-h"><h2 id="ht-i-h">为什么写这篇经验</h2><p>${e(it.intro)}</p><ul class="ht-facts small"><li>主题：${e(it.theme)}</li><li>场景：${e(it.scene)}</li><li>类别：${CATEGORIES[it.category]}</li><li>难度：${EFFORTS[it.effort]}</li><li>效果：${VERDICTS[it.verdict]}</li></ul><p class="ht-pitfall"><strong>最大的坑：</strong>${e(it.pitfall)}</p></section><section class="ht-route" aria-labelledby="ht-r-h"><h2 id="ht-r-h">做法记录</h2><p class="small muted">${e(stepLine(it.steps))}。</p><ol class="ht-steps">${steps}</ol></section><section class="ht-want" data-ht-want hidden aria-labelledby="ht-w-h"><h2 id="ht-w-h">觉得有用？</h2><p class="ht-line" data-ht-line role="status"></p><button type="button" class="btn btn--sm" data-ht-toggle aria-pressed="false">有用</button> <button type="button" class="btn btn--sm btn--ghost" data-ht-clear>清空我的有用清单</button></section><section class="ht-act"><p class="small muted">主题、昵称和内容均为虚构示例；「有用」只记在你自己的浏览器里，不会发给任何人。写经验帖前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'howtoitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '经验帖', base: '/howto/', cls: 'ht', title: it.title, summary: it.summary, sub: howtoLine({ theme: it.theme, scene: it.scene, effort: it.effort, steps: it.steps.length }), note: '示例经验帖：主题、昵称和内容全部虚构；「有用」只在你自己的浏览器里。', body: body(it), attrs: `data-howtoitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '经验帖',
    desc: '一件事怎么做成的：步骤、结果、最大的坑，带难度和效果；「有用清单」只存在你的浏览器里',
    base: '/howto/',
    cls: 'ht',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(howtoLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一次 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small ht-chip" data-ht-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有经验帖。',
    top: '<p class="small muted">示例经验帖：主题、昵称和内容全部虚构。</p>',
    attrs: 'data-howto',
  });
}
