/**
 * L89 / v1.89.0 新人引导页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/welcome/ 引导卡片列表（带路人、适合谁、步骤数与用时），
 * /welcome/:slug/ 详情：简介、结伴人的一句话、按顺序的上手步骤（每步带去哪一页的链接）。JS 加载后：每步可勾选，显示完成进度与剩余时间。
 * 示例昵称和内容全部虚构；进度只记在本机，不统计；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { guideLine, placeName, totalMinutes, type Item, type Summary } from '@blog/core/welcome-core';

function body(it: Item): string {
  const steps = it.steps
    .map((st, i) => `<li class="wl-step" data-wl-step="${i}" data-min="${st.minutes}"><label class="wl-check" hidden><input type="checkbox" data-wl-box="${i}" aria-label="完成：${e(st.title)}"> </label><div><h3>${e(st.title)} <span class="small muted">约 ${st.minutes} 分钟</span></h3><p>${e(st.text)}</p><p class="small"><a href="${e(st.path)}">去「${e(placeName(st.path))}」</a></p></div></li>`)
    .join('');
  return `<section class="wl-info" aria-labelledby="wl-i-h"><h2 id="wl-i-h">这份引导</h2><p>${e(it.intro)}</p><p class="small muted">共 ${it.steps.length} 步，大约 ${totalMinutes(it.steps)} 分钟。</p></section><section class="wl-buddy" aria-labelledby="wl-b-h"><h2 id="wl-b-h">结伴人 ${e(it.buddy)}</h2><p class="wl-quote">“${e(it.buddyLine)}”</p></section><section class="wl-steps" aria-labelledby="wl-s-h"><h2 id="wl-s-h">一步一步来</h2><div class="wl-prog" data-wl-prog hidden><p class="wl-line" data-wl-line role="status"></p><progress class="wl-bar" data-wl-bar max="100" value="0" aria-label="完成进度"></progress> <button type="button" class="btn btn--sm btn--ghost" data-wl-clear>重新开始</button></div><ol class="wl-list" data-wl-list>${steps}</ol></section><section class="wl-act"><p class="small muted">带路人和结伴人均为虚构示例。遇到问题，先看<a href="/guidelines/">社区守则</a>。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'welcomeitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '新人引导', base: '/welcome/', cls: 'wl', title: it.title, summary: it.summary, sub: guideLine({ author: it.author, audience: it.audience, steps: it.steps.length, minutes: totalMinutes(it.steps) }), note: '示例引导：带路人、结伴人和内容全部虚构；完成进度只在你自己的浏览器里。', body: body(it), attrs: `data-welcomeitem="${e(it.slug)}" data-total="${it.steps.length}"`, noteIcon: 'check' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '新人引导',
    desc: '新成员的上手清单：几步走完，每步带你去该去的页面，勾选的进度只存在你的浏览器里',
    base: '/welcome/',
    cls: 'wl',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: e(guideLine(s)), tail: `<span class="ck-card__meta small muted wl-chip" data-wl-chip="${e(s.slug)}" data-total="${s.steps}" hidden></span>` })),
    empty: '还没有引导。',
    top: '<p class="small muted">示例引导：带路人、结伴人和内容全部虚构。</p>',
    attrs: 'data-welcome',
  });
}
