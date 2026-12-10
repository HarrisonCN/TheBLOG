/**
 * L84 / v1.84.0 游戏组队页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/squads/ 组队帖列表（游戏、平台、段位、人数、开始时间），
 * /squads/:slug/ 详情：队伍说明与约定、帖子写的时区的开始时间。JS 加载后：换算成读者本地时间、按「现在」显示招募中 / 已满员 / 已结束，
 * 列表可只看招募中，「我感兴趣」只记在本机。示例游戏和队伍全部虚构，不收集联系方式。
 */
import { escapeHtml as e } from './markdown';
import type { Page, Route } from './render';
import { ckDetail, ckList } from './ck-view';
import { PLATFORMS, RANKS, startLine, toInstant, type Item, type Summary } from '@blog/core/squads-core';
import type { SiteData } from './types';

const at = (s: Pick<Summary, 'startsAt' | 'tz'>): string => {
  const ms = toInstant(s.startsAt, s.tz);
  return ms === null ? '' : new Date(ms).toISOString();
};
const meta = (s: Summary): string => `${PLATFORMS[s.platform]} · ${RANKS[s.rank]} · ${s.joined} / ${s.slots} 人 · ${startLine(s)}`;
const dataAttrs = (s: Summary): string => `data-sq-at="${e(at(s))}" data-slots="${s.slots}" data-joined="${s.joined}"`;

function body(it: Item): string {
  const rules = it.rules?.trim()
    ? `<section class="sq-rules" aria-labelledby="sq-r-h"><h2 id="sq-r-h">队伍约定</h2><ul>${it.rules
        .split(/[；;。\n]+/)
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => `<li>${e(x)}</li>`)
        .join('')}</ul></section>`
    : '';
  return `<section class="sq-info" aria-labelledby="sq-i-h"><h2 id="sq-i-h">队伍说明</h2><p>${e(it.intro)}</p><p class="sq-when"><strong>开始时间</strong>：${e(startLine(it))}</p><p class="small muted" data-sq-local hidden></p><p class="sq-state" data-sq-state role="status"></p></section>${rules}<section class="sq-act"><p class="small muted">这里不收集任何联系方式。想参加的话，记下时间，到时候在游戏里找队长。</p><p><button type="button" class="btn btn--sm" data-sq-like aria-pressed="false" hidden>我感兴趣</button></p></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'squaditem' }>, it: Item): Page {
  return ckDetail(site, route, { label: '游戏组队', base: '/squads/', cls: 'sq', title: it.title, summary: it.summary, sub: `${it.game} · ${PLATFORMS[it.platform]} · ${RANKS[it.rank]} · ${it.joined} / ${it.slots} 人`, note: '示例组队帖：游戏和队伍全部虚构；开始时间一到，帖子自动变成「已结束」。', body: body(it), attrs: `data-squaditem="${e(it.slug)}" ${dataAttrs(it)}`, noteIcon: 'gamepad' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '游戏组队',
    desc: '按游戏、平台和段位找队友：开始时间自动换算成你的时区，时间一到帖子自动关闭',
    base: '/squads/',
    cls: 'sq',
    cards: list.map((s) => ({
      slug: s.slug,
      title: s.title,
      summary: s.summary,
      meta: e(`${s.game} · ${meta(s)}`),
      tail: `<span class="ck-card__meta small muted sq-badge" data-sq-state ${dataAttrs(s)}></span>`,
    })),
    empty: '还没有组队帖。',
    top: '<p class="small muted">示例组队帖：游戏和队伍全部虚构。时间按帖子写的时区显示，加载完成后换算成你的本地时间。</p><label class="small sq-filter" data-sq-filter hidden><input type="checkbox" data-sq-open> 只看招募中</label>',
    attrs: 'data-squads',
  });
}
