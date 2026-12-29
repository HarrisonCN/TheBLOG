/**
 * L120 / v1.120.0 开发者首页页面（纯函数，浏览器和预渲染共用；没有 JS 也完整）：/dev/ 把已有的项目、开发日志、
 * 代码片段、今日所学、作品展示聚合到一页：最新片段与所学各取最近几条，其余是入口链接。没有新数据、没有新接口，
 * 也不发任何网络请求。示例片段与所学全部虚构。
 */
import { escapeHtml as e } from './markdown';
import { bento, kicker, pageHead, shell, tile, url, type Page, type Route } from './render';
import type { SiteData } from './types';
import { snippetLine, type Summary as SnipSummary } from '@blog/core/snippets-core';
import { tilLine, type Summary as TilSummary } from '@blog/core/til-core';

const LATEST = 4;
const newest = <T extends { date: string }>(list: readonly T[]): T[] => [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, LATEST);

const card = (base: string, s: { slug: string; title: string; summary: string }, meta: string) =>
  `<li class="dev-item"><a href="${url(`${base}${s.slug}/`)}"><strong>${e(s.title)}</strong></a><span class="small muted"> ${e(meta)}</span><br><span class="small">${e(s.summary)}</span></li>`;

const link = (href: string, label: string, desc: string) => `<li><a class="chip" href="${url(href)}">${e(label)}</a> <span class="small muted">${e(desc)}</span></li>`;

export function devPage(site: SiteData, route: Route, snips: readonly SnipSummary[], tils: readonly TilSummary[]): Page {
  const snipList = newest(snips);
  const tilList = newest(tils);
  const projects = tile(
    'full',
    `${kicker('stack', '项目与作品')}<ul class="dev-links" role="list">${link('/opensource/', '开源项目', '仓库与实验')}${link('/opensource/#showcase', '作品展示', '做出来的东西')}${link('/good-first/', '开源新手任务板', '虚构的新手任务')}${link('/papers/', '论文共读', '分段批注')}</ul>`,
    { cls: 'dev-group' },
  );
  const log = tile(
    'full',
    `${kicker('commit', '开发日志')}<p class="small muted">每个版本改了什么、为什么改，都记在更新日志里。</p><ul class="dev-links" role="list">${link('/changelog/', '更新日志', '站点每个版本改了什么')}${link('/postmortems/', '事故复盘', '虚构的复盘')}${link('/uses/', '我的开发环境', '工作台清单')}</ul>`,
    { cls: 'dev-group' },
  );
  const sn = tile(
    'full',
    `${kicker('code', '最新代码片段')}${snipList.length ? `<ul class="dev-list" role="list">${snipList.map((s) => card('/snippets/', s, snippetLine(s))).join('')}</ul>` : '<p class="muted">还没有片段。</p>'}<p class="small"><a href="${url('/snippets/')}">全部代码片段</a></p>`,
    { cls: 'dev-group' },
  );
  const tl = tile(
    'full',
    `${kicker('sparkles', '今日所学')}${tilList.length ? `<ul class="dev-list" role="list">${tilList.map((s) => card('/til/', s, tilLine(s))).join('')}</ul>` : '<p class="muted">还没有所学。</p>'}<p class="small"><a href="${url('/til/')}">全部今日所学</a></p>`,
    { cls: 'dev-group' },
  );
  return shell(site, route, {
    title: '开发者首页',
    description: '项目、开发日志、代码片段、今日所学、作品展示，一页聚合',
    top: pageHead('开发者首页', '项目 · 开发日志 · 片段 · 今日所学 · 作品展示，一页看完'),
    main: `<div data-dev>${bento(projects + log + sn + tl)}</div>`,
    kind: 'page--ia',
  });
}
