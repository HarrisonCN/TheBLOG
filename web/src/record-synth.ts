/**
 * 作品展示（1.113）· 唱片机的合成器：把 Record Player 1.12 里的那套搬成 TypeScript。
 * 每首曲子由种子决定和弦走向、琶音、低音和速度，用 Web Audio 现场合成，不下载任何音频文件。
 * trackParams / chordNotes 是纯函数，导出给单元测试。
 */
import type { Album } from './record-data';

export const BARS = 32;
export const STEPS = BARS * 16;
const SCALES: Record<Album['scale'], number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
export interface Params {
  bpm: number;
  root: number;
  sc: number[];
  prog: number[];
  arpPat: number[];
  arpRate: number;
  bright: number;
  bassPat: number[];
  swing: number;
  wave: OscillatorType;
}
const PROGS = [
  [0, 5, 3, 4],
  [0, 3, 4, 3],
  [5, 3, 0, 4],
  [0, 4, 5, 3],
  [0, 2, 5, 4],
  [3, 4, 0, 0],
];
const ARPS = [
  [0, 1, 2, 1],
  [0, 2, 1, 2],
  [0, 1, 2, 3],
  [2, 1, 0, 1],
];
/** album：第几张（0 起），track：第几首（0 起） */
export function trackParams(a: Pick<Album, 'bpm' | 'root' | 'scale'>, album: number, track: number): Params {
  const r = rng((album + 1) * 97 + track * 13);
  return {
    bpm: a.bpm + Math.floor(r() * 10 - 5),
    root: a.root,
    sc: SCALES[a.scale],
    prog: PROGS[Math.floor(r() * PROGS.length)]!,
    arpPat: ARPS[Math.floor(r() * 4)]!,
    arpRate: r() < 0.5 ? 2 : 1,
    bright: 600 + r() * 1400,
    bassPat: [0, 3, 6, 8, 10, 14].filter(() => r() < 0.6).concat([0]),
    swing: r() * 0.08,
    wave: r() < 0.5 ? 'triangle' : 'square',
  };
}
export const duration = (p: Params): number => (STEPS * 60) / p.bpm / 4;
export function chordNotes(p: Params, bar: number): number[] {
  const deg = p.prog[bar % 4]!;
  return [0, 2, 4, 6].map((k) => p.root + p.sc[(deg + k) % 7]! + 12 * Math.floor((deg + k) / 7));
}
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Synth {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private delay!: GainNode;
  private noise!: AudioBuffer;
  private crackle!: GainNode;
  private p: Params | null = null;
  private step = 0;
  private next = 0;
  private from = 0;
  private at = 0;
  private timer = 0;
  private over = 0;
  playing = false;
  constructor(private readonly ended: () => void) {}

  /** 只能在点击里调用（浏览器不允许自动出声） */
  private wake(): AudioContext {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = new GainNode(ctx, { gain: 0.62 });
    const comp = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 3 });
    this.master.connect(comp).connect(ctx.destination);
    const delay = new DelayNode(ctx, { delayTime: 0.33 });
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 });
    this.delay = new GainNode(ctx, { gain: 0.3 });
    this.delay.connect(delay).connect(lp).connect(new GainNode(ctx, { gain: 0.35 })).connect(delay);
    lp.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    // 唱片的沙沙声和偶尔的一声噼啪
    const dust = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = dust.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.05 + (Math.random() < 0.0004 ? (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.65) : 0);
    const src = new AudioBufferSourceNode(ctx, { buffer: dust, loop: true });
    this.crackle = new GainNode(ctx, { gain: 0 });
    src.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600, Q: 0.7 })).connect(this.crackle).connect(this.master);
    src.start();
    return ctx;
  }

  load(p: Params): void {
    this.halt();
    this.p = p;
    this.from = 0;
  }
  play(): void {
    if (!this.p) return;
    const ctx = this.wake();
    void ctx.resume();
    this.halt();
    const spb = 60 / this.p.bpm / 4;
    if (this.from >= duration(this.p) - 0.1) this.from = 0;
    this.step = Math.floor(this.from / spb);
    this.next = ctx.currentTime + 0.06;
    this.from = this.step * spb;
    this.at = this.next;
    this.playing = true;
    this.crackle.gain.setTargetAtTime(0.05, ctx.currentTime, 0.15);
    this.timer = window.setInterval(() => this.tick(), 25);
    this.tick();
  }
  pause(): void {
    if (!this.playing) return;
    this.from = this.position();
    this.halt();
  }
  private halt(): void {
    clearInterval(this.timer);
    clearTimeout(this.over);
    this.playing = false;
    if (this.ctx) this.crackle.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }
  seek(sec: number): void {
    const on = this.playing;
    this.halt();
    this.from = sec;
    if (on) this.play();
  }
  position(): number {
    if (!this.p || !this.ctx || !this.playing) return this.from;
    return Math.min(duration(this.p), Math.max(this.from, this.from + this.ctx.currentTime - this.at));
  }
  close(): void {
    this.halt();
    void this.ctx?.close();
    this.ctx = null;
  }

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.p) return;
    const spb = 60 / this.p.bpm / 4;
    // 标签页在后台时定时器会变慢，多排一点，免得断断续续
    const ahead = document.hidden ? 1.4 : 0.14;
    while (this.next < ctx.currentTime + ahead) {
      if (this.step >= STEPS) {
        this.halt();
        this.from = 0;
        this.over = window.setTimeout(this.ended, 500);
        return;
      }
      this.schedule(this.step, this.next);
      this.next += spb;
      this.step++;
    }
  }
  private voice(type: OscillatorType, freq: number, t: number, dur: number, vol: number, cut: number, send: boolean): void {
    const ctx = this.ctx!;
    const o = new OscillatorNode(ctx, { type, frequency: freq });
    const g = new GainNode(ctx, { gain: 0 });
    o.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut, Q: 2 })).connect(g).connect(this.master);
    if (send) g.connect(this.delay);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.setTargetAtTime(0, t + dur * 0.3, dur * 0.3);
    o.start(t);
    o.stop(t + dur * 2 + 0.3);
  }
  private pad(freq: number, t: number, dur: number, vol: number, cut: number): void {
    const ctx = this.ctx!;
    const f = new BiquadFilterNode(ctx, { type: 'lowpass' });
    const g = new GainNode(ctx, { gain: 0 });
    f.frequency.setValueAtTime(cut * 0.5, t);
    f.frequency.linearRampToValueAtTime(cut, t + dur * 0.5);
    f.connect(g).connect(this.master);
    g.connect(this.delay);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.setTargetAtTime(0, t + dur * 0.85, dur * 0.15);
    for (const detune of [-7, 7]) {
      const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: freq, detune });
      o.connect(f);
      o.start(t);
      o.stop(t + dur * 1.4);
    }
  }
  private kick(t: number, vol: number): void {
    const ctx = this.ctx!;
    const o = new OscillatorNode(ctx);
    const g = new GainNode(ctx);
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.4);
  }
  private hat(t: number, vol: number, hp: number, dur: number): void {
    const ctx = this.ctx!;
    const s = new AudioBufferSourceNode(ctx, { buffer: this.noise });
    const g = new GainNode(ctx);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: hp })).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }
  private schedule(step: number, t: number): void {
    const p = this.p!;
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const spb = 60 / p.bpm / 4;
    const ch = chordNotes(p, bar);
    const intro = bar < 4;
    const full = bar >= 12 && bar < 28;
    const outro = bar >= 28;
    const fo = outro ? 1 - ((step - 448) / 64) * 0.7 : 1;
    if (s === 0) for (const m of ch.slice(0, 3)) this.pad(mtof(m + 12), t, spb * 16, 0.045 * fo, p.bright * 1.4);
    if (!intro && p.bassPat.includes(s)) this.voice('triangle', mtof(ch[0]! - 12), t, spb * (s === 0 ? 4 : 2), 0.22 * fo, 900, false);
    if (!intro && s % p.arpRate === 0) {
      const k = p.arpPat[(s / p.arpRate) % p.arpPat.length]!;
      this.voice(p.wave, mtof(ch[k]! + 24), t + (s % 2 ? p.swing * spb * 4 : 0), spb * 1.5, 0.05 * fo, p.bright * 2.2, true);
    }
    if (full || (!outro && bar >= 8)) {
      if (s % 4 === 0) this.kick(t, 0.55 * fo);
      if (s % 4 === 2) this.hat(t, 0.06 * fo, 7000, 0.05);
      if (full && s % 8 === 4) this.hat(t, 0.12, 1800, 0.16);
    }
    if (outro && s % 4 === 0 && bar < 31) this.kick(t, 0.3 * fo);
  }
}
