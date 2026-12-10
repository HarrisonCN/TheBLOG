/**
 * L83 / v1.83.0 观影追剧记录页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/watchlog/ 片单（电影 / 剧集、年份、评分、短评），
 * /watchlog/:slug/ 详情：公开短评直接显示，防剧透长评放在默认折叠的 <details> 里；剧集有集数打卡格。
 * JS 加载后：集数打卡与进度只存在本机（localStorage），列表页显示每部片子的追剧进度。示例片名和评论全部虚构。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { chips, ckDetail, ckList } from './ck-view';
import { KINDS, stars, type Item, type Summary } from '@blog/core/watchlog-core';
import type { SiteData } from './types';

const sub = (it: Item) => `${KINDS[it.kind]} · ${it.year} · ${stars(it.rating)}`;
const attrs = (it: Item) => `data-watchitem="${e(it.slug)}" data-total="${it.episodes}" data-kind="${it.kind}"`;

function body(it: Item): string {
  const review = `<section class="wl-review" aria-labelledby="wl-r-h"><h2 id="wl-r-h">短评</h2><p>${e(it.review)}</p>${chips(it.genres)}</section>`;
  const spoiler = it.spoiler?.trim()
    ? `<details class="wl-spoiler"><summary>防剧透长评（点开会剧透）</summary><div>${it.spoiler
        .split(/\n+/)
        .filter(Boolean)
        .map((l) => `<p>${e(l)}</p>`)
        .join('')}</div></details>`
    : '';
  const track =
    it.kind === 'series'
      ? `<section class="wl-track" aria-labelledby="wl-t-h"><h2 id="wl-t-h">追剧进度</h2><p class="small muted">共 ${it.episodes} 集。打卡只记在这台设备上。</p><ol class="wl-eps" data-wl-eps hidden></ol><p data-wl-progress role="status" class="small"></p></section>`
      : `<section class="wl-track" aria-labelledby="wl-t-h"><h2 id="wl-t-h">观影记录</h2><p class="small muted">看过就打个勾，只记在这台设备上。</p><p><button type="button" class="btn btn--sm" data-wl-seen aria-pressed="false" hidden>我看过了</button></p><p data-wl-progress role="status" class="small"></p></section>`;
  return `${review}${spoiler}${track}`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'watchitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '观影追剧记录', base: '/watchlog/', cls: 'wl', title: it.title, summary: it.summary, sub: sub(it), note: '示例片单：片名和评论全部虚构；防剧透长评默认折叠。', body: body(it), attrs: attrs(it), noteIcon: 'tv' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '观影追剧记录',
    desc: '片单与剧集进度：集数打卡、短评、防剧透长评默认折叠，进度只记在本机',
    base: '/watchlog/',
    cls: 'wl',
    cards: list.map((s) => ({
      slug: s.slug,
      title: s.title,
      summary: s.summary,
      meta: e(`${KINDS[s.kind]} · ${s.year} · ${stars(s.rating)}${s.kind === 'series' ? ` · 共 ${s.episodes} 集` : ''}${s.hasSpoiler ? ' · 有防剧透长评' : ''} · ${s.genres.join(' / ')}`),
      tail: `<span class="ck-card__meta small muted" data-wl-prog data-total="${s.episodes}" data-kind="${s.kind}"></span>`,
    })),
    empty: '片单里还没有内容。',
    top: '<p class="small muted">示例片名和评论全部虚构。追剧进度只存在这台设备上。</p>',
    attrs: 'data-watchlog',
  });
}
