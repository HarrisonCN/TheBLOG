/**
 * L99 / v1.99.0 经验帖演示数据：主题、作者昵称、场景和内容全部虚构；草稿不公开。
 */
import type { Item, Step } from '@blog/core/howto-core';
import type { State } from './mock-howto';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, doing: string, outcome: string, hint: string): Step => ({ date, doing, outcome, hint });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'washer-smell', title: '洗衣机异味怎么除', summary: '虚构示例：滚筒洗衣机发闷的味道，三步搞定。', date: '2026-12-15', author: '松子',
      theme: '洗衣机除味（虚构）', scene: '厨房与阳台', category: 'home', effort: 'easy', verdict: 'great',
      intro: '虚构的经验帖。把一次成功的除味过程拆成几步，顺便记下容易踩的坑。',
      pitfall: '别一次倒太多清洁剂，泡沫太多反而冲不干净。',
      steps: [
        v('2026-11-02', '清空滚筒并擦橡胶圈', '橡胶圈缝里的污垢明显少了', '用旧牙刷更好刷到缝隙。'),
        v('2026-11-02', '加半杯白醋空转一次', '异味明显变淡', '选高温或筒清洁程序。'),
        v('2026-11-03', '敞开门晾干', '第二天闻起来干爽', '洗完衣服也别立刻关门。'),
      ],
    }),
    mk({
      slug: 'ten-minute-notes', title: '十分钟整理读书笔记', summary: '虚构示例：读完一章后，用十分钟留下三句话。', date: '2026-12-10', author: '云朵',
      theme: '读书笔记整理（虚构）', scene: '书桌', category: 'study', effort: 'medium', verdict: 'okay',
      intro: '虚构的经验帖。试过很多笔记法后，留下最省力的一种。',
      pitfall: '别抄原文；只写自己的话，抄多了反而不想再翻。',
      steps: [
        v('2026-10-05', '读完一章后合上书', '先回忆再翻书，印象更牢', '设一个十分钟的计时器。'),
        v('2026-10-12', '写下三句话：讲了什么、我同意什么、我想问什么', '三句话比一页摘抄更好回看', '问题那句最有用，留着下次读。'),
        v('2026-11-09', '每月翻一次旧笔记', '发现好几个问题已经有答案', '把有答案的打个勾。'),
      ],
    }),
    mk({
      slug: 'remote-meeting', title: '远程会议少绕弯', summary: '虚构示例：开会前一页纸，会后三行结论。', date: '2026-12-06', author: '北辰',
      theme: '远程会议效率（虚构）', scene: '团队协作', category: 'work', effort: 'medium', verdict: 'mixed',
      intro: '虚构的经验帖。小团队试了两个月的做法，对有的人很管用，对有的人不太合适。',
      pitfall: '别要求所有人都提前写；让愿意写的人先写。',
      steps: [
        v('2026-10-12', '会前发一页纸：议题与想要的结论', '会议明显短了十分钟', '议题不超过三个。'),
        v('2026-11-09', '会后只发三行结论', '大家不再翻聊天记录找决定', '写明谁在什么时候做什么。'),
      ],
    }),
    mk({
      slug: 'draft-post', title: '草稿：还没写完的经验', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      theme: '草稿', scene: '草稿', category: 'other', effort: 'easy', verdict: 'okay', intro: '草稿。', pitfall: '草稿。', status: 'draft',
      steps: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
