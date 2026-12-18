/**
 * L96：/explore/ 新增栏目一览里的链接要能不靠颜色区分（axe link-in-text-block）。
 * 1.95.0 起 E2E（chromium 1280 浅色 / 390 深色）在 /explore/ 报 3 处：链接文字短（如「树洞」），旁边的版本号让它算作文本块里的链接，
 * 而链接与正文的颜色对比只有 2.42:1 / 1.89:1。修法：这一列表里的链接加下划线。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('/explore/ 新增栏目一览链接可区分（L96）', () => {
  it('sections.css 给 .ex-news 里的链接加下划线', () => {
    const css = readFileSync(join(__dirname, '../src/sections.css'), 'utf8');
    expect(css).toMatch(/\.ex-news a\s*\{[^}]*text-decoration:\s*underline/);
  });
});
