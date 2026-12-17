#!/usr/bin/env node
/**
 * App 图标（1.59，方向 A「路径 W」）：一份几何，导出全部尺寸，不再依赖字体。
 *
 *   node web/scripts/app-icons.mjs           需要 Playwright（PW_DIR=<装了 playwright 的目录>，或全局可 require）
 *   node web/scripts/app-icons.mjs --check   只检查 public/favicon.svg 与这里的几何一致（单测也会检查）
 *
 * 写出 web/public/ 下：
 *   favicon.svg                 圆角蓝底 + 白色描边 W（浏览器标签页）
 *   favicon.ico                 32 × 32（内嵌 PNG；RSS 阅读器、老浏览器只认这个）
 *   icons/icon-192.png          圆角（manifest）
 *   icons/icon-512.png          圆角（manifest）
 *   icons/icon-512-maskable.png 满版方形；W 在半径 40% 的安全圈里（外缘 23.5 / 25.6），不用另做缩小版
 *   icons/apple-touch-icon.png  180 × 180 满版方形（iOS 自己切圆角，不能有透明）
 * 生成的文件提交进仓库：构建不需要 Playwright。
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
export const APP_BLUE = '#2563eb';
export const W_PATH = 'M15 21l8 23 9-17 9 17 8-23';

/** 64 × 64 画布；rounded = false 时满版（maskable / apple-touch）。 */
export function appIconSvg({ rounded = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64"${rounded ? ' rx="14"' : ''} fill="${APP_BLUE}"/><path d="${W_PATH}" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`;
}

/** ICO 容器：一张内嵌 PNG（Vista 起所有浏览器都支持）。 */
export function pngToIco(png, size) {
  const head = Buffer.alloc(6 + 16);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // type = icon
  head.writeUInt16LE(1, 4); // count
  head.writeUInt8(size >= 256 ? 0 : size, 6);
  head.writeUInt8(size >= 256 ? 0 : size, 7);
  head.writeUInt8(0, 8); // palette
  head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10); // planes
  head.writeUInt16LE(32, 12); // bpp
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18); // offset
  return Buffer.concat([head, png]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const svg = appIconSvg();
  if (process.argv.includes('--check')) {
    const ok = readFileSync(join(pub, 'favicon.svg'), 'utf8').replace(/\r\n/g, '\n') === svg;
    console.log(ok ? '[app-icons] ✓ favicon.svg 与几何一致' : '[app-icons] ✖ favicon.svg 与几何不一致：运行 node web/scripts/app-icons.mjs');
    process.exit(ok ? 0 : 1);
  }
  const req = createRequire(process.env.PW_DIR ? join(process.env.PW_DIR, 'x.js') : import.meta.url);
  const { chromium } = req('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const render = async (markup, size) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`);
    return page.locator('svg').screenshot({ omitBackground: true, type: 'png' });
  };
  mkdirSync(join(pub, 'icons'), { recursive: true });
  writeFileSync(join(pub, 'favicon.svg'), svg);
  writeFileSync(join(pub, 'favicon.ico'), pngToIco(await render(svg, 32), 32));
  writeFileSync(join(pub, 'icons', 'icon-192.png'), await render(svg, 192));
  writeFileSync(join(pub, 'icons', 'icon-512.png'), await render(svg, 512));
  const square = appIconSvg({ rounded: false });
  writeFileSync(join(pub, 'icons', 'icon-512-maskable.png'), await render(square, 512));
  writeFileSync(join(pub, 'icons', 'apple-touch-icon.png'), await render(square, 180));
  await browser.close();
  console.log('[app-icons] 已写出 favicon.svg / favicon.ico / icon-192 / icon-512 / icon-512-maskable / apple-touch-icon');
}
