/**
 * L88 / v1.88.0 正反方辩论页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/debates/ 辩题卡片列表（出题人、主题、正反发言数），
 * /debates/:slug/ 详情：辩题与背景、正方 / 反方两栏发言（默认按时间，新的在前）。JS 加载后：读前投票、读后再投、前后对比、发言可按时间或赞同排序。
 * 示例昵称和发言全部虚构；投票只记在本机，不统计；举报与审核沿用社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { bySide, debateLine, sortPosts, SIDES, STANCES, type Item, type Side, type Summary } from '@blog/core/debate-core';

function col(it: Item, s: Side): string {
  const ps = sortPosts(bySide(it.posts, s), 'time');
  return `<section class="db-col db-col--${s}" aria-labelledby="db-${s}-h"><h3 id="db-${s}-h">${SIDES[s]} <span class="small muted">${ps.length} 条</span></h3><ul class="db-posts" data-db-posts="${s}">${ps.map((p) => `<li class="db-post" data-date="${e(p.date)}" data-agree="${p.agree}"><p>${e(p.text)}</p><p class="small muted">${e(p.name)} · ${e(p.date)} · 赞同 ${p.agree}</p></li>`).join('')}</ul></section>`;
}
const stanceBtns = (k: string): string => (Object.keys(STANCES) as (keyof typeof STANCES)[]).map((s) => `<button type="button" class="btn btn--sm btn--ghost db-pick" data-db-pick="${k}" data-stance="${s}" aria-pressed="false">${STANCES[s]}</button>`).join(' ');

function body(it: Item): string {
  return `<section class="db-info" aria-labelledby="db-i-h"><h2 id="db-i-h">辩题</h2><p class="db-motion">${e(it.motion)}</p><p>${e(it.intro)}</p></section><section class="db-vote" data-db-vote hidden aria-labelledby="db-v-h"><h2 id="db-v-h">先说说你的立场</h2><p class="small muted">读发言之前先选一个，读完再选一次，看看有没有变化。只记在你的浏览器里，不统计。</p><div class="db-picks" role="group" aria-label="读之前的立场">${stanceBtns('before')}</div></section><section class="db-body" aria-labelledby="db-b-h"><h2 id="db-b-h">发言</h2><p class="db-sort small" data-db-sort hidden>排序：<button type="button" class="btn btn--sm btn--ghost" data-db-order="time" aria-pressed="true">按时间</button> <button type="button" class="btn btn--sm btn--ghost" data-db-order="agree" aria-pressed="false">按赞同</button></p><div class="db-cols">${col(it, 'pro')}${col(it, 'con')}</div></section><section class="db-after" data-db-after hidden aria-labelledby="db-a-h"><h2 id="db-a-h">读完之后</h2><div class="db-picks" role="group" aria-label="读之后的立场">${stanceBtns('after')}</div><p class="db-shift" data-db-shift role="status"></p><p class="small"><button type="button" class="btn btn--sm btn--ghost" data-db-clear>清除我的投票</button></p></section><section class="db-act"><p class="small muted">发言和昵称均为虚构示例。遇到不合适的内容，按<a href="/guidelines/">社区守则</a>举报。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'debateitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '正反方辩论', base: '/debates/', cls: 'db', title: it.title, summary: it.summary, sub: debateLine({ ...summaryCounts(it) }), note: '示例辩题：出题人、昵称和发言全部虚构；投票只在你自己的浏览器里。', body: body(it), attrs: `data-debateitem="${e(it.slug)}"`, noteIcon: 'fork' });
}
const summaryCounts = (it: Item) => ({ author: it.author, topic: it.topic, pro: it.posts.filter((p) => p.side === 'pro').length, con: it.posts.filter((p) => p.side === 'con').length });

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '正反方辩论',
    desc: '一个辩题，正反两栏发言：读之前投一次、读之后再投一次，看看立场变没变',
    base: '/debates/',
    cls: 'db',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.motion, meta: e(debateLine(s)), tail: `<span class="ck-card__meta small muted db-chip" data-db-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有辩题。',
    top: '<p class="small muted">示例辩题：出题人、昵称和发言全部虚构。</p>',
    attrs: 'data-debates',
  });
}
