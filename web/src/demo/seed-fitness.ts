/**
 * L104 / v1.104.0 运动记录演示数据：目标、作者昵称、地点和内容全部虚构；草稿不公开。
 */
import type { Item, Round } from '@blog/core/fitness-core';
import type { State } from './mock-fitness';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, move: string, reps: string, felt: string): Round => ({ date, move, reps, felt });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'morning-run', title: '清晨五公里慢跑的运动记录', summary: '虚构示例：清晨慢跑五公里，把量和身体感受记下来。', date: '2026-12-15', author: '松子',
      aim: '清晨慢跑（虚构）', place: '小区绿道', category: 'run', intensity: 'easy', slot: 'dawn',
      intro: '虚构的运动记录。把每次的量和身体感受都写下来。',
      fit: '适合刚开始跑步的人。',
      sets: [
        v('2026-11-02', '热身快走（虚构）', '10 分钟', '先走再跑，别急。'),
        v('2026-11-02', '慢跑（虚构）', '5 公里', '配速放慢，呼吸顺。'),
        v('2026-11-03', '拉伸放松（虚构）', '8 分钟', '小腿多拉一会儿。'),
      ],
    }),
    mk({
      slug: 'strength-log', title: '在家练力量的运动记录', summary: '虚构示例：每周练三次，深蹲和俯卧撑怎么加量。', date: '2026-12-10', author: '云朵',
      aim: '居家力量（虚构）', place: '客厅', category: 'flex', intensity: 'steady', slot: 'night',
      intro: '虚构的运动记录。想练得稳又不受伤。',
      fit: '适合想在家练力量的人。',
      sets: [
        v('2026-10-05', '深蹲（虚构）', '3 组 12 次', '膝盖对准脚尖。'),
        v('2026-10-12', '俯卧撑（虚构）', '3 组 8 次', '腰别塌。'),
        v('2026-11-09', '平板支撑（虚构）', '3 组 40 秒', '呼吸别憋住。'),
      ],
    }),
    mk({
      slug: 'ball-log', title: '周末打球的运动记录', summary: '虚构示例：周末打两小时球，热身和休息怎么安排。', date: '2026-12-06', author: '北辰',
      aim: '周末羽毛球（虚构）', place: '社区球馆', category: 'strength', intensity: 'steady', slot: 'noon',
      intro: '虚构的运动记录。打完球总腿酸，想记下来调整。',
      fit: '适合周末约球、想少受伤的人。',
      sets: [
        v('2026-10-12', '热身跑动（虚构）', '15 分钟', '先动肩膀再挥拍。'),
        v('2026-11-09', '对打（虚构）', '1 小时', '每局之间喝水。'),
      ],
    }),
    mk({
      slug: 'draft-log', title: '草稿：还没写完的运动记录', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      aim: '草稿', place: '草稿', category: 'other', intensity: 'easy', slot: 'night', intro: '草稿。', fit: '草稿。', status: 'draft',
      sets: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
