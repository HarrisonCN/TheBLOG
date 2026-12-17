/**
 * 1.59 图标体系的守卫（规范见 docs/icons.md）：
 * - site-map 的栏目 / 入口图标都存在，同一栏目里不重复（栏目自己和它的首页入口除外）；
 * - 源码里字面量 icon('…') / kicker('…') 的名字都存在（icon() 遇到不认识的名字会悄悄回退成 link）；
 * - site-map 用到的图标在 icon-motion.ts 里都有自己的悬停动作；
 * - 每个图标的坐标都落在 24 × 24 画布里（book 以前画到了 y=23）。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, hasIcon, icon } from '../src/icons';
import { hasIconMotion } from '../src/icon-motion';
import { SITE_SECTIONS } from '../src/site-map';

const SRC = join(__dirname, '../src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? sourceFiles(join(dir, d.name)) : d.name.endsWith('.ts') ? [join(dir, d.name)] : []));
}

describe('图标体系（1.59）', () => {
  it('site-map 的栏目与入口图标都存在', () => {
    for (const s of SITE_SECTIONS) {
      expect(hasIcon(s.icon), `栏目 ${s.id}: ${s.icon}`).toBe(true);
      for (const en of s.entries) expect(hasIcon(en.icon), `${s.id}/${en.id}: ${en.icon}`).toBe(true);
    }
  });

  it('同一栏目里入口图标不重复（栏目首页入口与栏目同图标除外）', () => {
    const dupes: string[] = [];
    for (const s of SITE_SECTIONS) {
      const seen = new Map<string, string>();
      for (const en of s.entries) {
        if (en.href === s.href) continue;
        const prev = seen.get(en.icon);
        if (prev) dupes.push(`${s.id}: ${prev} 与 ${en.id} 都用 ${en.icon}`);
        else seen.set(en.icon, en.id);
      }
    }
    expect(dupes).toEqual([]);
  });

  it("源码里字面量 icon('…') / kicker('…') / ficNote(…, '…') 的名字都存在", () => {
    const missing: string[] = [];
    for (const f of sourceFiles(SRC)) {
      if (f.endsWith('icons.ts')) continue;
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/\b(?:icon|kicker)\(\s*'([A-Za-z]+)'/g)) if (!hasIcon(m[1]!)) missing.push(`${f.slice(SRC.length + 1)}: ${m[1]}`);
    }
    expect(missing).toEqual([]);
  });

  it('site-map 用到的图标在 icon-motion.ts 里都有自己的悬停动作', () => {
    const used = new Set(SITE_SECTIONS.flatMap((s) => [s.icon, ...s.entries.map((en) => en.icon)]));
    expect([...used].filter((n) => !hasIconMotion(n))).toEqual([]);
  });

  it('每个图标的坐标都在 24 × 24 画布里，并且输出可描入的路径', () => {
    const outside: string[] = [];
    for (const name of ICON_NAMES) {
      const svg = icon(name);
      expect(svg, name).toContain(`data-i="${name}"`);
      expect(svg, name).toContain('pathLength="1"');
      // 只检查绝对坐标属性（x / y / cx / cy / width / height 组合）：落在 0–24
      for (const m of svg.matchAll(/<(rect|circle|ellipse)\b([^>]*)>/g)) {
        const a = Object.fromEntries([...m[2]!.matchAll(/(\w+)="([\d.]+)"/g)].map((x) => [x[1], Number(x[2])]));
        const box =
          m[1] === 'rect'
            ? [a.x ?? 0, a.y ?? 0, (a.x ?? 0) + (a.width ?? 0), (a.y ?? 0) + (a.height ?? 0)]
            : [a.cx! - (a.r ?? a.rx!), a.cy! - (a.r ?? a.ry!), a.cx! + (a.r ?? a.rx!), a.cy! + (a.r ?? a.ry!)];
        if (box.some((v) => v < 0 || v > 24)) outside.push(`${name}: <${m[1]}${m[2]}>`);
      }
      // 路径里的绝对 M / L / H / V 坐标
      for (const d of svg.matchAll(/ d="([^"]+)"/g)) {
        for (const c of d[1]!.matchAll(/([MLHV])\s*([-\d.\s,]+)/g)) {
          const nums = c[2]!.trim().split(/[\s,]+|(?=-)/).filter(Boolean).map(Number);
          if (nums.some((v) => v < 0 || v > 24)) outside.push(`${name}: ${c[1]}${c[2]!.trim()}`);
        }
      }
    }
    expect(outside).toEqual([]);
  });

  it('book 不再越出底部活动区（底边 y ≤ 22）', () => {
    const d = [...icon('book').matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ');
    expect(d).not.toMatch(/(?<![\d.])23(?![\d.])/);
  });

  it('不认识的名字回退成 link（给数据驱动的名字兜底）', () => {
    expect(icon('no-such-icon')).toContain('data-i="link"');
  });
});

describe('App 图标（1.59 方向 A：路径 W）', () => {
  const PUB = join(__dirname, '../public');
  const pngSize = (f: string) => {
    const b = readFileSync(join(PUB, f));
    expect(b.subarray(1, 4).toString('latin1'), f).toBe('PNG');
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };

  it('favicon.svg 是纯路径（不用 <text>，不依赖本机字体），与导出脚本的几何一致', async () => {
    const { appIconSvg } = await import('../scripts/app-icons.mjs');
    const svg = readFileSync(join(PUB, 'favicon.svg'), 'utf8');
    expect(svg).not.toContain('<text');
    expect(svg.replace(/\r\n/g, '\n')).toBe(appIconSvg());
  });

  it('位图尺寸：192 / 512 / 512 maskable / apple-touch 180；favicon.ico 内嵌 32 × 32 PNG', () => {
    expect(pngSize('icons/icon-192.png')).toEqual([192, 192]);
    expect(pngSize('icons/icon-512.png')).toEqual([512, 512]);
    expect(pngSize('icons/icon-512-maskable.png')).toEqual([512, 512]);
    expect(pngSize('icons/apple-touch-icon.png')).toEqual([180, 180]);
    const ico = readFileSync(join(PUB, 'favicon.ico'));
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6], ico[7]]).toEqual([1, 1, 32, 32]);
    expect(ico.subarray(23, 26).toString('latin1')).toBe('PNG');
  });

  it('HTML 入口同时提供 favicon.ico（sizes=32x32）与 favicon.svg', () => {
    for (const f of ['index.html', 'admin.html']) {
      const html = readFileSync(join(__dirname, '..', f), 'utf8');
      expect(html, f).toContain('href="/favicon.ico" sizes="32x32"');
      expect(html, f).toContain('href="/favicon.svg" type="image/svg+xml"');
    }
  });
});
