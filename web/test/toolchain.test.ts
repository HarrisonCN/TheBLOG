/**
 * 1.62：工具链。浏览器验收用的 Playwright 曾钉在 1.47.2，它在 Ubuntu 26.04 上装不了 webkit 依赖，
 * CI 的 browser 任务只好固定在 ubuntu-24.04（2026-11-09 hotfix）。升级后回到 ubuntu-latest，
 * 并守住：Playwright 不低于 1.65（官方支持 Ubuntu 26.04 的版本），axe-core 明确钉版本。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ci = readFileSync(join(__dirname, '../../.github/workflows/ci.yml'), 'utf8').replace(/\r\n/g, '\n');
const browserJob = ci.slice(ci.indexOf('\n  browser:'));
const semver = (v: string) => v.split('.').map(Number) as [number, number, number];
const atLeast = (v: string, min: string) => {
  const [a, b] = [semver(v), semver(min)];
  for (let i = 0; i < 3; i++) if (a[i]! !== b[i]!) return a[i]! > b[i]!;
  return true;
};

describe('CI 工具链（1.62）', () => {
  it('browser 任务跑在 ubuntu-latest，不再固定旧的 Ubuntu', () => {
    expect(browserJob).toMatch(/\n {4}runs-on: ubuntu-latest\n/);
    expect(browserJob).not.toMatch(/runs-on: ubuntu-2\d\.04/);
  });

  it('Playwright ≥ 1.65、axe-core 钉精确版本（两者都不进锁文件，靠这里固定）', () => {
    const pw = /playwright@(\d+\.\d+\.\d+)/.exec(browserJob)?.[1];
    const axe = /axe-core@(\d+\.\d+\.\d+)/.exec(browserJob)?.[1];
    expect(pw, 'playwright 版本').toBeDefined();
    expect(atLeast(pw!, '1.65.0'), `playwright ${pw}`).toBe(true);
    expect(axe, 'axe-core 版本').toMatch(/^\d+\.\d+\.\d+$/);
  });
});
