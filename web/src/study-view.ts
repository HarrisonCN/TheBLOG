/**
 * L86 / v1.86.0 线上自习室页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/study/ 自习室卡片列表（房主、科目、番茄钟安排），
 * /study/:slug/ 详情：开放时段、番茄钟安排、今日目标清单。JS 加载后：可在页面里开始番茄钟、勾选目标、看本机的今日专注时长。
 * 示例房主和自习室全部虚构；不做实时语音或视频、不收集联系方式；举报与审核沿用社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { focusMinutes, minutesLabel, planLine, roomLine, totalMinutes, type Item, type Summary } from '@blog/core/study-core';

const meta = (s: Summary): string => `${s.host} · ${roomLine(s)}`;

function body(it: Item): string {
  const goals = it.goals?.length
    ? `<section class="st-goals" aria-labelledby="st-g-h"><h2 id="st-g-h">今日目标</h2><ul class="st-goal-list">${it.goals.map((g, i) => `<li><label><input type="checkbox" data-st-goal="${i}" disabled> ${e(g)}</label></li>`).join('')}</ul><p class="small muted" data-st-goal-note hidden>勾选只记在你的浏览器里。</p></section>`
    : '';
  const timer = `<section class="st-timer" data-st-timer data-focus="${it.focus}" data-rest="${it.rest}" data-rounds="${it.rounds}" hidden aria-labelledby="st-t-h"><h2 id="st-t-h">番茄钟</h2><p class="st-phase" data-st-phase>准备开始</p><p class="st-clock" data-st-clock role="timer">${String(it.focus).padStart(2, '0')}:00</p><p><button type="button" class="btn btn--sm" data-st-start aria-pressed="false">开始</button> <button type="button" class="btn btn--sm btn--ghost" data-st-reset>重来</button></p><p class="small muted" data-st-today></p></section>`;
  return `<section class="st-info" aria-labelledby="st-i-h"><h2 id="st-i-h">关于这间自习室</h2><p>${e(it.intro)}</p><dl class="st-facts"><dt>开放时段</dt><dd>${e(it.when)}</dd><dt>番茄钟</dt><dd>${e(planLine(it))}</dd><dt>一场</dt><dd>共 ${e(minutesLabel(totalMinutes(it)))}，其中专注 ${e(minutesLabel(focusMinutes(it)))}</dd></dl></section>${goals}${timer}<section class="st-act"><p class="small muted">这里没有实时语音或视频，也不收集任何联系方式：每个人在自己的页面里计时，专注时长只存在你的浏览器里。遇到不合适的内容，按<a href="/guidelines/">社区守则</a>举报。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'studyroom' }>, it: Item): Page {
  return ckDetail(site, route, { label: '线上自习室', base: '/study/', cls: 'st', title: it.title, summary: it.summary, sub: `${it.host} · ${roomLine(it)}`, note: '示例自习室：房主和安排全部虚构；计时和专注记录只在你自己的浏览器里。', body: body(it), attrs: `data-studyroom="${e(it.slug)}"`, noteIcon: 'cap' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '线上自习室',
    desc: '番茄钟共学房间：各自计时、设今日目标，专注时长只存在你本机',
    base: '/study/',
    cls: 'st',
    cards: list.map((s) => ({
      slug: s.slug,
      title: s.title,
      summary: s.summary,
      meta: e(meta(s)),
      tail: `<span class="ck-card__meta small muted st-plan">${e(planLine(s))}</span>`,
    })),
    empty: '还没有自习室。',
    top: '<p class="small muted">示例自习室：房主和安排全部虚构。</p><p class="small st-board" data-st-board hidden></p>',
    attrs: 'data-study',
  });
}
