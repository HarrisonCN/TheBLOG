/**
 * L85 / v1.85.0 心愿墙页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/wishes/ 心愿卡片列表（昵称、分类、大小、待实现 / 已实现），
 * /wishes/:slug/ 详情：心愿内容、已实现的心愿晒出结果和帮忙的人。JS 加载后：列表可只看待实现，「帮你实现」认领只记在本机。
 * 示例昵称和心愿全部虚构，不收集联系方式；举报与审核沿用社区守则。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import type { SiteData } from './types';
import { STATE_LABEL, grantedLine, sizeLine, stateOf, type Item, type Summary } from '@blog/core/wishes-core';

const meta = (s: Summary): string => `${s.nick} · ${sizeLine(s)}`;

function body(it: Item): string {
  const result = it.granted
    ? `<section class="wi-result" aria-labelledby="wi-r-h"><h2 id="wi-r-h">实现后的结果</h2><p>${e(it.result ?? '')}</p>${it.helper ? `<p class="small muted">帮忙的人：${e(it.helper)}</p>` : ''}</section>`
    : '';
  const act = it.granted
    ? ''
    : '<p><button type="button" class="btn btn--sm" data-wi-claim aria-pressed="false" hidden>我来帮忙</button></p><p class="small muted" data-wi-claimed hidden></p>';
  return `<section class="wi-info" aria-labelledby="wi-i-h"><h2 id="wi-i-h">心愿</h2><p>${e(it.intro)}</p><p class="wi-state" data-state="${stateOf(it)}" role="status">${STATE_LABEL[stateOf(it)]}</p></section>${result}<section class="wi-act"><p class="small muted">这里不收集任何联系方式。认领只记在你的浏览器里，真要帮忙请在评论或圈子里和许愿人说。遇到不合适的内容，按<a href="/guidelines/">社区守则</a>举报。</p>${act}</section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'wishitem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '心愿墙', base: '/wishes/', cls: 'wi', title: it.title, summary: it.summary, sub: `${it.nick} · ${sizeLine(it)} · ${STATE_LABEL[stateOf(it)]}`, note: '示例心愿：昵称和心愿全部虚构；实现后许愿人会晒出结果。', body: body(it), attrs: `data-wishitem="${e(it.slug)}" data-granted="${it.granted ? '1' : '0'}"`, noteIcon: 'sparkles' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '心愿墙',
    desc: '贴出小心愿，认领「帮你实现」，实现后晒出结果；举报与审核沿用社区守则',
    base: '/wishes/',
    cls: 'wi',
    cards: list.map((s) => ({
      slug: s.slug,
      title: s.title,
      summary: s.summary,
      meta: e(meta(s)),
      tail: `<span class="ck-card__meta small muted wi-badge" data-wi-state data-state="${stateOf(s)}">${STATE_LABEL[stateOf(s)]}</span>`,
    })),
    empty: '还没有心愿。',
    top: `<p class="small muted">示例心愿：昵称和心愿全部虚构。${e(grantedLine(list))}</p><label class="small wi-filter" data-wi-filter hidden><input type="checkbox" data-wi-open> 只看待实现</label>`,
    attrs: 'data-wishes',
  });
}
