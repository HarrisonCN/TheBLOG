/**
 * L80 / v1.80.0 社区导航页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/explore/ 导览路线卡片，
 * 加上「1.67 起新增的栏目」一览（取自 content-sections，每个版本一个栏目，版本连续）；/explore/:slug/ 一条路线的站点（依次逛）。
 * JS 加载后：选自己的兴趣方向（路线按兴趣排序、可只看我的兴趣），只保存在这台设备上。示例路线全部虚构，但每一站都是站内真实存在的栏目入口。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { ckDetail, ckList } from './ck-view';
import { INTERESTS, labelOf, newSections, NO_SECTION_RELEASES, type Item, type Summary } from '@blog/core/explore-core';
import type { SiteData } from './types';
void icon;

const sub = (it: Item) => `社区导航 · ${INTERESTS[it.interest]} · 约 ${it.minutes} 分钟 · ${it.stops.length} 站`;
const attrs = (it: Item) => `data-exploreroute="${e(it.slug)}"`;
const meta = (s: Summary) => `${INTERESTS[s.interest]} · 约 ${s.minutes} 分钟 · ${s.stops} 站 · 从「${s.first}」开始`;
function body(it: Item): string {
  return `<section aria-labelledby="ex-h"><h2 id="ex-h">依次逛这 ${it.stops.length} 站</h2>
<ol class="ex-stops" role="list">${it.stops
    .map((s) => `<li class="ex-stop" data-stop="${e(s.id)}"><a class="ex-stop__a" href="${url(s.path)}">${e(labelOf(s.path))}</a><p class="ex-stop__why">${e(s.why)}</p></li>`)
    .join('')}</ol></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'exploreroute' }>, it: Item): Page {
  return ckDetail(site, route, { label: '社区导航', base: '/explore/', cls: 'ex', title: it.title, summary: it.summary, sub: sub(it), note: '示例路线：路线和推荐理由是虚构的，但每一站都是站内真实存在的栏目入口。', body: body(it), attrs: attrs(it), noteIcon: 'route' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  const cards = list.length
    ? `<ul class="ck-cards" role="list" data-ex-cards>${list
        .map(
          (s) =>
            `<li class="ck-card" data-slug="${e(s.slug)}" data-interest="${s.interest}"><a class="ck-card__a" href="${url(`/explore/${s.slug}/`)}"><span class="ck-card__title">${e(s.title)}</span><span class="ck-card__sum">${e(s.summary)}</span><span class="ck-card__meta small muted">${e(meta(s))}</span></a></li>`,
        )
        .join('')}</ul>`
    : '';
  const fresh = newSections();
  const skips = Object.entries(NO_SECTION_RELEASES);
  const skipNote = skips.length ? `（${skips.map(([v, why]) => `${v} ${e(why)}`).join('；')}，没有新增栏目）` : '';
  const news = `<section aria-labelledby="ex-new-h"><h2 id="ex-new-h">1.67 起新增的栏目（${fresh.length} 个）</h2>
<p class="small muted">从 ${fresh[0]?.since ?? ''} 到 ${fresh[fresh.length - 1]?.since ?? ''}，每个版本新增一个栏目，没有缺口${skipNote}。</p>
<ol class="ex-news" role="list">${fresh.map((s) => `<li data-since="${s.since}"><a href="${url(s.path)}">${e(s.label)}</a> <span class="ck-chip">${s.since}</span></li>`).join('')}</ol></section>`;
  return ckList(site, route, {
    label: '社区导航',
    desc: '按兴趣逛社区：导览路线，加上 1.67 起新增的所有栏目',
    base: '/explore/',
    cls: 'ex',
    cards: [],
    empty: list.length ? '' : '还没有路线。',
    top: `<p class="small muted">示例路线虚构，但每一站都是真实的栏目入口。选好兴趣方向，路线会按你的兴趣排序。</p><p class="ex-chips small" data-ex-chips hidden>我的兴趣：${Object.entries(INTERESTS).map(([k, v]) => `<button type="button" class="btn btn--sm" data-interest="${k}" aria-pressed="false">${v}</button>`).join('')} <button type="button" class="btn btn--sm" data-ex-only aria-pressed="false">只看我的兴趣</button></p>`,
    bottom: `${cards}${news}`,
    attrs: 'data-explore',
  });
}
