/**
 * 作品展示（1.113）：开源项目页最上面的四件作品。唱片机能放歌，两个 VRChat 世界能走进去看，仙侠游戏如实写进度。
 * 这里只有静态 HTML（没有 JS 也能看图、读字）；交互在 showcase-client.ts，快进入视口时才下载。
 */
import { escapeHtml as e } from './markdown';
import { icon } from './icons';
import { kicker, tile, url } from './render';

const pic = (name: string, alt: string, w: number, h: number, extra = '') => `<img src="${url(`/img/showcase/${name}.webp`)}" alt="${e(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async"${extra}>`;
/** [文件名, 说明, 夜晚那张的文件名] */
type Shot = [string, string, string?];
const shots = (label: string, list: Shot[], w: number, h: number) =>
  `<ul class="show__shots" tabindex="0" aria-label="${e(label)}">${list
    .map(([f, t, n]) => `<li><figure>${pic(f, t, w, h, n ? ` data-alt-src="${url(`/img/showcase/${n}.webp`)}"` : '')}<figcaption>${e(t)}</figcaption></figure></li>`)
    .join('')}</ul>`;
const facts = (list: string[]) => `<ul class="show__facts">${list.map((x) => `<li>${e(x)}</li>`).join('')}</ul>`;
const world = (id: string, file: string, poster: string, alt: string, w: number, h: number) =>
  `<div class="w3 js-world" data-world="${id}" data-src="${url(`/models/${file}`)}"><div class="w3__stage">${pic(poster, alt, w, h, ' class="w3__poster"')}</div></div>`;

export function showcase(): string {
  const work = (id: string, body: string) => tile('full', body, { cls: 'show', tag: 'article', attrs: `id="show-${id}" aria-labelledby="show-${id}-h"` });
  const head = (id: string, ic: string, k: string, t: string, d: string) => `<header class="show__head">${kicker(ic, k)}<h3 id="show-${id}-h">${t}</h3><p>${d}</p></header>`;
  return `<section class="bento show-wrap js-show" id="showcase" aria-labelledby="showcase-h">${tile(
    'full',
    `<h2 id="showcase-h">我在做的四件东西</h2><p class="muted">唱片机能直接放歌，两个 VRChat 世界能走进去转转。</p><nav class="show__nav" aria-label="作品">${[
      ['record', '唱片机'],
      ['villa', '悬崖海景庄园'],
      ['yukimi', '雪見の湯'],
      ['wendao', '问道残卷'],
    ]
      .map(([i, t]) => `<a class="chip" href="#show-${i}">${t}</a>`)
      .join('')}</nav>`,
    { cls: 'show-top' },
  )}${work(
    'record',
    `${head('record', 'music', '桌面应用 · Rust', '唱片机 Record Player', '把本地音乐变成一箱能翻的唱片：抽出来、放上去、听它转。下面是「唱片箱」房间的网页小样，点封面就放。')}
<div class="rc js-crate" data-base="${url('/img/showcase/crate/')}"><div class="rc__stage"><div class="rc__sleeve"><img class="rc__disc" src="${url('/img/showcase/crate/v0.webp')}" alt="" width="440" height="440" loading="lazy" decoding="async"><img class="rc__cover" src="${url('/img/showcase/crate/c0.webp')}" alt="专辑封面：旧城电台" width="440" height="440" loading="lazy" decoding="async"></div></div></div>
${facts(['2.0 正在用 Rust 重写，目前是预览版', '示例专辑和歌词是虚构的', '曲子由浏览器现场合成'])}
${shots('唱片机的截图', [['rp-shelf', '唱片盒'], ['rp-wall', '唱片墙'], ['rp-crate', '唱片箱'], ['rp-lyrics', '歌词页']], 1120, 700)}<p class="show__src muted small">截图来自 1.12 版。</p>`,
  )}${work(
    'villa',
    `${head('villa', 'box', 'VRChat 世界 · Blender', '悬崖海景庄园', '悬崖上的四层现代住宅，石灰石、胡桃木和一整面海。日落和夜晚两套灯光可以慢慢拨过去。')}
${world('villa', 'villa.m3d', 'villa-aerial', '日落时的悬崖庄园：四层石灰石住宅，下面是海', 1280, 720)}
${facts(['约 9.2 万三角面、28 种材质', '还没在 Unity 和 VRChat 里跑过'])}
${shots('悬崖海景庄园的渲染图', [['villa-living', '客厅', 'villa-living-night'], ['villa-pool', '无边泳池', 'villa-pool-night'], ['villa-suite', '主卧', 'villa-suite-night'], ['villa-dining', '餐厅', 'villa-dining-night'], ['villa-arrival', '入口'], ['villa-cinema', '影音室']], 960, 540)}<p class="show__src muted small">图片是 Blender 渲染，3D 是同一个模型、材质做了简化。</p>`,
  )}${work(
    'yukimi',
    `${head('yukimi', 'lantern', 'VRChat 世界 · Blender + Udon', '雪見の湯', '山里的雪夜温泉旅馆：大厅、乒乓室、露天温泉，后山还有一座小神社。天黑以后，院子里的雪灯会亮。')}
${world('yukimi', 'yukimi.m3d', 'yukimi-overview', '雪地里的温泉旅馆全景', 640, 360)}
${facts(['约 20.8 万三角面', '28 个互动脚本已通过编译', '还没在 Unity 和 VRChat 里跑过'])}
${shots('雪見の湯的渲染图', [['yukimi-hall-dusk', '大厅，黄昏'], ['yukimi-hall-night', '大厅，雪夜'], ['yukimi-onsen', '露天温泉'], ['yukimi-festival', '雪灯祭'], ['yukimi-shrine', '后山神社'], ['yukimi-entry', '正门'], ['yukimi-panorama', '全景']], 640, 360)}<p class="show__src muted small">图片是 Blender 渲染，3D 是同一个模型、材质做了简化。</p>`,
  )}${work(
    'wendao',
    `${head('wendao', 'gamepad', '仙侠动作游戏 · 虚幻引擎 5.8', '问道残卷', '第三人称的写实仙侠动作游戏，讲宗门、修炼和天道。先做了一段能玩的切片：连招、四门剑诀、敌人、对话和第一章的任务分支都已经接上。')}
${facts(['C++ 编写', '第一章 11 个任务、6 个结局', '还没有能公开的画面'])}
<a class="show__more" href="${url('/posts/3d-worlds-progress')}">看开发日志 ${icon('arrowRight')}</a>`,
  )}</section>`;
}
