/**
 * L79 / v1.79.0 时间胶囊页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/capsule/ 分「还没到期」和「已开启」两组；
 * /capsule/:slug/ 没到开启时间只显示封面和开启时间（正文不在页面里，也不在公开接口里），到期后显示信的全文。
 * JS 加载后：倒计时（按信里写的时区算）、下载 .ics 日历提醒。示例写信人和信的内容全部虚构。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { ckDetail, ckList } from './ck-view';
import { opensLabel, ZONES, type Item, type Summary } from '@blog/core/capsule-core';
import type { SiteData } from './types';
void icon;

const sub = (it: Item) => `时间胶囊 · ${it.author} 写于 ${it.date} · ${it.sealed ? '还没到开启时间' : '已开启'}`;
const attrs = (it: Item) => `data-capsule="${e(it.slug)}" data-opens="${it.opens}" data-zone="${it.zone}"`;
const meta = (s: Summary) => `${s.author} 写于 ${s.date} · ${opensLabel(s.opens, s.zone)}开启`;
function body(it: Item): string {
  const tools = `<p class="cp-tools small" data-cp-tools hidden><span data-cp-left role="status"></span> <button type="button" class="btn btn--sm" data-cp-ics>下载日历提醒（.ics）</button></p>`;
  if (it.sealed)
    return `<section class="cp-sealed" aria-labelledby="cp-h"><h2 id="cp-h">还没到开启时间</h2>
<p class="cp-cover">${e(it.cover)}</p>
<p>这封信会在 <time datetime="${it.opens}">${e(opensLabel(it.opens, it.zone))}</time>（${e(ZONES[it.zone].label)}）开启；到那天之前，信的正文不会出现在页面里。</p>
${tools}</section>`;
  return `<section class="cp-open" aria-labelledby="cp-h"><h2 id="cp-h">信的全文</h2>
<p class="cp-cover">${e(it.cover)}</p>
<div class="cp-letter">${it.letter
    .split(/\n+/)
    .filter(Boolean)
    .map((l) => `<p>${e(l)}</p>`)
    .join('')}</div>
<p class="small muted">开启时间：<time datetime="${it.opens}">${e(opensLabel(it.opens, it.zone))}</time></p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'capsuleletter' }>, it: Item): Page {
  return ckDetail(site, route, { label: '时间胶囊', base: '/capsule/', cls: 'cp', title: it.title, summary: it.summary, sub: sub(it), note: '示例胶囊：写信人和信的内容全部虚构；到期前正文不会出现在页面或公开接口里，倒计时和日历提醒只在你的设备上生成。', body: body(it), attrs: attrs(it), noteIcon: 'clock' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  const group = (id: string, title: string, l: Summary[]) =>
    l.length
      ? `<section aria-labelledby="cp-${id}-h"><h2 id="cp-${id}-h">${title}</h2><ul class="ck-cards" role="list">${l
          .map(
            (s) =>
              `<li class="ck-card" data-slug="${e(s.slug)}" data-opens="${s.opens}" data-zone="${s.zone}"><a class="ck-card__a" href="${url(`/capsule/${s.slug}/`)}"><span class="ck-card__title">${e(s.title)}</span><span class="ck-card__sum">${e(s.sealed ? s.cover : s.summary)}</span><span class="ck-card__meta small muted" data-cp-meta>${e(meta(s))}</span></a></li>`,
          )
          .join('')}</ul></section>`
      : '';
  const by = [...list].sort((a, b) => (a.opens < b.opens ? -1 : a.opens > b.opens ? 1 : 0));
  return ckList(site, route, {
    label: '时间胶囊',
    desc: '写给未来的信：到期前只看得到封面，到期后才能读，还可以下载日历提醒',
    base: '/capsule/',
    cls: 'cp',
    cards: [],
    empty: list.length ? '' : '还没有胶囊。',
    top: '<p class="small muted">示例胶囊的写信人和信全部虚构。没到开启时间的信，正文不会出现在页面里。</p>',
    bottom: `${group('sealed', '还没到期', by.filter((s) => s.sealed))}${group('open', '已开启', by.filter((s) => !s.sealed).reverse())}`,
    attrs: 'data-capsules',
  });
}
