/**
 * L82 / v1.82.0 笔友信页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/penpals/ 是公开信箱，分「在路上」和「已送达」两组；
 * /penpals/:slug/ 在途的信只显示寄出地、收信地、距离和预计送达（正文不在页面里，也不在公开接口里），送达后显示全文。
 * 私信不在这里：公开信箱只收公开信。JS 加载后：按我的兴趣配对排序（只存本机）、详情页显示还要几天送达。示例笔名和地名全部虚构。
 */
import { escapeHtml as e } from './markdown';
import { url, type Page, type Route } from './render';
import { chips, ckDetail, ckList } from './ck-view';
import { arrivesOn, routeLabel, transitDays, type Item, type Summary } from '@blog/core/penpals-core';
import type { SiteData } from './types';

const sub = (it: Item) => `笔友信 · ${it.pen} 寄出于 ${it.date} · ${it.inTransit ? '还在路上' : '已送达'}`;
const attrs = (it: Item) => `data-penletter="${e(it.slug)}" data-date="${it.date}" data-km="${it.km}"`;
const meta = (s: Summary) => `${e(s.pen)} · ${e(s.from)} → ${e(s.to)} · ${s.inTransit ? `预计 ${s.arrives} 送达` : `${s.arrives} 已送达`}`;
const PRIVATE_NOTE = '<p class="small muted">私信不会出现在这里：公开信箱只收愿意公开的信，私信只有收信人能读。</p>';

function body(it: Item): string {
  const head = `<p class="pp-route">${e(routeLabel(it))}</p>${chips(it.interests)}`;
  if (it.inTransit)
    return `<section class="pp-transit" aria-labelledby="pp-h"><h2 id="pp-h">这封信还在路上</h2>
${head}
<p>慢信件按距离走：每 500 公里多走一天，最多 14 天。这封信预计 <time datetime="${arrivesOn(it.date, it.km)}">${arrivesOn(it.date, it.km)}</time>（北京时间 0 点）送达；送达之前，信的正文不会出现在页面里。</p>
<p class="pp-tools small" data-pp-tools hidden><span data-pp-left role="status"></span></p></section>${PRIVATE_NOTE}`;
  return `<section class="pp-open" aria-labelledby="pp-h"><h2 id="pp-h">信的全文</h2>
${head}
<div class="pp-body">${it.body
    .split(/\n+/)
    .filter(Boolean)
    .map((l) => `<p>${e(l)}</p>`)
    .join('')}</div>
<p class="small muted">寄出 <time datetime="${it.date}">${it.date}</time> · 路上 ${transitDays(it.km)} 天 · 送达 <time datetime="${arrivesOn(it.date, it.km)}">${arrivesOn(it.date, it.km)}</time></p></section>${PRIVATE_NOTE}`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'penletter' }>, it: Item): Page {
  return ckDetail(site, route, { label: '笔友信', base: '/penpals/', cls: 'pp', title: it.title, summary: it.summary, sub: sub(it), note: '示例信件：笔名、地名和信的内容全部虚构；在途的信送达前正文不会出现在页面或公开接口里。', body: body(it), attrs: attrs(it), noteIcon: 'send' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  const group = (id: string, title: string, l: Summary[]) =>
    l.length
      ? `<section aria-labelledby="pp-${id}-h"><h2 id="pp-${id}-h">${title}</h2><ul class="ck-cards" role="list">${l
          .map(
            (s) =>
              `<li class="ck-card" data-slug="${e(s.slug)}" data-interests="${e(s.interests.join('|'))}"><a class="ck-card__a" href="${url(`/penpals/${s.slug}/`)}"><span class="ck-card__title">${e(s.title)}</span><span class="ck-card__sum">${e(s.summary)}</span><span class="ck-card__meta small muted">${meta(s)}</span><span class="ck-card__meta small muted" data-pp-score></span></a>${chips(s.interests)}</li>`,
          )
          .join('')}</ul></section>`
      : '';
  return ckList(site, route, {
    label: '笔友信',
    desc: '慢慢写信交朋友：按兴趣找笔友，信按距离走几天才送到，公开信箱和私信分开',
    base: '/penpals/',
    cls: 'pp',
    cards: [],
    empty: list.length ? '' : '公开信箱里还没有信。',
    top: `<p class="small muted">示例笔名和地名全部虚构。这里是公开信箱；私信不会出现在这里。</p><fieldset class="pp-match" data-pp-match hidden><legend class="small">按我的兴趣配对（只存在这台设备上）</legend></fieldset>`,
    bottom: `${group('transit', '在路上', list.filter((s) => s.inTransit))}${group('arrived', '已送达', list.filter((s) => !s.inTransit))}`,
    attrs: 'data-penpals',
  });
}
