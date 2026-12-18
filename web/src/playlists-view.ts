/**
 * L102 / v1.102.0 歌单页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/playlists/ 歌单卡片（主题、场景、热度、首数、最近一首），
 * /playlists/:slug/ 详情：为什么做这张歌单、适合在哪听、按日期排列的曲目（曲名、感觉、接着听）。JS 加载后可点「收藏」，只记在本机。
 * 示例主题、昵称和内容全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { MOMENTS, CATEGORIES, ENERGIES, playlistsLine, trackLine, type Item, type Summary } from '@blog/core/playlists-core';

function body(it: Item): string {
  const tracks = it.tracks
    .map((h, i) => `<li class="pl-track"><span class="pl-track__n" aria-hidden="true">${i + 1}</span><div><h3>${e(h.song)} <span class="small muted">· <time datetime="${e(h.date)}">${e(h.date)}</time></span></h3><p>感觉：${e(h.vibe)}</p><p>接着听：${e(h.next)}</p></div></li>`)
    .join('');
  return `<section class="pl-info" aria-labelledby="pl-i-h"><h2 id="pl-i-h">为什么做这张歌单</h2><p>${e(it.intro)}</p><ul class="pl-facts small"><li>主题：${e(it.theme)}</li><li>场景：${e(it.scene)}</li><li>类别：${CATEGORIES[it.category]}</li><li>热度：${ENERGIES[it.energy]}</li><li>时刻：${MOMENTS[it.moment]}</li></ul><p class="pl-pitch"><strong>适合谁听：</strong>${e(it.pitch)}</p></section><section class="pl-route" aria-labelledby="pl-r-h"><h2 id="pl-r-h">曲目</h2><p class="small muted">${e(trackLine(it.tracks))}。</p><ol class="pl-tracks">${tracks}</ol></section><section class="pl-want" data-pl-want hidden aria-labelledby="pl-w-h"><h2 id="pl-w-h">想收藏这张歌单？</h2><p class="pl-line" data-pl-line role="status"></p><button type="button" class="btn btn--sm" data-pl-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-pl-clear>清空我的收藏清单</button></section><section class="pl-act"><p class="small muted">主题、昵称和内容均为虚构示例；「收藏」只记在你自己的浏览器里，不会发给任何人。写歌单前请看<a href="/guidelines/">社区守则</a>，不要在公开页面写私人电话、住址，也不要点名评价具体的人。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'playlistsitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '歌单分享', base: '/playlists/', cls: 'pl', title: it.title, summary: it.summary, sub: playlistsLine({ theme: it.theme, scene: it.scene, energy: it.energy, tracks: it.tracks.length }), note: '示例歌单：主题、昵称和内容全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-playlistsitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '歌单分享',
    desc: '找歌单分享：学什么、热度和时刻、曲目；收藏清单只存在你的浏览器里',
    base: '/playlists/',
    cls: 'pl',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(playlistsLine(s))} · ${CATEGORIES[s.category]}${s.last ? ` · 最近一首 ${e(s.last)}` : ''}`, tail: `<span class="ck-card__meta small pl-chip" data-pl-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有歌单。',
    top: '<p class="small muted">示例歌单：主题、昵称和内容全部虚构。</p>',
    attrs: 'data-playlists',
  });
}
