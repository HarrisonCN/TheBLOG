#!/usr/bin/env node
// L32 / v1.32.0 跨浏览器验收（CI browser 任务 + 本地）：
//   node scripts/browser-e2e.mjs [--browser chromium|firefox|webkit] [--dist web/dist] [--site https://…/TheBLOG/] [--routes a,b]
// 不给 --site 时在本机用 GitHub Pages 语义起静态服务器（/TheBLOG/ 前缀、目录→index.html、缺失→404.html），
// 逐个关键页面（含使用指南 /guide/）× 1280 / 390 宽 × 'light' / 'dark'：axe（wcag2a / wcag2aa）0 个严重以上问题、无横向溢出、无页面报错、
// 有「跳到正文」链接且指向 <main id="main">、每页恰好一个 h1。依赖 playwright + axe-core（CI 里临时安装，不进 lockfile）。
// 退出码：全部通过 0，否则 1。
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BROWSER = arg('--browser', 'chromium');
const DIST = resolve(arg('--dist', join(here, '../web/dist')));
const req = createRequire(process.env.PW_DIR ? join(process.env.PW_DIR, 'x.js') : import.meta.url);
const pw = req('playwright');
const AXE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8');

export const ROUTES = ['', 'posts/', 'archives/', 'works/', 'community/', 'groups/', 'tools/', 'tools/exposure/', 'search/?q=摄影', 'about/', 'join/', 'privacy/', 'sections/', 'guide/', 'members/', 'opensource/', 'nope-404/'];
export const VIEWPORTS = [[1280, 'light'], [390, 'dark']];
const routes = arg('--routes', '') ? arg('--routes').split(',') : ROUTES;
// 第三方 / 沙箱网络噪音：只看本站自己的报错
const IGNORE = /api\.github\.com|ERR_CERT|ERR_TUNNEL|ERR_PROXY|net::ERR_|CORS|Failed to load resource|archive\.org|openlibrary|openverse|itunes/;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.json': 'application/json', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
function serve(dist, base = '/TheBLOG') {
  return new Promise((ok) => {
    const srv = createServer((rq, rs) => {
      const u = new URL(rq.url, 'http://x');
      let p = decodeURIComponent(u.pathname);
      if (!p.startsWith(base + '/') && p !== base) { rs.writeHead(404); return rs.end('nope'); }
      p = p.slice(base.length) || '/';
      let f = join(dist, p);
      if (!f.startsWith(dist)) { rs.writeHead(403); return rs.end(); }
      if (existsSync(f) && statSync(f).isDirectory()) {
        if (!u.pathname.endsWith('/')) { rs.writeHead(301, { location: u.pathname + '/' }); return rs.end(); }
        f = join(f, 'index.html');
      }
      if (existsSync(f) && statSync(f).isFile()) { rs.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); return rs.end(readFileSync(f)); }
      rs.writeHead(404, { 'content-type': TYPES['.html'] });
      rs.end(readFileSync(join(dist, '404.html')));
    });
    srv.listen(0, '127.0.0.1', () => ok(srv));
  });
}

const srv = arg('--site') ? null : await serve(DIST);
const ROOT = (arg('--site') ?? `http://127.0.0.1:${srv.address().port}/TheBLOG/`).replace(/\/?$/, '/');
const browser = await pw[BROWSER].launch(process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE } : {});
const results = [];
const ok = (c, m) => { results.push(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) console.log('FAIL', m); };
const clock = Date.now();

