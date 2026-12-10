/**
 * L87 / v1.87.0 趣味测验页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/quiz/ 测验卡片列表（出题人、主题、题数），
 * /quiz/:slug/ 详情：每道题的选项，每题下面「看答案与解析」折叠（没有 JS 也能看）。JS 加载后：选项可点、交卷判分、标出对错、成绩只记在本机。
 * 示例出题人和题目全部虚构；不做排行、不收集任何个人信息；举报与审核沿用社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { letter, quizLine, type Item, type Summary } from '@blog/core/quiz-core';

function body(it: Item): string {
  const qs = it.questions
    .map(
      (q, i) =>
        `<fieldset class="qz-q" data-qz-q="${i}" data-ans="${q.answer}"><legend><span class="qz-n">第 ${i + 1} 题</span> ${e(q.q)}</legend><ul class="qz-opts">${q.options.map((o, j) => `<li><label><input type="radio" name="qz-${i}" value="${j}" disabled> <span class="qz-l">${letter(j)}.</span> ${e(o)}</label></li>`).join('')}</ul><details class="qz-why" data-qz-why><summary>看答案与解析</summary><p>答案：${letter(q.answer)}。${e(q.why)}</p></details><p class="qz-mark small" data-qz-mark hidden></p></fieldset>`,
    )
    .join('');
  return `<section class="qz-info" aria-labelledby="qz-i-h"><h2 id="qz-i-h">关于这套测验</h2><p>${e(it.intro)}</p><p class="small muted">共 ${it.questions.length} 题，单选。</p></section><section class="qz-body" aria-labelledby="qz-b-h"><h2 id="qz-b-h">题目</h2><form class="qz-form" data-qz-form onsubmit="return false">${qs}<p class="qz-actions" data-qz-actions hidden><button type="submit" class="btn btn--sm" data-qz-submit>交卷</button> <button type="button" class="btn btn--sm btn--ghost" data-qz-retry hidden>再做一次</button></p></form><div class="qz-result" data-qz-result hidden role="status"><p class="qz-score" data-qz-score></p><p class="small muted" data-qz-best></p><p class="small"><output data-qz-share></output> <button type="button" class="btn btn--sm btn--ghost" data-qz-copy hidden>复制成绩</button></p></div></section><section class="qz-act"><p class="small muted">成绩只存在你的浏览器里，不上传、不排行。遇到不合适的内容，按<a href="/guidelines/">社区守则</a>举报。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'quizset' }>, it: Item): Page {
  return ckDetail(site, route, { label: '趣味测验', base: '/quiz/', cls: 'qz', title: it.title, summary: it.summary, sub: quizLine({ author: it.author, topic: it.topic, count: it.questions.length }), note: '示例测验：出题人和题目全部虚构；成绩只在你自己的浏览器里。', body: body(it), attrs: `data-quizset="${e(it.slug)}"`, noteIcon: 'zoom' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '趣味测验',
    desc: '社区出题的选择题：交卷即时判分、看解析，成绩只存在你本机',
    base: '/quiz/',
    cls: 'qz',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: e(quizLine(s)), tail: `<span class="ck-card__meta small muted qz-best" data-qz-best="${e(s.slug)}" hidden></span>` })),
    empty: '还没有测验。',
    top: '<p class="small muted">示例测验：出题人和题目全部虚构。</p>',
    attrs: 'data-quiz',
  });
}
