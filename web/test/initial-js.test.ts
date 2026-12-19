/**
 * 首屏瘦身（1.110 之后）：这些模块不进首屏 JS，用到时才下载。防止以后有人改回静态导入。
 * 只检查源码里的静态 import（import type 不算，会被编译掉）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
const staticImport = (code: string, mod: string) => new RegExp(`^import (?!type )[^;]*? from '${mod.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}'`, 'm').test(code);

describe('首屏 JS：按需加载的模块', () => {
  it('main.ts 不静态导入 ⌘K 面板逻辑、栏目交互、评论、图片查看器、杂志 core', () => {
    const main = src('src/main.ts');
    for (const m of ['./palette', './sections-client', './comments-client', './post-media', '@blog/core/magazine-core']) expect(staticImport(main, m), m).toBe(false);
    // 外壳（对话框 HTML、快捷键标签）仍在首屏
    expect(staticImport(main, './palette-shell')).toBe(true);
  });
  it('render.ts 不再重新导出 open-core（订阅源函数走预渲染的 ssr-feeds 入口）', () => {
    expect(src('src/render.ts')).not.toMatch(/from '@blog\/core\/open-core'/);
    expect(src('src/ssr-feeds.ts')).toMatch(/atomFeed[\s\S]*from '@blog\/core\/open-core'/);
    expect(src('scripts/prerender.mjs')).toMatch(/ssr-feeds\.ts/);
  });
  it('首屏的小模块只从轻量 core 取值', () => {
    expect(staticImport(src('src/music-tab.ts'), '@blog/core/music-core')).toBe(false);
    expect(staticImport(src('src/editor-view.ts'), '@blog/core/editor-core')).toBe(false);
  });
  it('旧的导入路径照常可用（重新导出）', async () => {
    const [pal, shell, ed, ts, mc, mk] = await Promise.all([
      import('../src/palette'),
      import('../src/palette-shell'),
      import('@blog/core/editor-core'),
      import('@blog/core/text-stats'),
      import('@blog/core/music-core'),
      import('@blog/core/music-keys'),
    ]);
    expect(pal.paletteHtml).toBe(shell.paletteHtml);
    expect(pal.shortcutLabel).toBe(shell.shortcutLabel);
    expect(ed.textStats).toBe(ts.textStats);
    expect(ed.splitChunks).toBe(ts.splitChunks);
    expect(mc.OPEN_KEY).toBe(mk.OPEN_KEY);
    expect(ed.normalizeMarkdown('a\n\n\n\nb')).toBe('a\n\nb');
  });
});
