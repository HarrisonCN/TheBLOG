/**
 * L76 / v1.76.0 同城与校园页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/local/ 按「城市」「校园」分组的分版卡片；
 * /local/:slug/ 推荐榜（按票数）和本地帖（最新在前）。JS 加载后：设为「我的分版」（列表页置顶）、给推荐投一票（再点取消）、按标签筛选本地帖，
 * 这些只保存在这台设备上。示例地点全部虚构。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { chips, ckDetail, ckList } from './ck-view';
import { filterPosts, KINDS, POST_TAGS, rankRecs, REC_CATS, type Item, type Summary } from '@blog/core/local-core';
import type { SiteData } from './types';
void icon;

const sub = (it: Item) => `同城与校园 · ${KINDS[it.kind]} · ${it.place}`;
const attrs = (it: Item) => `data-localboard="${e(it.slug)}"`;
const meta = (s: Summary) => `${KINDS[s.kind]} · ${s.place} · ${s.posts} 条本地帖 · ${s.recs} 个推荐 · ${s.latest} 最近更新`;
function body(it: Item): string {
  const recs = rankRecs(it.recs, '', new Set());
  const posts = filterPosts([...it.posts], '');
  return `<section class="lc-home" data-lc-home hidden><p class="small"><button type="button" class="btn btn--sm" data-lc-set aria-pressed="false">设为我的分版</button> <span class="muted" data-lc-homemsg role="status"></span></p></section>
<section aria-labelledby="lc-rec-h"><h2 id="lc-rec-h">推荐榜</h2>
<p class="lc-filter small" data-lc-cats hidden>类别：<button type="button" class="btn btn--sm" data-cat="" aria-pressed="true">全部</button>${Object.entries(REC_CATS).map(([k, v]) => `<button type="button" class="btn btn--sm" data-cat="${k}" aria-pressed="false">${v}</button>`).join('')}</p>
<ol class="lc-recs" role="list" data-lc-recs>${recs
    .map((r) => `<li class="lc-rec" data-rec="${e(r.id)}" data-cat="${r.cat}" data-votes="${r.votes}"><span class="lc-rec__name">${e(r.name)}</span> <span class="ck-chip">${REC_CATS[r.cat]}</span><span class="lc-rec__note">${e(r.note)}</span><span class="lc-rec__v small"><span data-lc-n>${r.votes}</span> 票</span></li>`)
    .join('')}</ol></section>
<section aria-labelledby="lc-post-h"><h2 id="lc-post-h">本地帖</h2>
<p class="lc-filter small" data-lc-tags hidden>标签：<button type="button" class="btn btn--sm" data-tag="" aria-pressed="true">全部</button>${Object.entries(POST_TAGS).map(([k, v]) => `<button type="button" class="btn btn--sm" data-tag="${k}" aria-pressed="false">${v}</button>`).join('')}</p>
<ul class="lc-posts" role="list" data-lc-posts>${posts
    .map((p) => `<li class="lc-post" data-post="${e(p.id)}" data-tag="${p.tag}"><p class="small"><span class="ck-chip">${POST_TAGS[p.tag]}</span> ${e(p.author)} · <time datetime="${p.day}">${p.day}</time></p><p>${e(p.text)}</p></li>`)
    .join('')}</ul><p class="small muted" data-lc-empty hidden>这个标签下还没有帖子。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'localboard' }>, it: Item): Page {
  return ckDetail(site, route, { label: '同城与校园', base: '/local/', cls: 'lc', title: it.title, summary: it.summary, sub: sub(it), note: '示例分版：地名、昵称、帖子和推荐全部虚构，不对应任何真实的城市或学校；你的投票和「我的分版」只保存在这台设备上。', body: body(it), attrs: attrs(it), noteIcon: 'pin' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  const group = (k: keyof typeof KINDS) => {
    const l = list.filter((s) => s.kind === k);
    return l.length
      ? `<section aria-labelledby="lc-${k}-h"><h2 id="lc-${k}-h">${KINDS[k]}</h2><ul class="ck-cards" role="list">${l
          .map(
            (s) =>
              `<li class="ck-card" data-slug="${e(s.slug)}"><a class="ck-card__a" href="${url(`/local/${s.slug}/`)}"><span class="ck-card__title">${e(s.title)}</span><span class="ck-card__sum">${e(s.summary)}</span><span class="ck-card__meta small muted">${e(meta(s))}</span></a></li>`,
          )
          .join('')}</ul></section>`
      : '';
  };
  return ckList(site, route, {
    label: '同城与校园',
    desc: '按城市和学校分版：本地帖、推荐榜，找到你身边的人和好去处',
    base: '/local/',
    cls: 'lc',
    cards: [],
    empty: list.length ? '' : '还没有分版。',
    top: `<p class="small muted">示例分版的地名全部虚构。点进分版可以给推荐投票、设为「我的分版」。</p><section class="lc-mine" data-lc-mine hidden><h2>我的分版</h2><p data-lc-minelink></p></section>`,
    bottom: `${group('city')}${group('campus')}`,
    attrs: 'data-localboards',
  });
}
void chips;
