/**
 * L98 / v1.98.0 每周复盘演示数据：主题、作者昵称、范围和内容全部虚构；草稿不公开。
 */
import type { Item, Week } from '@blog/core/retro-core';
import type { State } from './mock-retro';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, done: string, learned: string, next: string): Week => ({ date, done, learned, next });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'exam-prep-retro', title: '备考三个月的每周小结', summary: '虚构示例：每周日晚上写一次，记下进度和调整。', date: '2026-12-15', author: '松子',
      goal: '备考复盘（虚构）', scope: '学习', category: 'study', pace: 'steady', mood: 'tough',
      intro: '虚构的复盘册。把每周的刷题量、薄弱点和下周安排写在一起，避免凭感觉加码。',
      reminder: '周三之前别排满；错题本只记不会的，不抄会的。',
      weeks: [
        v('2026-10-04', '过完第一章并做了 40 道题', '概念理解比刷题更要紧', '把错题按原因分三类。'),
        v('2026-11-01', '完成两套模拟题', '时间分配有问题，选择题花太久', '计时练习，每题不超过两分钟。'),
        v('2026-11-29', '集中补薄弱章节', '补完一章后，错误率明显下降', '保持节奏，周末留半天休息。'),
      ],
    }),
    mk({
      slug: 'side-project-retro', title: '一个小项目的八周', summary: '虚构示例：业余时间做的小工具，每周记录一点点。', date: '2026-12-10', author: '云朵',
      goal: '小工具复盘（虚构）', scope: '副业与兴趣', category: 'side', pace: 'light', mood: 'proud',
      intro: '虚构的复盘册。每周只给项目留两个晚上，重点是不断档，而不是做多少。',
      reminder: '先发一个能用的最小版本，再谈好看；每周五晚不写代码。',
      weeks: [
        v('2026-09-13', '搭好项目骨架', '先把目录和命令跑通就够了', '写出第一个可用的小功能。'),
        v('2026-10-18', '做完第一个小功能', '写测试比事后排错省时间', '加上简单的使用说明。'),
        v('2026-11-15', '邀请朋友试用', '别人卡住的地方我自己完全没想到', '根据反馈改掉最容易卡住的一步。'),
        v('2026-12-06', '发布第一个小版本', '发出去比想完美更重要', '休息一周，再整理待办。'),
      ],
    }),
    mk({
      slug: 'life-rhythm-retro', title: '把生活节奏慢慢调回来', summary: '虚构示例：作息、运动和休息的小小调整。', date: '2026-12-06', author: '北辰',
      goal: '作息复盘（虚构）', scope: '生活', category: 'life', pace: 'light', mood: 'calm',
      intro: '虚构的复盘册。不设大目标，只看这一周睡得怎么样、有没有出门走走。',
      reminder: '晚上十一点后不看手机；周末至少出门一次。',
      weeks: [
        v('2026-11-08', '每天十一点半前睡觉，五天做到', '睡得早，白天专注明显更好', '把闹钟提前十分钟，不再赖床。'),
        v('2026-11-29', '散步四次，每次半小时', '边走边想问题，比坐着更顺', '周末约朋友一起走一条新路线。'),
      ],
    }),
    mk({
      slug: 'draft-notebook', title: '草稿：还没写完的复盘', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      goal: '草稿', scope: '草稿', category: 'other', pace: 'light', mood: 'calm', intro: '草稿。', reminder: '草稿。', status: 'draft',
      weeks: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
