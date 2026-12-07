import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 归档日历（Motionary usa-date-picker）：组件样式由脚本注入，webkit 上注入晚于首次绘制时，
// 卡片会先没有底色（透出深色页面底），而文字色已被 fixes.css 写成深灰 → axe color-contrast 偶发失败（CI 在 1.68、1.69 连续两次 webkit 390 dark /archives/ 出现）。
// 所以底色也必须由站点样式给出，不依赖组件样式的注入时序。
describe('归档日历底色不依赖组件样式注入时序', () => {
  const css = readFileSync(new URL('../src/fixes.css', import.meta.url), 'utf8');
  it('usa-date-picker 在站点样式里有明确的白色底', () => {
    const rule = css.split('\n').find((l) => /\.archive-filter usa-date-picker\s*\{[^}]*background:/.test(l));
    expect(rule, '缺少 .archive-filter usa-date-picker { background: … }').toBeTruthy();
    expect(rule).toMatch(/background:\s*var\(--usa-dp-bg,\s*#fff\)/);
  });
});
