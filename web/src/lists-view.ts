/**
 * L78 / v1.78.0 推荐清单页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/lists/ 按类别（书 / 影视 / 音乐 / 工具 / 好物）分组的清单卡片；
 * /lists/:slug/ 一份清单的条目（按整理人排的顺序）和推荐理由。JS 加载后：收藏清单（列表页置顶）、自己上移 / 下移条目调整顺序（可还原），
 * 这些只保存在这台设备上。整理人、条目名称和好物全部虚构。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { ckDetail, ckList } from './ck-view';
import { CATS, type Item, type Summary } from '@blog/core/lists-core';
import type { SiteData } from './types';
void icon;

const sub = (it: Item) => `推荐清单 · ${CATS[it.cat]} · 整理人 ${it.curator}`;
const attrs = (it: Item) => `data-reclist="${e(it.slug)}"`;
const meta = (s: Summary) => `${CATS[s.cat]} · ${s.curator} 整理 · ${s.count} 项 · 第一项：${s.first}`;
function body(it: Item): string {
  return `<p class="ls-tools small" data-ls-tools hidden><button type="button" class="btn btn--sm" data-ls-fav aria-pressed="false">收藏这份清单</button> <button type="button" class="btn btn--sm" data-ls-reset hidden>还原原顺序</button> <span class="muted" data-ls-msg role="status"></span></p>
<section aria-labelledby="ls-h"><h2 id="ls-h">清单（${it.entries.length} 项）</h2>
<ol class="ls-entries" data-ls-entries>${it.entries
    .map((en) => `<li class="ls-entry" data-entry="${e(en.id)}"><span class="ls-entry__name">${e(en.name)}</span><p class="ls-entry__note">${e(en.note)}</p></li>`)
    .join('')}</ol></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'reclist' }>, it: Item): Page {
  return ckDetail(site, route, { label: '推荐清单', base: '/lists/', cls: 'ls', title: it.title, summary: it.summary, sub: sub(it), note: '示例清单：整理人、条目名称和好物全部虚构；你的收藏和自己调整的顺序只保存在这台设备上。', body: body(it), attrs: attrs(it), noteIcon: 'bookmark' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  const group = (k: keyof typeof CATS) => {
    const l = list.filter((s) => s.cat === k);
    return l.length
      ? `<section aria-labelledby="ls-${k}-h"><h2 id="ls-${k}-h">${CATS[k]}</h2><ul class="ck-cards" role="list">${l
          .map(
            (s) =>
              `<li class="ck-card" data-slug="${e(s.slug)}"><a class="ck-card__a" href="${url(`/lists/${s.slug}/`)}"><span class="ck-card__title">${e(s.title)}</span><span class="ck-card__sum">${e(s.summary)}</span><span class="ck-card__meta small muted">${e(meta(s))}</span></a></li>`,
          )
          .join('')}</ul></section>`
      : '';
  };
  return ckList(site, route, {
    label: '推荐清单',
    desc: '成员整理的书影音、工具和好物清单：收藏喜欢的，按自己的喜好调整顺序',
    base: '/lists/',
    cls: 'ls',
    cards: [],
    empty: list.length ? '' : '还没有清单。',
    top: `<p class="small muted">示例清单的整理人和条目全部虚构。点进清单可以收藏、调整条目顺序。</p><section class="ls-fav" data-ls-favbox hidden><h2>我收藏的清单</h2><ul data-ls-favlist role="list"></ul></section>`,
    bottom: (Object.keys(CATS) as (keyof typeof CATS)[]).map(group).join(''),
    attrs: 'data-reclists',
  });
}
