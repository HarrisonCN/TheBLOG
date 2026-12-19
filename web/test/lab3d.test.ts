/**
 * 能玩的演示（2026-12）：3D 小场景的几何与投影（纯函数部分）。
 */
import { describe, expect, it } from 'vitest';
import { buildScene, ORBITS, project, view, type Cam } from '../src/lab3d';
import { labBand } from '../src/sections-view';

const cam: Cam = { yaw: 0, pitch: 0, dist: 7, f: 400, cx: 200, cy: 150 };

describe('3D 小场景', () => {
  it('场景：主岛 + 亭子 + 三座小浮岛，每块都是有效三角形', () => {
    const faces = buildScene();
    expect(faces.length).toBeGreaterThan(200);
    expect(faces.length).toBeLessThan(1200);
    expect(new Set(faces.map((f) => f.o))).toEqual(new Set([0, 1, 2, 3]));
    expect(ORBITS).toHaveLength(3);
    for (const f of faces) for (const p of f.v) for (const x of p) expect(Number.isFinite(x)).toBe(true);
  });
  it('每次生成的场景完全一样（固定种子）', () => {
    expect(JSON.stringify(buildScene())).toBe(JSON.stringify(buildScene()));
  });
  it('主岛顶面朝上（背面剔除不会把山顶剔掉）', () => {
    // 顶面是以岛心 (0, 0.0375, 0) 为顶点的一圈扇形
    const top = buildScene().filter((f) => f.o === 0 && f.v.some((p) => p[0] === 0 && p[2] === 0 && Math.abs(p[1] - 0.0375) < 1e-9));
    expect(top.length).toBeGreaterThan(5);
    for (const { v: [a, b, c] } of top) {
      const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      expect(ny).toBeGreaterThan(0);
    }
  });
  it('投影：原点落在画面中心，近大远小', () => {
    const o = project(view([0, 0, 0], cam), cam);
    expect(o[0]).toBeCloseTo(200);
    expect(o[1]).toBeCloseTo(150);
    const near = project(view([1, 0, 2], cam), cam);
    const far = project(view([1, 0, -2], cam), cam);
    expect(near[0] - 200).toBeGreaterThan(far[0] - 200);
    expect(near[2]).toBeLessThan(far[2]);
  });
  it('试玩区：三块演示都在，3D 有文字说明，动效关掉时有提示', () => {
    const html = labBand();
    expect(html).toContain('id="lab"');
    for (const s of ['<mo-jelly-switch', '<mo-agent-run', 'js-lab3d', 'lab__still', 'Motionary 18', 'Sigilrail']) expect(html).toContain(s);
    expect(html).toMatch(/role="img" aria-label="3D 小场景/);
    expect(html).not.toContain('摄影');
  });
});
