/**
 * 作品展示（1.113）· 能放歌的唱片箱：取自 Record Player 的「唱片箱」房间。
 * 点封面 → 唱片从封套里滑出来、转起来、亮起一盏暖灯，曲子现场合成，歌词跟着走；左右拖封面换一张。
 */
import { icon } from './icons';
import { escapeHtml as e } from './markdown';
import { ALBUMS } from './record-data';
import { duration, Synth, trackParams } from './record-synth';

export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const LINES = 8;
/** 这一刻唱到哪一句：每首 8 句，第几首就从歌词的第几段开始（和播放器里一样）；前奏和尾奏没有词 */
export function lyricAt(lyrics: readonly string[], track: number, pos: number, dur: number): string {
  const intro = Math.min(6, dur * 0.06);
  const i = Math.floor((pos - intro) / ((dur - intro - 4) / LINES));
  return i < 0 || i >= LINES ? '' : lyrics[(track * 3 + i) % lyrics.length]!;
}

export function mountCrate(host: HTMLElement): void {
  const base = host.dataset.base!;
  const stage = host.querySelector<HTMLElement>('.rc__stage')!;
  const cover = stage.querySelector<HTMLImageElement>('.rc__cover')!;
  const disc = stage.querySelector<HTMLImageElement>('.rc__disc')!;
  const sleeve = stage.querySelector<HTMLElement>('.rc__sleeve')!;
  const ui = document.createElement('div');
  ui.className = 'rc__ui';
  ui.innerHTML = `<div class="rc__now"><p class="rc__title" aria-live="polite"></p><p class="rc__by"></p><ol class="rc__tracks"></ol></div>
<p class="rc__lyric" aria-hidden="true"></p>
<div class="rc__ctl"><button type="button" class="rc__b" data-a="prev" aria-label="上一首">${icon('skipBack')}</button><button type="button" class="rc__b rc__b--play" data-a="play" aria-label="播放">${icon('playTri')}</button><button type="button" class="rc__b" data-a="next" aria-label="下一首">${icon('skipForward')}</button><span class="rc__t">0:00</span><input class="rc__seek" type="range" min="0" max="1000" value="0" aria-label="播放进度"><span class="rc__t rc__d"></span></div>
<div class="rc__rack" role="group" aria-label="选一张唱片">${ALBUMS.map((a, i) => `<button type="button" data-i="${i}" aria-label="${e(a.title)}，${e(a.artist)}"><img src="${base}c${i}.webp" alt="" width="440" height="440" loading="lazy" decoding="async"></button>`).join('')}</div>`;
  host.append(ui);
  const q = <T extends HTMLElement>(s: string) => ui.querySelector<T>(s)!;
  const [title, by, tracks, lyric, seek, dEl, rack, playB] = [q('.rc__title'), q('.rc__by'), q('.rc__tracks'), q('.rc__lyric'), q<HTMLInputElement>('.rc__seek'), q('.rc__d'), q('.rc__rack'), q('.rc__b--play')];
  const tEl = q('.rc__t');

  let al = 0;
  let tr = 0;
  let dur = 1;
  let raf = 0;
  let swap = 0;
  let seeking = false;
  const synth = new Synth(() => step(1));

  const params = () => trackParams(ALBUMS[al]!, al, tr);
  const paint = () => {
    const on = synth.playing;
    host.classList.toggle('is-on', on);
    playB.innerHTML = icon(on ? 'pause' : 'playTri');
    playB.setAttribute('aria-label', on ? '暂停' : '播放');
    tracks.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === tr)));
  };
  const time = () => {
    const p = synth.position();
    tEl.textContent = mmss(p);
    if (!seeking) {
      seek.value = String(Math.round((p / dur) * 1000));
      seek.style.setProperty('--p', `${(p / dur) * 100}%`);
    }
    const line = synth.playing ? lyricAt(ALBUMS[al]!.lyrics, tr, p, dur) : '';
    if (lyric.textContent !== line) {
      lyric.textContent = line;
      lyric.classList.remove('is-in');
      void lyric.offsetWidth;
      if (line) lyric.classList.add('is-in');
    }
  };
  const loop = () => {
    raf = 0;
    // 换页之后这块界面已经不在了：把声音也停掉
    if (!host.isConnected) return synth.close();
    time();
    if (synth.playing) raf = requestAnimationFrame(loop);
  };
  /** 标签页在后台时 rAF 不跑，所以换页的检查另外挂一个慢定时器 */
  const guard = window.setInterval(() => {
    if (host.isConnected) return;
    clearInterval(guard);
    synth.close();
  }, 1000);
  const start = () => {
    // 站里的音乐小部件正在放的话让它先停
    document.querySelectorAll('audio').forEach((x) => x.pause());
    synth.play();
    paint();
    if (!raf) raf = requestAnimationFrame(loop);
  };
  const track = (i: number, play: boolean) => {
    tr = i;
    const p = params();
    synth.load(p);
    dur = duration(p);
    dEl.textContent = mmss(dur);
    time();
    if (play) start();
    else paint();
  };
  const album = (i: number, play: boolean, first = false) => {
    al = (i + ALBUMS.length) % ALBUMS.length;
    const a = ALBUMS[al]!;
    title.textContent = a.title;
    by.textContent = `${a.artist} · ${a.en === a.title ? '' : `${a.en} · `}${a.year}`;
    tracks.innerHTML = a.tracks.map((t, k) => `<li><button type="button" data-t="${k}"><span>${k + 1}</span>${e(t)}</button></li>`).join('');
    host.style.setProperty('--tint', a.tint);
    rack.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === al)));
    const r = rack.children[al] as HTMLElement;
    if (!first) rack.scrollTo({ left: r.offsetLeft - (rack.clientWidth - r.clientWidth) / 2, behavior: 'smooth' });
    clearTimeout(swap);
    synth.pause();
    if (first) return track(0, false);
    // 先把唱片收回封套，再换封面，再滑出来
    host.classList.remove('is-out');
    track(0, play);
    swap = window.setTimeout(() => {
      cover.src = `${base}c${al}.webp`;
      cover.alt = `专辑封面：${a.title}`;
      disc.src = `${base}v${al}.webp`;
      const go = () => synth.playing && host.classList.add('is-out');
      disc.decode().then(go, go);
    }, 260);
  };
  const step = (d: number) => {
    const n = tr + d;
    if (n >= ALBUMS[al]!.tracks.length) album(al + 1, true);
    else if (n < 0) album(al - 1, synth.playing);
    else track(n, true);
  };
  const toggle = () => {
    if (synth.playing) {
      synth.pause();
      paint();
      time();
    } else {
      host.classList.add('is-out');
      start();
    }
  };

  ui.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.t) {
      host.classList.add('is-out');
      track(Number(b.dataset.t), true);
    } else if (b.dataset.i) {
      if (Number(b.dataset.i) === al) toggle();
      else album(Number(b.dataset.i), true);
    } else if (b.dataset.a === 'play') toggle();
    else {
      host.classList.add('is-out');
      step(b.dataset.a === 'next' ? 1 : -1);
    }
  });
  seek.addEventListener('input', () => {
    seeking = true;
    seek.style.setProperty('--p', `${Number(seek.value) / 10}%`);
    tEl.textContent = mmss((Number(seek.value) / 1000) * dur);
  });
  seek.addEventListener('change', () => {
    seeking = false;
    synth.seek((Number(seek.value) / 1000) * dur);
    time();
    if (synth.playing && !raf) raf = requestAnimationFrame(loop);
  });

  // 拖封面：跟着手指倾斜，过线换一张，没过线弹回去；没拖动就算点一下
  let sx = 0;
  let dx = 0;
  let id = -1;
  stage.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    id = ev.pointerId;
    sx = ev.clientX;
    dx = 0;
    stage.setPointerCapture(id);
    sleeve.style.transition = 'none';
  });
  stage.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== id) return;
    dx = ev.clientX - sx;
    sleeve.style.transform = `translateX(${dx * 0.45}px) rotateY(${Math.max(-28, Math.min(28, dx * 0.09))}deg)`;
  });
  const up = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    id = -1;
    sleeve.style.transition = '';
    sleeve.style.transform = '';
    if (ev.type === 'pointercancel') return;
    if (Math.abs(dx) > 60) album(al + (dx < 0 ? 1 : -1), synth.playing);
    else if (Math.abs(dx) < 6) toggle();
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);

  album(0, false, true);
}
