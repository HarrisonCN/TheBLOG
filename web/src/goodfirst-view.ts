/**
 * L118 / v1.118.0 开源新手任务板页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/good-first/ 复盘卡片（来源、类型、难度、步骤数、字数、标签），
 * /good-first/:slug/ 详情：任务说明、用之前注意、每段代码（名字、语言、代码块、一句话解释）。JS 加载后每段多一个「复制」按钮，
 * 还可以点「收藏」，只记在本机。示例代码、昵称和说明全部虚构；遇到问题按社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { CATEGORIES, LANGS, LEVELS, codeLines, pieceLine, goodfirstLine, type Item, type Summary } from '@blog/core/goodfirst-core';

function body(it: Item): string {
  const pieces = it.pieces
    .map(
      (p, i) =>
        `<li class="cx-piece"><div class="cx-piece__head"><h3 id="cx-p-${i}">${e(p.name)}</h3><span class="cx-lang small">${p.code.length} 字</span><button type="button" class="btn btn--sm btn--ghost cx-copy" data-cx-copy="${i}" hidden>收藏</button></div><pre class="cx-code" tabindex="0" aria-labelledby="cx-p-${i}"><code class="language-${it.lang}">${e(p.code)}</code></pre><p class="small">${e(p.explain)}</p></li>`,
    )
    .join('');
  const tags = it.tags.length ? `<li>标签：${it.tags.map((t) => e(t)).join('、')}</li>` : '';
  return `<section class="cx-info" aria-labelledby="cx-i-h"><h2 id="cx-i-h">任务说明</h2><p>${e(it.intro)}</p><ul class="cx-facts small"><li>领域：${LANGS[it.lang]}</li><li>类型：${CATEGORIES[it.category]}</li><li>难度：${LEVELS[it.level]}</li>${tags}</ul><p class="cx-caveat"><strong>完成标准：</strong>${e(it.caveat)}</p></section><section class="cx-route" aria-labelledby="cx-r-h"><h2 id="cx-r-h">步骤</h2><p class="small muted">${e(pieceLine(it.pieces))}。</p><p class="cx-status small" data-cx-status role="status"></p><ol class="cx-pieces">${pieces}</ol></section><section class="cx-want" data-cx-want hidden aria-labelledby="cx-w-h"><h2 id="cx-w-h">想收藏这一条？</h2><p class="cx-line" data-cx-line role="status"></p><button type="button" class="btn btn--sm" data-cx-toggle aria-pressed="false">收藏</button> <button type="button" class="btn btn--sm btn--ghost" data-cx-clear>清空我的收藏本</button></section><section class="cx-act"><p class="small muted">示例任务、昵称和说明均为虚构；「收藏」只在你自己的浏览器里，不会发给任何人。分享前请看<a href="/guidelines/">社区守则</a>，不要贴隐私或别人的原文大段内容。</p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'goodfirstitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '开源新手任务板', base: '/good-first/', cls: 'cx', title: it.title, summary: it.summary, sub: goodfirstLine({ lang: it.lang, category: it.category, level: it.level, pieces: it.pieces.length }), note: '示例任务：昵称和说明全部虚构；「收藏」只在你自己的浏览器里。', body: body(it), attrs: `data-goodfirstitem="${e(it.slug)}"`, noteIcon: 'edit' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '开源新手任务板',
    desc: '虚构的开源新手任务板：领域、任务说明与完成标准；收藏本只存在你的浏览器里',
    base: '/good-first/',
    cls: 'cx',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: `${e(goodfirstLine(s))} · ${s.lines} 字${s.tags.length ? ` · ${s.tags.map((t) => `#${e(t)}`).join(' ')}` : ''}`, tail: `<span class="ck-card__meta small cx-chip" data-cx-chip="${e(s.slug)}" hidden></span>` })),
    empty: '还没有新手任务。',
    top: '<p class="small muted">示例任务：昵称和说明全部虚构。</p>',
    attrs: 'data-goodfirst',
  });
}
