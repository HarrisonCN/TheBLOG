/**
 * 1.60：内容栏目视图按路由懒加载（web/src/route-views.ts、route-slugs.ts）。
 * - 没加载时 view() 报错、routeViewReady 为 false；loadRouteView 之后可同步渲染；
 * - ROUTE_VIEW 覆盖 49 个栏目的列表页与详情页，每个视图模块都能加载；
 * - route-slugs 的正则与 @blog/core 各 core 的 SLUG_RE 逐一相同（render.ts 不再为了正则导入 core）；
 * - render.ts 不再静态导入这些视图与 core（只允许 import type）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ROUTE_SLUG } from '../src/route-slugs';
import { ROUTE_VIEW, VIEW_LOADERS, type ViewKey } from '../src/route-views';
import { parseRoute, renderRoute } from '../src/render';
import type { SiteData } from '../src/types';

const KEYS = Object.keys(VIEW_LOADERS) as ViewKey[];
const CORE_OF: Record<ViewKey, [string, string]> = Object.fromEntries(
  KEYS.map((k) => [k, k === 'magazine' ? ['magazine-core', 'MAG_SLUG_RE'] : k === 'av' ? ['media-core', 'AV_SLUG_RE'] : k === 'hall' ? ['gallery-core', 'HALL_SLUG_RE'] : [`${k}-core`, 'SLUG_RE']]),
) as Record<ViewKey, [string, string]>;

const site = {
  settings: { siteTitle: '测试', siteDescription: '', heroTitle: '', heroSubtitle: '', postsPerPage: 10, showMusic: false, animation: 'off' },
  profile: { name: 'W', title: '', bio: '', avatarUrl: null, location: '', email: '', links: [], skills: [], aboutMd: '' },
  posts: [],
  total: 0,
  tags: [],
  categories: [],
} as unknown as SiteData;

describe('内容栏目视图按路由懒加载（1.60）', () => {
  it('49 个视图模块，每个都覆盖列表页与详情页两条路由，并且都能加载', async () => {
    expect(KEYS).toHaveLength(49);
    for (const k of KEYS) expect(Object.values(ROUTE_VIEW).filter((v) => v === k), k).toHaveLength(2);
    for (const k of KEYS) {
      const m = (await VIEW_LOADERS[k]()) as Record<string, unknown>;
      expect(Object.values(m).some((f) => typeof f === 'function'), k).toBe(true);
    }
  });

  it('没加载时 view() 报错、routeViewReady 为 false；loadRouteView 之后可以同步渲染', async () => {
    vi.resetModules();
    const fresh = await import('../src/route-views');
    expect(fresh.routeViewReady({ name: 'glossary' })).toBe(false);
    expect(fresh.routeViewReady({ name: 'home' })).toBe(true); // 不懒加载的路由
    expect(() => fresh.view('glossary')).toThrow(/loadRouteView/);
    await fresh.loadRouteView({ name: 'term' });
    expect(fresh.routeViewReady({ name: 'glossary' })).toBe(true);
    expect(typeof fresh.view('glossary').listPage).toBe('function');
    // 并发加载同一个视图只请求一次
    const [a, b] = await Promise.all([fresh.loadView('threads'), fresh.loadView('threads')]);
    expect(a).toBe(b);
  });

  it('setup 已加载全部视图：每个懒加载路由都能同步渲染（列表页给空数据，详情页缺数据时是 404）', () => {
    for (const [name, k] of Object.entries(ROUTE_VIEW)) {
      const page = renderRoute({ name, slug: 'x' } as never, site, {});
      expect(page.main, `${name} → ${k}`).toBeTruthy();
    }
  });

  it('route-slugs 的正则与各 core 的 SLUG_RE 逐一相同', async () => {
    for (const k of KEYS) {
      const [file, name] = CORE_OF[k];
      const core = (await import(`@blog/core/${file}`)) as Record<string, RegExp>;
      expect(core[name], `${file}.${name}`).toBeInstanceOf(RegExp);
      expect(ROUTE_SLUG[k].source, `${k} ↔ ${file}.${name}`).toBe(core[name]!.source);
      expect(ROUTE_SLUG[k].flags, k).toBe(core[name]!.flags);
    }
  });

  it('parseRoute 用新的正则：合法 slug 进详情页，非法 slug 是 404', () => {
    expect(parseRoute('/glossary/aperture/')).toEqual({ name: 'term', slug: 'aperture' });
    expect(parseRoute('/glossary/Bad_Slug/')).toEqual({ name: 'notfound' });
    expect(parseRoute('/calendar/2026-11/')).toEqual({ name: 'calendarmonth', slug: '2026-11' });
    expect(parseRoute('/calendar/2026-13/')).toEqual({ name: 'notfound' });
    expect(parseRoute(`/magazine/${'a'.repeat(41)}/`)).toEqual({ name: 'notfound' });
  });

  it('render.ts 不再静态导入这些视图与 core（只允许 import type）', () => {
    const src = readFileSync(join(__dirname, '../src/render.ts'), 'utf8');
    const files = [...new Set(Object.values(CORE_OF).map(([f]) => f))];
    for (const v of ['magazine-view', 'av-view', 'hall-view', ...KEYS.filter((k) => !['magazine', 'av', 'hall'].includes(k)).map((k) => `${k}-view`)]) {
      expect(src, v).not.toMatch(new RegExp(`^import \\{[^}]*\\} from '\\./${v}'`, 'm'));
    }
    for (const f of files) expect(src, f).not.toMatch(new RegExp(`^import \\{[^}]*\\} from '\\./${f}'`, 'm'));
  });
});
