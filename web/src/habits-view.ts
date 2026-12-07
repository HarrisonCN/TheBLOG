/**
 * L74 / v1.74.0 习惯打卡页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/habits/ 挑战卡片（起止日、天数、参与人数、能否补卡）；
 * /habits/:slug/ 每日要求、补卡规则、小贴士、参与者排行（表格：打卡天数、最长连续、完成率）。JS 加载后多出「我的打卡」：
 * 按 Asia/Shanghai 的今天打卡 / 补卡，连续天数与每天的格子只保存在这台设备上。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { url, type Page, type Route } from './render';
import { ckDetail, ckList } from './ck-view';
import { endDay, standings, type Item, type Summary } from '@blog/core/habits-core';
import type { SiteData } from './types';
void url;

const rule = (it: Pick<Item, 'makeupLimit' | 'makeupWindow'>) => (it.makeupLimit > 0 ? `可以补卡 ${it.makeupLimit} 次，每次只能补最近 ${it.makeupWindow} 天内漏掉的日子` : '不能补卡，漏了就从明天继续');
const sub = (it: Item) => `习惯打卡 · ${it.start} 至 ${endDay(it)} · ${it.days} 天`;
const attrs = (it: Item) => `data-habit="${e(it.slug)}" data-hb-start="${e(it.start)}" data-hb-days="${it.days}" data-hb-limit="${it.makeupLimit}" data-hb-window="${it.makeupWindow}"`;
const meta = (s: Summary) => `${s.start} 起 · ${s.days} 天 · ${s.members} 人参加 · ${s.makeupLimit > 0 ? `可补卡 ${s.makeupLimit} 次` : '不能补卡'}`;
function table(it: Item): string {
  const rows = standings(it.members, it.days);
  return `<div class="hb-tablewrap" tabindex="0" role="region" aria-label="参与者排行"><table class="hb-table"><caption>参与者排行（示例数据）</caption><thead><tr><th scope="col">昵称</th><th scope="col">打卡</th><th scope="col">最长连续</th><th scope="col">完成率</th></tr></thead><tbody>${rows
    .map((r) => `<tr><th scope="row">${e(r.name)}</th><td>${r.total}</td><td>${r.best}</td><td>${r.rate}%</td></tr>`)
    .join('')}</tbody></table></div>`;
}
function body(it: Item): string {
  return `<section aria-labelledby="hb-rule-h"><h2 id="hb-rule-h">每日要求</h2><p>${e(it.rule)}</p><p class="small muted">${e(rule(it))}。日期按北京时间（Asia/Shanghai）算。</p></section>
<section aria-labelledby="hb-tips-h"><h2 id="hb-tips-h">小贴士</h2><ul class="hb-tips">${it.tips.map((t) => `<li>${e(t)}</li>`).join('')}</ul></section>
<section aria-labelledby="hb-board-h"><h2 id="hb-board-h">参与者</h2>${table(it)}</section>
<section class="hb-me" data-hb-me hidden aria-labelledby="hb-me-h"><h2 id="hb-me-h">我的打卡（仅本机）</h2><p class="small muted">打卡记录只保存在这台设备上，演示站不会上传。</p><p class="hb-stats" data-hb-stats role="status"></p><p class="hb-actions"><button type="button" class="btn btn--sm" data-hb-in>${icon('check')}今天打卡</button> <label class="small">补卡 <select data-hb-pick aria-label="选择要补的日子"></select></label> <button type="button" class="btn btn--sm" data-hb-fix>补卡</button> <button type="button" class="btn btn--sm" data-hb-reset>清空记录</button></p><p class="small" data-hb-msg role="status"></p><ol class="hb-grid" data-hb-grid aria-label="每天的打卡情况"></ol></section>`;
}

export function detailPage(site: SiteData, route: Extract<Route, { name: 'habit' }>, it: Item): Page {
  return ckDetail(site, route, { label: '习惯打卡', base: '/habits/', cls: 'hb', title: it.title, summary: it.summary, sub: sub(it), note: '示例习惯挑战：昵称和打卡记录全部虚构；你自己的打卡只保存在这台设备上，演示站不会上传。', body: body(it), attrs: attrs(it), noteIcon: 'flame' });
}

export function listPage(site: SiteData, route: Route, list: Summary[]): Page {
  return ckList(site, route, {
    label: '习惯打卡',
    desc: '公开的打卡挑战：每天一件小事，连续天数按北京时间算，漏了还能补',
    base: '/habits/',
    cls: 'hb',
    cards: list.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, meta: e(meta(s)) })),
    empty: '还没有挑战。',
    top: '<p class="small muted">挑一个挑战，每天打卡。你的记录只留在这台设备上。</p>',
  });
}
