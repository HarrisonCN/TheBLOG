/**
 * L115 / v1.115.0 今日所学页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/til/ 所学卡片（来源、领域、分量、要点数、字数、标签），
 * /til/:slug/ 详情：为什么值得记、用之前注意、每段代码（名字、语言、代码块、一句话解释）。JS 加载后每段多一个「复制」按钮，
 * 还可以点「收藏」，只记在本机。示例代码、昵称和说明全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { CATEGORIES, LANGS, LEVELS, codeLines, pieceLine, tilLine, type Item, type Summary } from '@blog/core/til-core';

function body(it: Item): string {
  const pieces = it.pieces
    .map(
      (p, i) =>
        `<li class="cx-piece"><div class="cx-piece__head"><h3 id="cx-p-${i}">${e(p.name)}</h3><span class="cx-lang small">${p.code.length} 字</span><button type="button" class="btn btn--sm btn--ghost cx-copy" data-cx-copy="${i}" hidden>摘抄</button></div><pre class="cx-code" tabindex="0" aria-labelledby="cx-p-${i}"><code class="language-${it.lang}">${e(p.code)}</code></pre><p class="small">${e(p.explain)}</p></li>`,
    )
    .join('');
  const tags = it.tags.length ? `<li>标签：${it.tags.map((t) => e(t)).join('、')}</li>` : '';
  return `<section class="cx-info" aria-labelledby="cx-i-h"><h2 id="cx-i-h">为什么值得记</h2><p>${e(it.intro)}</p><ul class="cx-facts small"><li>从哪学到：${LANGS[it.lang]}</li><li>领域：${CATEGORIES[it.category]}</li><li>分量：${LEVELS[it.level]}</li>${tags}</ul><p class="cx-caveat"><strong>还没弄清的：</strong>${e(it.caveat)}</p></section><section class="cx-route" aria-labelledby="cx-r-h"><h2 id="cx-r-h">要点</h2><p class="small muted">${e(pieceLine(it.pieces))}。</p><p class="cx-status small" data-cx-status role="status"></p><ol class="cx-pieces">${pieces}</ol></section><section class="cx-want" data-cx-want hidden aria-labelledby="cx-w-h"><h2 id="cx-w-h">想摘抄这一条？</h2><p class="cx-line" data-cx-line role="status"></p><button type="button" class="btn btn--sm" data-cx-toggle aria-pressed="false">摘抄</button> <button type="button" class="btn btn--sm btn--ghost" data-cx-clear>清空我的摘抄本</button></section><section class="cx-act"><p class="small muted">示例所学、昵称和说明均为虚构；「摘抄」只在你自己的浏览器里，不会发给任何人。分享前请看<a href="/guidelines/">社区守则</a>，不要贴隐私或别人的原文大段内容。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'tilitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '今日所学', base: '/til/', cls: 'cx', title: it.title, summary: it.summary, sub: tilLine({ lang: it.lang, category: it.category, level: it.level, pieces: it.pieces.length }), note: '示例所学：昵称和说明全部虚构；「摘抄」只在你自己的浏览器里。', body: body(it), attrs: `data-tilitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '今日所学',
    desc: '今天学到的一句话：来源、领域、分量和小要点；摘抄本只存在你的浏览器里',
    base: '/til/',
    cls: 'cx',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(tilLine(s))} · ${s.lines} 字${s.tags.length ? ` · ${s.tags.map((t) => `#${e(t)}`).join(' ')}` : ''}`, tail: `<span class="ck-card__meta small cx-chip" data-cx-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有今日所学。',
    top: '<p class="small muted">示例所学：昵称和说明全部虚构。</p>',
    attrs: 'data-til',
  });
}
