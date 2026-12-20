/**
 * ⌘K 面板的外壳：对话框 HTML 和快捷键标签。只有这一点进首屏；面板的逻辑（模糊匹配、排名、键盘导航）在 palette.ts，
 * 第一次打开时才下载（main.ts 的 loadPalette）。
 */
import { icon } from './icons';

export function isApple(): boolean {
  const p = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(p);
}
export const shortcutLabel = () => (isApple() ? '⌘K' : 'Ctrl K');

export function paletteHtml(): string {
  return `<div class="search palette" id="search" hidden role="dialog" aria-modal="true" aria-label="搜索与命令">
  <div class="search__mask js-search-close"></div>
  <div class="search__panel palette__panel">
    <div class="search__head">${icon('search')}<input type="text" role="combobox" aria-expanded="true" aria-controls="search-results" aria-autocomplete="list" placeholder="搜索文章、页面、标签，或输入命令…" aria-label="搜索与命令" autocomplete="off" spellcheck="false" enterkeyhint="go"><kbd class="palette__esc" aria-hidden="true">Esc</kbd><button class="icon-btn js-search-close" type="button" aria-label="关闭">${icon('close')}</button></div>
    <div class="search__results" id="search-results" role="listbox" aria-label="结果"></div>
    <div class="palette__more" id="search-more"></div>
    <div class="palette__foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>↵</kbd>打开</span><span><kbd>Esc</kbd>关闭</span><span class="palette__shortcut"></span></div>
  </div>
</div>`;
}
