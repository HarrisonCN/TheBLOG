/**
 * 1.113 作品展示：页面内容、模型文件的解码、相机、唱片机的曲子和歌词（纯函数部分）。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { aim, clamp, decodeModel, forward, fovFor, WORLDS } from '../src/model3d';
import { lyricAt, mmss } from '../src/record-crate';
import { ALBUMS } from '../src/record-data';
import { chordNotes, duration, rng, trackParams } from '../src/record-synth';
import { showcase } from '../src/showcase-view';

const pub = join(__dirname, '../public');
const src = (f: string) => readFileSync(join(__dirname, '../src', f), 'utf8');

describe('作品展示：页面', () => {
  const html = showcase();
  it('四件作品都在，按真实状态写', () => {
    for (const s of ['id="showcase"', '唱片机 Record Player', '悬崖海景庄园', '雪見の湯', '问道残卷']) expect(html).toContain(s);
    expect(html.match(/还没在 Unity 和 VRChat 里跑过/g)).toHaveLength(2);
    expect(html).toContain('还没有能公开的画面');
    expect(html).not.toContain('摄影');
  });
  it('用到的图片和模型都在 public/ 里，图片有替代文字、懒加载', () => {
    const files = [...html.matchAll(/(?:src|data-alt-src|data-src)="([^"]+)"/g)].map((m) => m[1]!.replace(/^.*?(?=\/(?:img|models)\/)/, ''));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) expect(existsSync(join(pub, f)), f).toBe(true);
    for (let i = 0; i < ALBUMS.length; i++) for (const k of ['c', 'v']) expect(existsSync(join(pub, `img/showcase/crate/${k}${i}.webp`))).toBe(true);
    for (const tag of html.match(/<img[^>]*>/g)!) {
      expect(tag).toContain('loading="lazy"');
      expect(tag).toMatch(/alt="/);
    }
  });
  it('日落 / 夜晚开关只给大部分图都有夜晚版的画廊', () => {
    const lists = html.match(/<ul class="show__shots"[\s\S]*?<\/ul>/g)!;
    expect(lists.map((l) => (l.match(/data-alt-src/g) ?? []).length)).toEqual([0, 4, 0]);
  });
  it('首屏只带静态 HTML：交互、合成器和 3D 都按需加载', () => {
    expect(src('showcase-view.ts')).not.toMatch(/from '\.\/(showcase-client|record-|model3d)/);
    expect(src('mo18.ts')).toMatch(/import\('\.\/showcase-client'\)/);
    expect(src('showcase-client.ts')).toMatch(/import type \{ Viewer \} from '\.\/model3d'/);
    expect(src('showcase-client.ts')).toMatch(/await import\('\.\/model3d'\)/);
  });
});

describe('作品展示：3D 世界', () => {
  it.each(['villa', 'yukimi'] as const)('%s 的模型文件能解开，大小和代码里写的一致', (name) => {
    const f = join(pub, 'models', WORLDS[name].file);
    expect(statSync(f).size).toBe(WORLDS[name].bytes);
    expect(statSync(f).size).toBeLessThan(2.5 * 1024 * 1024);
    const raw = gunzipSync(readFileSync(f));
    const chunks = decodeModel(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
    expect(chunks.map((c) => c.kind)).toEqual(name === 'villa' ? [0, 1, 2] : [0, 1, 2, 3]);
    const tris = chunks.reduce((n, c) => n + c.index.length / 3, 0);
    expect(tris).toBeGreaterThan(150_000);
    for (const c of chunks) {
      let top = -1;
      for (const i of c.index) if (i > top) top = i;
      expect(top).toBe(c.nv - 1);
      // 位置被量化到包围盒里：每个轴都碰得到两头
      const pos = new Uint16Array(c.verts);
      for (let j = 0; j < 3; j++) {
        let lo = 65535;
        let hi = 0;
        for (let i = 0; i < c.nv; i++) {
          lo = Math.min(lo, pos[i * 8 + j]!);
          hi = Math.max(hi, pos[i * 8 + j]!);
        }
        expect([lo, hi]).toEqual([0, 65535]);
      }
    }
  });
  it('坏文件会报错，不会画出乱七八糟的东西', () => {
    expect(() => decodeModel(new ArrayBuffer(4))).toThrow('M3D1');
    const b = new ArrayBuffer(60);
    const d = new DataView(b);
    d.setUint32(0, 0x4d334431, false);
    d.setUint32(4, 1, true);
    d.setUint32(12, 999, true);
    expect(() => decodeModel(b)).toThrow('不完整');
  });
  it('相机：从站位和目标算出的方向能指回目标；窄屏视角更宽', () => {
    for (const w of Object.values(WORLDS))
      for (const v of w.views) {
        const a = aim(v.eye, v.at);
        const f = forward(a.yaw, a.pitch);
        for (let i = 0; i < 3; i++) expect(v.eye[i]! + f[i]! * a.dist).toBeCloseTo(v.at[i]!, 4);
      }
    expect(fovFor(60, 16 / 9)).toBeCloseTo(Math.PI / 3);
    expect(fovFor(60, 1)).toBeGreaterThan(fovFor(60, 16 / 9));
    expect(fovFor(60, 0.46)).toBeLessThan(2.2);
    expect(clamp(5, 0, 1)).toBe(1);
  });
});

describe('作品展示：唱片机', () => {
  it('12 张示例唱片，每张 4 首、12 句词', () => {
    expect(ALBUMS).toHaveLength(12);
    for (const a of ALBUMS) {
      expect(a.tracks).toHaveLength(4);
      expect(a.lyrics).toHaveLength(12);
      expect(a.tint).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('同一首歌每次生成的参数一样，不同的歌不一样', () => {
    expect(rng(97)()).toBe(rng(97)());
    const p = trackParams(ALBUMS[0]!, 0, 0);
    expect(trackParams(ALBUMS[0]!, 0, 0)).toEqual(p);
    expect(trackParams(ALBUMS[0]!, 0, 1)).not.toEqual(p);
    expect(Math.abs(p.bpm - ALBUMS[0]!.bpm)).toBeLessThanOrEqual(5);
    expect(duration(p)).toBeGreaterThan(60);
    expect(duration(p)).toBeLessThan(120);
  });
  it('和弦音都在音阶里、从低到高', () => {
    ALBUMS.forEach((a, i) => {
      const p = trackParams(a, i, 2);
      for (let bar = 0; bar < 4; bar++) {
        const n = chordNotes(p, bar);
        expect(n).toEqual([...n].sort((x, y) => x - y));
        for (const m of n) expect(p.sc).toContain((((m - p.root) % 12) + 12) % 12);
      }
    });
  });
  it('歌词：前奏和尾奏没有词，每首从不同的地方开始', () => {
    const L = ALBUMS[0]!.lyrics;
    expect(lyricAt(L, 0, 0, 80)).toBe('');
    expect(lyricAt(L, 0, 6, 80)).toBe(L[0]);
    expect(lyricAt(L, 1, 6, 80)).toBe(L[3]);
    expect(lyricAt(L, 3, 75, 80)).toBe(L[(9 + 7) % 12]);
    expect(lyricAt(L, 0, 79.5, 80)).toBe('');
    expect(mmss(75.9)).toBe('1:15');
  });
});
