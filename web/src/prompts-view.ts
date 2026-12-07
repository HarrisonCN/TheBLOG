/**
 * L77 / v1.77.0 每日一问页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/prompts/ 按月归档的往期题目；
 * /prompts/<日期>/ 当天的题目和示例回答（地址就是日期，可以直接分享）。JS 加载后：标出今日一问（北京时间）、
 * 显示已答题数和连续天数、在题目页写自己的回答草稿，这些只保存在这台设备上。示例昵称和回答全部虚构。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { ckDetail, ckList } from './ck-view';
import { byMonth, MAX_DRAFT, THEMES, type Item, type Summary } from '@blog/core/prompts-core';
import type { SiteData } from './types';
void icon;

const sub = (it: Item) => `每日一问 · ${it.date} · ${THEMES[it.theme]}`;
const attrs = (it: Item) => `data-prompt="${e(it.slug)}"`;
const meta = (s: Summary) => `${s.date} · ${THEMES[s.theme]} · ${s.answers} 条示例回答`;
function body(it: Item): string {
  const answers = [...it.answers].sort((a, b) => (a.day !== b.day ? (a.day < b.day ? 1 : -1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return `<p class="pr-hint">${e(it.hint)}</p>
<section class="pr-mine" data-pr-mine hidden aria-labelledby="pr-mine-h"><h2 id="pr-mine-h">写下你的回答</h2>
<p class="small muted">只保存在这台设备上，不会上传。</p>
<p><label for="pr-text" class="small">你的回答（最多 ${MAX_DRAFT} 字）</label><textarea id="pr-text" data-pr-text maxlength="${MAX_DRAFT}" rows="4"></textarea></p>
<p class="small"><button type="button" class="btn btn--sm" data-pr-save>保存到本机</button> <span class="muted" data-pr-count aria-hidden="true"></span> <span class="muted" data-pr-msg role="status"></span></p></section>
<section aria-labelledby="pr-ans-h"><h2 id="pr-ans-h">示例回答</h2>
<ul class="pr-answers" role="list">${answers
    .map((a) => `<li class="pr-answer" data-answer="${e(a.id)}"><p class="small">${e(a.author)} · <time datetime="${a.day}">${a.day}</time></p><p>${e(a.text)}</p></li>`)
    .join('')}</ul></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'dailyprompt' }>, it: Item): Page {
  return ckDetail(site, route, { label: '每日一问', base: '/prompts/', cls: 'pr', title: it.title, summary: it.summary, sub: sub(it), note: '示例题目：昵称和回答全部虚构；你写的回答只保存在这台设备上，不会上传。', body: body(it), attrs: attrs(it), noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  const months = byMonth(list);
  return ckList(site, route, {
    label: '每日一问',
    desc: '每天一个话题：看示例回答、翻往期归档，也可以写下自己的',
    base: '/prompts/',
    cls: 'pr',
    cards: [],
    empty: list.length ? '' : '还没有题目。',
    top: `<p class="small muted">每天（北京时间 0 点）换一个话题；示例回答全部虚构。</p><section class="pr-today" data-pr-today hidden><h2>今日一问</h2><p data-pr-todaylink></p></section><p class="pr-stats small" data-pr-stats hidden role="status"></p>`,
    bottom: months
      .map(
        (g) =>
          `<section aria-labelledby="pr-${g.month}-h"><h2 id="pr-${g.month}-h">${g.month}</h2><ul class="ck-cards" role="list">${g.items
            .map(
              (s) =>
                `<li class="ck-card" data-slug="${e(s.slug)}" data-date="${s.date}"><a class="ck-card__a" href="${url(`/prompts/${s.slug}/`)}"><span class="ck-card__title">${e(s.title)}</span><span class="ck-card__sum">${e(s.summary)}</span><span class="ck-card__meta small muted">${e(meta(s))}</span></a></li>`,
            )
            .join('')}</ul></section>`,
      )
      .join(''),
    attrs: 'data-prompts',
  });
}
