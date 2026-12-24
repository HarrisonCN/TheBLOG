// Opens the published page in a real browser, checks that the globe is drawn without errors.
import { chromium, devices } from 'playwright';
const URL_ = 'https://xmas.sigilrail.shop/';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const day = (h) => new Date(2026, 11, h[0], h[1], 0, 5).getTime();
const jobs = [
  ['desktop-now', { viewport: { width: 1100, height: 640 }, locale: 'zh-CN' }, 0, false, 8],
  ['iphone-now', { ...devices['iPhone 14'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: 'zh-CN' }, 0, false, 8],
  ['iphone-xmas', { ...devices['iPhone 14'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: 'zh-CN' }, day([25, 9]), true, 150],
];
let bad = 0; // Cloudflare adds its visitor counter to pages on this domain; the page's own rules block it, which is fine
await Promise.all(jobs.map(async ([name, opt, at, go, secs]) => {
  const ctx = await b.newContext(opt), p = await ctx.newPage(), errs = [];
  if (at) await p.addInitScript((off) => { const D = Date; const N = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; globalThis.Date = N; }, at - Date.now());
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && !/cloudflareinsights/.test(m.text()) && errs.push(m.text()));
  await p.goto(URL_, { waitUntil: 'load' });
  const drawn = await p.waitForFunction(() => document.getElementById('c').classList.contains('on'), null, { timeout: 120000 }).then(() => true, () => false);
  await p.waitForTimeout(6000);
  if (go) await p.locator('#go').click({ force: true, timeout: 60000 }).catch((e) => errs.push('go: ' + String(e).slice(0, 200)));
  const info = () => p.evaluate(() => ({ phase: window.__globe?.phase, fps: window.__globe?.fps, buf: window.__globe?.buffer, gpu: window.__globe?.gpu, flat: document.documentElement.classList.contains('flat'), h1: document.getElementById('t1').textContent }));
  const t0 = Date.now(); let i = await info(); while (Date.now() - t0 < secs * 1000 && i.phase !== 'done') { await p.waitForTimeout(3000); i = await info(); }
  while (Date.now() - t0 < secs * 1000) { await p.waitForTimeout(5000); const i = await info(); if (i.phase !== last || Date.now() - t0 > secs * 1000 - 6000) { last = i.phase; await p.screenshot({ path: `shots/${name}-${n++}-${i.phase}.png`, timeout: 60000 }).catch(() => {}); } if (i.phase === 'done' && n > 1) { await p.waitForTimeout(9000); await p.screenshot({ path: `shots/${name}-end.png`, timeout: 60000 }).catch(() => {}); break; } }
  console.log(name, JSON.stringify({ drawn, ...i, errs: errs.slice(0, 5) }));
  if (!drawn || i.flat || (go && i.phase !== 'done') || errs.length) bad++;
  await ctx.close();
}));
await b.close(); process.exit(bad ? 1 : 0);
