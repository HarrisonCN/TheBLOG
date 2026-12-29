/**
 * L120 / v1.120.0 开发者首页 /dev/：把已有的项目、开发日志、代码片段、今日所学、作品展示聚合到一页。
 * 没有新数据、没有新接口：片段与今日所学来自 /api/snippets、/api/til；页面无 JS 也完整，视图按路由懒加载。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRoute, renderRoute, routePath } from '../src/render';
import { loadAllRouteViews } from '../src/route-views';
import { findEntry, sectionOf } from '../src/site-map';
import { seed as seedSnippets } from '../src/demo/seed-snippets';
import { seed as seedTil } from '../src/demo/seed-til';
import { summarize as sumSnip } from '@blog/core/snippets-core';
import { summarize as sumTil } from '@blog/core/til-core';

const site = { settings: { sections: {} }, posts: [], total: 0 } as never;

describe('开发者首页 /dev/', () => {
  it('路由往返', () => {
    expect(parseRoute('/dev')).toEqual({ name: 'dev' });
    expect(routePath({ name: 'dev' } as never)).toBe('/dev/');
  });
  it('站点地图登记在项目组，不挂摄影话题', () => {
    const e = findEntry('dev');
    expect(e?.href).toBe('/dev/');
    expect(sectionOf('dev')).toBeTruthy();
    expect((e as { topic?: string } | undefined)?.topic).not.toBe('photo');
  });
  it('聚合片段、所学与入口链接，转义，无 JS 也完整', async () => {
    await loadAllRouteViews();
    const st = seedSnippets('/');
    const tl = seedTil('/');
    const snipList = (st.items as never[]).map((i) => sumSnip(i)).slice(0, 3);
    const tilList = (tl.items as never[]).map((i) => sumTil(i)).slice(0, 3);
    const p = renderRoute({ name: 'dev' } as never, site, { snippets: snipList, til: tilList } as never);
    expect(p.main).toContain('data-dev');
    for (const href of ['/opensource/', '/changelog/', '/snippets/', '/til/']) expect(p.main).toContain(`href="${href}`);
    expect(p.main).toContain(snipList[0]!.title.replace(/&/g, '&amp;'));
    expect(p.main).toContain(tilList[0]!.title.replace(/&/g, '&amp;'));
    const empty = renderRoute({ name: 'dev' } as never, site, {} as never);
    expect(empty.main).toContain('data-dev');
  });
  it('视图按路由懒加载：render.ts 不静态导入 dev-view', () => {
    const src = readFileSync(join(__dirname, '../src/render.ts'), 'utf8');
    expect(src).not.toMatch(/^import \{[^}]*\} from '\.\/dev-view'/m);
  });
});
