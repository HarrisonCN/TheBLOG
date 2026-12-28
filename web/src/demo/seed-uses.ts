/**
 * L116 / v1.116.0 我的开发环境演示数据：作者昵称、说明和示例代码全部虚构（通用写法，不出自任何真实项目）；草稿不公开。
 */
import type { Item, Piece } from '@blog/core/uses-core';
import type { State } from './mock-uses';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (name: string, code: string, explain: string): Piece => ({ name, code, explain });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'quiet-corner-desk', title: '角落里的安静书桌', summary: '虚构示例：一张一米二的桌子、一块小屏幕和一盏暖灯。', date: '2026-12-27', author: '松子',
      lang: 'linux', category: 'desk', level: 'steady', tags: ['书桌', '安静'],
      intro: '虚构的环境。房间小，所以只留必需品，线全部收到桌下。',
      caveat: '椅子坐久了腰会酸，还想换一把。',
      pieces: [
        p('桌子', '一米二宽的实木桌面，两条可升降桌腿', '站着写代码的时候最舒服。'),
        p('显示器', '27 英寸 4K，竖着放一块 24 英寸当文档屏', '一块写代码，一块放文档。'),
        p('灯', '暖色台灯，夜里只开它', '屏幕以外的光越柔和越不累。'),
      ],
    }),
    mk({
      slug: 'plain-terminal-setup', title: '朴素的终端与编辑器', summary: '虚构示例：一个终端、一个编辑器，插件只留四个。', date: '2026-12-24', author: '云朵',
      lang: 'mac', category: 'terminal', level: 'old', tags: ['终端', '编辑器'],
      intro: '虚构的环境。折腾过很多主题和插件，最后又回到最朴素的样子。',
      caveat: '终端复用工具总是记不住快捷键，还在适应。',
      pieces: [
        p('终端', '默认 shell，提示符只显示目录和分支', '越简单越不容易出错。'),
        p('编辑器', '浅色主题，字号 15，保存时自动格式化', '格式交给工具，不占脑子。'),
        p('插件', '只留语法检查、格式化、拼写、Git 状态四个', '装得多了启动会变慢。'),
      ],
    }),
    mk({
      slug: 'travel-light-kit', title: '出差也能写的轻装备', summary: '虚构示例：一台笔记本、一个小键盘和一副耳机。', date: '2026-12-20', author: '北辰',
      lang: 'win', category: 'hardware', level: 'new', tags: ['出差', '轻便'],
      intro: '虚构的环境。背包里只有这三样，到哪都能开工。',
      caveat: '笔记本电池撑不过一整天，还在找替代。',
      pieces: [
        p('笔记本', '十四英寸轻薄本，一点二公斤', '一只手就能拎起来。'),
        p('键盘', '六十键小键盘，可折叠', '比笔记本自带的手感好很多。'),
      ],
    }),
    mk({
      slug: 'draft-uses', title: '草稿：还没整理的环境', summary: '草稿：不对外公开。', date: '2026-12-28', author: '草稿',
      lang: 'other', category: 'other', level: 'new', tags: [], intro: '草稿。', caveat: '草稿。', status: 'draft',
      pieces: [p('草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
