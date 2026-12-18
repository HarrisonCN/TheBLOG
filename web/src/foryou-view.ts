/**
 * L110 / v1.110.0 为你推荐页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/for-you/ 按兴趣方向列出站内全部内容栏目，
 * 再加「最近上线」。JS 加载后（foryou-client）读本机的兴趣设置和逛过的栏目，在顶部生成「今日为你推荐」。
 * 全部在本机计算：不发网络请求，不上传任何东西。
 */
import { escapeHtml as e } from './markdown';
import { bento, kicker, pageHead, shell, tile, url, type Page, type Route } from './render';
import type { SiteData } from './types';
import { INTERESTS, allPicks, latestPicks, picksOf, type Interest, type Pick } from '@blog/core/foryou-core';

const chip = (p: Pick) => `<li data-key="${e(p.key)}"><a class="chip" href="${url(p.path)}">${e(p.label)}</a> <span class="small muted">${p.since}</span></li>`;

export function foryouPage(site: SiteData, route: Route): Page {
  const total = allPicks().length;
  const groups = (Object.keys(INTERESTS) as Interest[])
    .map((k) => {
      const list = picksOf(k);
      return tile('full', `${kicker('compass', INTERESTS[k])}<ul class="fy-list" role="list" data-interest="${k}">${list.map(chip).join('')}</ul>`, { cls: 'fy-group' });
    })
    .join('');
  const fresh = tile('full', `${kicker('sparkles', '最近上线')}<ul class="fy-list" role="list" data-fy-new>${latestPicks(6).map(chip).join('')}</ul>`, { cls: 'fy-group' });
  const today = tile(
    'full',
    `<h2 class="fy-h">今日为你推荐</h2><p class="small muted">打开后会按你在「社区导航」里选的兴趣、和还没逛过的栏目，每天挑 3 个；只在这台设备上计算。</p><ol class="fy-today" role="list" data-fy-today hidden></ol><p class="small" data-fy-reset hidden><button type="button" class="btn btn--sm" data-fy-clear>清除我逛过的记录</button></p>`,
    { cls: 'fy-today-tile' },
  );
  return shell(site, route, {
    title: '为你推荐',
    description: '按兴趣和逛过的栏目，每天推荐 3 个社区栏目',
    top: pageHead('为你推荐', `${total} 个内容栏目按 ${Object.keys(INTERESTS).length} 个兴趣方向归类 · 每天换一组推荐`),
    main: `<div data-foryou>${bento(today + fresh + groups)}</div>`,
    kind: 'page--ia',
  });
}
