/**
 * L108 / v1.108.0 实习求职经验演示数据：岗位、作者昵称、行业和内容全部虚构；草稿不公开。
 */
import type { Item, Step } from '@blog/core/careers-core';
import type { State } from './mock-careers';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, doing: string, lesson: string, felt: string): Step => ({ date, doing, lesson, felt });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'intern-product', title: '互联网产品实习面试复盘', summary: '虚构示例：一次产品实习的求职过程，每个环节做了什么、学到什么。', date: '2026-12-15', author: '松子',
      role: '产品实习生（虚构）', field: '互联网行业', category: 'product', stage: 'intern', result: 'offered',
      intro: '虚构的求职复盘。把每个环节做的事和学到的东西都写下来。',
      fit: '适合第一次找实习的同学。',
      steps: [
        v('2026-11-02', '投递简历（虚构）', '把经历写具体', '每段经历只留一个重点。'),
        v('2026-11-02', '笔试与作业（虚构）', '拆问题', '先写思路再写答案。'),
        v('2026-11-03', '面试与复盘（虚构）', '复盘', '当天就把问题记下来。'),
      ],
    }),
    mk({
      slug: 'campus-tech', title: '校招技术岗笔试与面试', summary: '虚构示例：一次校招技术岗的求职，笔试和面试怎么准备。', date: '2026-12-10', author: '云朵',
      role: '后端开发（虚构）', field: '软件行业', category: 'tech', stage: 'switch', result: 'missed',
      intro: '虚构的求职复盘。想陪技术聊聊天。',
      fit: '适合准备校招技术岗的人。',
      steps: [
        v('2026-10-05', '在线笔试（虚构）', '读题', '先把题目读完再动手。'),
        v('2026-10-12', '技术面试（虚构）', '讲思路', '边想边说出来。'),
        v('2026-11-09', '交叉面试（虚构）', '沟通', '结尾问一个自己想问的问题。'),
      ],
    }),
    mk({
      slug: 'switch-ops', title: '社招转行做运营', summary: '虚构示例：一次社招转行做运营，作品集和面试怎么安排。', date: '2026-12-06', author: '北辰',
      role: '内容运营（虚构）', field: '互联网行业', category: 'ops', stage: 'intern', result: 'waiting',
      intro: '虚构的求职复盘。刚开始做设计求职，想记下分工。',
      fit: '适合想转行做运营的人。',
      steps: [
        v('2026-10-12', '整理作品集（虚构）', '讲数据', '数字要能说清来源。'),
        v('2026-11-09', '业务面试（虚构）', '讲案例', '案例要有前因后果。'),
      ],
    }),
    mk({
      slug: 'draft-tale', title: '草稿：还没整理的求职复盘', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      role: '草稿', field: '草稿', category: 'other', stage: 'intern', result: 'missed', intro: '草稿。', fit: '草稿。', status: 'draft',
      steps: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
