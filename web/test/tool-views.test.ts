/**
 * L96：摄影工具页（曝光 / 景深 / 黄金时刻 / EXIF 查看器）的视图按路由懒加载，不再随 render.ts 打进首屏，
 * 给首屏 JS 195 KB 预算腾出空间（预算绝不调高）。
 * - render.ts 不再静态导入 photo-tools-view；
 * - 没加载时 routeViewReady 为 false、toolView() 报错；loadRouteView 之后能同步渲染四个工具页；
 * - loadAllRouteViews（预渲染 / 单测）也会加载工具视图。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const site = {
  settings: { siteTitle: '测试', siteDescription: '', heroTitle: '', heroSubtitle: '', postsPerPage: 10, showMusic: false, animation: 'off' },
  profile: { name: 'W', title: '', bio: '', avatarUrl: null, location: '', email: '', links: [], skills: [], aboutMd: '' },
  posts: [],
  total: 0,
  tags: [],
  categories: [],
} as never;

describe('摄影工具视图懒加载（L96）', () => {
  it('render.ts 不静态导入 photo-tools-view', () => {
    const src = readFileSync(join(__dirname, '../src/render.ts'), 'utf8');
    expect(src).not.toMatch(/^import \{[^}]*\} from '\.\/photo-tools-view'/m);
  });
  it('四个工具路由都登记为懒加载；没加载时未就绪并报错，加载后可同步渲染', async () => {
    vi.resetModules();
    const rv = await import('../src/route-views');
    expect(Object.keys(rv.TOOL_ROUTE).sort()).toEqual(['dev', 'dof', 'exifviewer', 'exposure', 'foryou', 'goldenhour']);
    expect(rv.routeViewReady({ name: 'exposure' })).toBe(false);
    expect(() => rv.toolView('phototools')).toThrow(/loadRouteView/);
    await rv.loadRouteView({ name: 'dof' });
    expect(rv.routeViewReady({ name: 'exposure' })).toBe(true);
    const { renderRoute } = await import('../src/render');
    for (const name of ['exposure', 'dof', 'goldenhour', 'exifviewer']) expect(renderRoute({ name } as never, site, {}).main, name).toContain('pt-others');
  });
  it('loadAllRouteViews 也加载工具视图', async () => {
    vi.resetModules();
    const rv = await import('../src/route-views');
    await rv.loadAllRouteViews();
    expect(rv.routeViewReady({ name: 'goldenhour' })).toBe(true);
  });
});
