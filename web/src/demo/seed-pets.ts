/**
 * L105 / v1.105.0 养宠小记演示数据：名字、作者昵称、住处和内容全部虚构；草稿不公开。
 */
import type { Item, Entry } from '@blog/core/pets-core';
import type { State } from './mock-pets';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, happening: string, care: string, felt: string): Entry => ({ date, happening, care, felt });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'calm-cat', title: '安静小猫的养宠小记', summary: '虚构示例：一只爱晒太阳的小猫，日常照料怎么安排。', date: '2026-12-15', author: '松子',
      pet: '小橘猫（虚构）', nest: '阳台小窝', category: 'cat', temper: 'calm', feed: 'dry',
      intro: '虚构的养宠小记。把每天的照料和观察都写下来。',
      fit: '适合刚开始养猫的人。',
      diary: [
        v('2026-11-02', '早晨喂食（虚构）', '半碗猫粮', '先换水再喂食。'),
        v('2026-11-02', '午后晒太阳（虚构）', '一小时', '窗边留一块软垫。'),
        v('2026-11-03', '睡前梳毛（虚构）', '五分钟', '顺着毛发方向梳。'),
      ],
    }),
    mk({
      slug: 'lively-dog', title: '精力旺盛小狗的养宠小记', summary: '虚构示例：一只爱跑的小狗，散步和小记怎么安排。', date: '2026-12-10', author: '云朵',
      pet: '棕色小狗（虚构）', nest: '客厅角落', category: 'dog', temper: 'lively', feed: 'mixed',
      intro: '虚构的养宠小记。想让小狗精力有处用。',
      fit: '适合养精力旺盛小狗的人。',
      diary: [
        v('2026-10-05', '早晚散步（虚构）', '每次 30 分钟', '牵引绳别拉太紧。'),
        v('2026-10-12', '坐下小记（虚构）', '每天 5 次', '做对就给小零食。'),
        v('2026-11-09', '叼球游戏（虚构）', '十分钟', '玩完要喝水。'),
      ],
    }),
    mk({
      slug: 'small-rabbit', title: '小兔子的养宠小记', summary: '虚构示例：一只胆小的兔子，饮食和放风怎么安排。', date: '2026-12-06', author: '北辰',
      pet: '灰色小兔（虚构）', nest: '围栏小屋', category: 'small', temper: 'calm', feed: 'fresh',
      intro: '虚构的养宠小记。刚养兔子，想记下它的习惯。',
      fit: '适合刚养小型宠物的人。',
      diary: [
        v('2026-10-12', '牧草补充（虚构）', '一大把', '牧草要一直有。'),
        v('2026-11-09', '放风（虚构）', '半小时', '放风前先检查电线。'),
      ],
    }),
    mk({
      slug: 'drapn-log', title: '草稿：还没写完的养宠小记', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      pet: '草稿', nest: '草稿', category: 'other', temper: 'calm', feed: 'mixed', intro: '草稿。', fit: '草稿。', status: 'draft',
      diary: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