for (const [width, scheme] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, locale: 'zh-CN', colorScheme: scheme, serviceWorkers: 'block', reducedMotion: 'reduce' });
  // 诊断：引擎间日期解析差异（V8 能解析、JavaScriptCore 不能）会让 toISOString 抛 RangeError —— 记下第一次的调用栈
  await ctx.addInitScript(() => {
    const iso = Date.prototype.toISOString;
    Date.prototype.toISOString = function () { if (Number.isNaN(this.getTime()) && !window.__badDate) window.__badDate = String(new Error('invalid date').stack); return iso.call(this); };
  });
  for (const r of routes) {
    const T = `[${BROWSER} ${width} ${scheme}] /${r}`;
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errs.push(m.text()); });
    try {
      await page.goto(ROOT + r, { waitUntil: 'load', timeout: 30000 });
      // 演示版先显示加载骨架再拉快照重绘：等到 main 里出现 h1（最多 10 秒，较慢的引擎如 webkit），再多等 300ms 让动画落定
      await page.waitForFunction(() => document.querySelectorAll('main h1').length > 0, null, { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(300);
      const facts = await page.evaluate(() => ({
        mainText: (document.querySelector('main')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200),
        badDate: window.__badDate ?? null,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        skip: document.querySelector('a.skip-link')?.getAttribute('href') ?? null,
        main: !!document.querySelector('main#main'),
        h1: document.querySelectorAll('main h1').length,
        dark: document.documentElement.dataset.theme ?? document.documentElement.className,
      }));
      ok(facts.overflow <= 1, `${T} no horizontal overflow (${facts.overflow}px)`);
      ok(facts.skip === '#main' && facts.main, `${T} skip link → <main id="main">`);
      if (facts.badDate) console.log(`DIAG ${T} invalid Date → toISOString stack:\n${facts.badDate}`);
      ok(facts.h1 === 1, `${T} exactly one h1 in main (${facts.h1})${facts.h1 === 1 ? '' : ` main text: «${facts.mainText}»`}`);
      await page.addScriptTag({ content: AXE });
      const v = await page.evaluate(async () => {
        const res = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
        return res.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id}(${x.nodes.length}) ${x.nodes.slice(0, 2).map((n) => { const d = n.any?.[0]?.data; return n.target.join(' ') + (d && d.contrastRatio ? ` [fg ${d.fgColor} bg ${d.bgColor} ${d.contrastRatio}:1]` : ''); }).join(' | ')}`);
      });
      ok(v.length === 0, `${T} axe: ${v.length ? v.join(' ;; ') : '0 issues'}`);
      ok(errs.length === 0, `${T} no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
    } catch (e) {
      ok(false, `${T} loaded: ${String(e).split('\n')[0]}`);
    }
    await page.close();
  }
  await ctx.close();
}
// L81 / v1.81.0 粒子成员卡片：减少动态效果时只有静态照片（没有 canvas）；正常动态下 1280 浅色悬停 / 390 深色键盘聚焦与触屏点按
// 走完 网点 → 照片 → 网点，照片态 axe 0；触屏第一次点按只显出照片，第二次才进入成员主页。E2E_SHOTS=目录 时保存截图。
if (routes.includes('members/')) {
  const SHOTS = process.env.E2E_SHOTS;
  for (const [width, scheme] of VIEWPORTS) {
    const T = `[${BROWSER} ${width} ${scheme}] /members/ 粒子卡片`;
    const mk = (o) => browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, locale: 'zh-CN', colorScheme: scheme, serviceWorkers: 'block', ...o });
    try {
      const rc = await mk({ reducedMotion: 'reduce' });
      const rp = await rc.newPage();
      await rp.goto(ROOT + 'members/', { waitUntil: 'load', timeout: 30000 });
      await rp.waitForSelector('.mb-photo img', { timeout: 10000 });
      await rp.waitForTimeout(800);
      const st = await rp.evaluate(() => ({ cv: document.querySelectorAll('.mb-photo canvas').length, imgs: [...document.querySelectorAll('.mb-photo img')].filter((i) => i.getBoundingClientRect().height > 50).length }));
      ok(st.cv === 0 && st.imgs >= 3, `${T} 减少动态效果：静态照片 ${st.imgs} 张、canvas ${st.cv}`);
      await rc.close();
      const mc = await mk({ reducedMotion: 'no-preference', hasTouch: width < 500 });
      const p = await mc.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(ROOT + 'members/', { waitUntil: 'load', timeout: 30000 });
      await p.waitForSelector('.mb-photo img', { timeout: 10000 });
      // 卡片进入视口才启用（IntersectionObserver）：逐张滚动到视口
      for (let i = 0; i < 3; i++) {
        await p.evaluate((k) => document.querySelectorAll('.mb-photo')[k]?.scrollIntoView({ block: 'center' }), i);
        await p.waitForTimeout(250);
      }
      await p.evaluate(() => document.querySelector('.mb-cards--photo')?.scrollIntoView());
      const ready = await p.waitForFunction(() => document.querySelectorAll('.mb-photo.is-pc canvas').length >= 3, null, { timeout: 10000 }).then(() => true, () => false);
      ok(ready, `${T} 3 张卡片都已启用粒子 canvas`);
      const phase = (i) => p.evaluate((k) => document.querySelectorAll('.mb-photo')[k]?.dataset.pcPhase ?? 'idle', i);
      const waitPhase = (i, want) => p.waitForFunction(([k, w]) => (document.querySelectorAll('.mb-photo')[k]?.dataset.pcPhase ?? 'idle') === w, [i, want], { timeout: 4000 }).then(() => true, () => false);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${BROWSER}-${width}-${scheme}-idle.png` });
      const link = p.locator('.mb-cards--photo .ck-card__a').first();
      if (width >= 500) await link.hover();
      else await link.focus();
      ok(await waitPhase(0, 'photo'), `${T} ${width >= 500 ? '悬停' : '键盘聚焦'} → 照片（${await phase(0)}）`);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${BROWSER}-${width}-${scheme}-photo.png` });
      await p.addScriptTag({ content: AXE });
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id}(${x.nodes.length})`));
      ok(v.length === 0, `${T} 照片态 axe: ${v.length ? v.join(' ;; ') : '0 issues'}`);
      if (width >= 500) await p.mouse.move(2, 2);
      else await link.evaluate((a) => a.blur());
      ok(await waitPhase(0, 'idle'), `${T} 离开 → 溶解回网点（${await phase(0)}）`);
      if (width < 500) {
        const before = p.url();
        const second = p.locator('.mb-cards--photo .ck-card__a').nth(1);
        const tapIt = async () => {
          await second.evaluate((a) => a.querySelector('.mb-photo')?.scrollIntoView({ block: 'center' }));
          const b = await second.locator('.mb-photo').boundingBox();
          await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        };
        await tapIt();
        ok((await waitPhase(1, 'photo')) && p.url() === before, `${T} 触屏第一次点按只显出照片、不跳转`);
        await tapIt();
        const went = await p.waitForFunction(() => /\/members\/[a-z0-9-]+\/$/.test(location.pathname), null, { timeout: 5000 }).then(() => true, () => false);
        ok(went, `${T} 第二次点按进入成员主页（${p.url().replace(ROOT, '/')}）`);
      }
      ok(errs.length === 0, `${T} no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
      await mc.close();
    } catch (e) {
      ok(false, `${T}: ${String(e).split('\n')[0]}`);
    }
  }
}
// L113 / v1.113.0 作品展示：唱片箱能放（播放中 axe 0）、两个 3D 世界能打开（没有 WebGL2 的引擎要给出文字提示）、换视角、拨时间、整屏进出。
if (routes.includes('opensource/')) {
  const SHOTS = process.env.E2E_SHOTS;
  for (const [width, scheme] of VIEWPORTS) {
    const T = `[${BROWSER} ${width} ${scheme}] /opensource/ 作品展示`;
    try {
      const c = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, deviceScaleFactor: width < 500 ? 2 : 1, locale: 'zh-CN', colorScheme: scheme, serviceWorkers: 'block', reducedMotion: 'no-preference', hasTouch: width < 500 });
      const p = await c.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(String(e)));
      const shot = (n, target) => (SHOTS ? (target ?? p).screenshot({ path: `${SHOTS}/show-${BROWSER}-${width}-${n}.png` }).catch((e) => console.log('shot', n, String(e).split('\n')[0])) : null);
      await p.goto(ROOT + 'opensource/', { waitUntil: 'load', timeout: 30000 });
      ok(await p.waitForSelector('.show-wrap.is-live .rc__rack button', { timeout: 15000 }).then(() => true, () => false), `${T} 交互已加载`);
      await p.waitForTimeout(600);
      await shot('0-top');
      const rc = p.locator('.rc');
      await rc.scrollIntoViewIfNeeded();
      const heights = await p.evaluate(() => ({ rc: document.querySelector('.rc').getBoundingClientRect().height, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      console.log(`INFO ${T} 唱片箱高 ${heights.rc}`);
      ok(heights.over <= 1, `${T} 交互加载后无横向溢出（${heights.over}px）`);
      await p.locator('.rc__rack button').nth(1).click();
      await p.waitForTimeout(4200);
      const play = await p.evaluate(() => ({ on: document.querySelector('.rc').classList.contains('is-on'), out: document.querySelector('.rc').classList.contains('is-out'), t: document.querySelector('.rc__t').textContent, title: document.querySelector('.rc__title').textContent }));
      // 没有声卡的机器上 AudioContext 的时钟可能不走，所以只要求进入播放状态
      ok(play.on && play.out && play.title === 'Tangerine Static', `${T} 换一张唱片并播放（${JSON.stringify(play)}）`);
      await shot('1-record', rc);
      await p.addScriptTag({ content: AXE });
      const v = await p.evaluate(async () => (await window.axe.run(document.querySelector('#showcase'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id}(${x.nodes.length}) ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
      ok(v.length === 0, `${T} 播放时 axe: ${v.length ? v.join(' ;; ') : '0 issues'}`);
      await p.locator('.rc__b--play').click();
      for (const id of ['villa', 'yukimi']) {
        const w = p.locator(`#show-${id}`);
        await w.locator('.w3__go').click();
        const t0 = Date.now();
        const st = await p.waitForFunction((k) => { const el = document.querySelector(`#show-${k} .w3`); return el.classList.contains('is-3d') ? '3d' : /打不开 3D|没加载出来/.test(el.querySelector('.w3__msg').textContent) ? el.querySelector('.w3__msg').textContent : null; }, id, { timeout: 90000 }).then((h) => h.jsonValue(), () => '超时');
        const gl2 = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
        ok(st === '3d' || (!gl2 && st !== '超时'), `${T} ${id} 3D：${st}（WebGL2 ${gl2}，${Date.now() - t0}ms）`);
        if (st !== '3d') continue;
        await p.waitForTimeout(1200);
        await shot(`2-${id}`, w);
        // 软件渲染很慢，只在 Chromium 里走完整流程
        if (BROWSER !== 'chromium') continue;
        const views = w.locator('.w3__views button');
        await views.nth(1).click();
        await w.locator('.w3__time input').evaluate((i) => { i.value = '100'; i.dispatchEvent(new Event('input', { bubbles: true })); });
        await p.waitForTimeout(2500);
        ok((await views.nth(1).getAttribute('aria-pressed')) === 'true', `${T} ${id} 换视角`);
        await shot(`3-${id}-night`, w.locator('.w3'));
        await w.locator('.w3__full').click();
        await p.waitForTimeout(1500);
        const box = await p.locator('dialog.w3-full .w3__gl').boundingBox();
        ok(!!box && Math.round(box.width) === width, `${T} ${id} 整屏（${box?.width}×${box?.height}）`);
        await shot(`4-${id}-full`);
        await p.keyboard.press('Escape');
        await p.waitForTimeout(400);
        ok(await p.evaluate((k) => !document.querySelector('dialog.w3-full') && !!document.querySelector(`#show-${k} .w3__gl`), id), `${T} ${id} Esc 退出整屏，画面还在`);
      }
      const seg = p.locator('#show-villa .seg button').nth(1);
      await seg.click();
      await p.waitForTimeout(1500);
      await shot('5-villa-shots', p.locator('#show-villa .show__shots'));
      await p.locator('#show-wendao').scrollIntoViewIfNeeded();
      await shot('6-wendao');
      await p.locator('.js-lab3d').scrollIntoViewIfNeeded();
      const mini = await p.waitForSelector('.js-lab3d canvas', { timeout: 10000 }).then(() => true, () => false);
      ok(mini, `${T} 3D 小场景已画出`);
      await p.waitForTimeout(700);
      await shot('7-lab3d', p.locator('.lab__card--3d'));
      ok(errs.length === 0, `${T} no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
      console.log(`INFO ${T} 用时到 ${Math.round((Date.now() - clock) / 1000)}s`);
      await c.close();
    } catch (e) {
      ok(false, `${T}: ${String(e).split('\n')[0]}`);
    }
  }
}
await browser.close();
srv?.close();
const fails = results.filter((x) => x.startsWith('FAIL'));
console.log(results.join('\n'));
console.log(`${BROWSER}: ${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
