/**
 * L79 / v1.79.0 时间胶囊演示数据：写信人和信的内容全部虚构。
 * 开启与否由「现在」决定（见 capsule-core.publicItem）：2026-12-07 时，前三封还没到开启时间，后两封已开启。
 */
import type { Item } from '@blog/core/capsule-core';
import type { State } from './mock-capsule';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "next-winter",
      "title": "写给明年冬天的自己",
      "summary": "虚构示例：一封要等到明年冬天才能拆的信。",
      "fictional": true,
      "date": "2026-12-01",
      "status": "published",
      "author": "阿禾",
      "opens": "2027-12-07",
      "zone": "cn",
      "cover": "封面：一杯还没喝完的热茶",
      "letter": "明年的你好。\n今天是 2026 年 12 月 1 日，窗外在下小雨，我刚把一本读了一半的书合上。\n希望你已经学会了做那道一直失败的红烧肉，也希望你还保留着晚饭后散步的习惯。\n如果这封信到你手里时你很忙，就先去泡杯茶，再慢慢读。"
    },
    {
      "slug": "graduation-day",
      "title": "毕业那天再拆",
      "summary": "虚构示例：写给毕业典礼那天的同学们。",
      "fictional": true,
      "date": "2026-11-20",
      "status": "published",
      "author": "墨墨",
      "opens": "2027-06-20",
      "zone": "cn",
      "cover": "封面：一枚夹在书里的银杏叶",
      "letter": "毕业快乐。\n不知道那天会不会下雨，但我猜你们还是会在图书馆门口拍一张合影。\n请记得把借的书都还掉。\n四年里最难忘的，其实是那些没有计划的晚饭。"
    },
    {
      "slug": "decade-neighbour",
      "title": "给十年后的邻居",
      "summary": "虚构示例：时间很长的一封信，用协调世界时开启。",
      "fictional": true,
      "date": "2026-10-10",
      "status": "published",
      "author": "夏至",
      "opens": "2036-01-01",
      "zone": "utc",
      "cover": "封面：一张楼道里的旧便签",
      "letter": "十年后住在这里的邻居你好。\n我们现在的楼道灯还是声控的，三楼的灯总是慢半拍。\n希望你们已经换了新灯，也希望你们仍然会在下雨天帮邻居收阳台上的衣服。"
    },
    {
      "slug": "last-year-wishes",
      "title": "去年的愿望清单",
      "summary": "虚构示例：已经开启的信，可以直接读。",
      "fictional": true,
      "date": "2025-12-01",
      "status": "published",
      "author": "小满",
      "opens": "2026-06-01",
      "zone": "cn",
      "cover": "封面：夹着车票的小笔记本",
      "letter": "去年的我写下三个愿望：学会骑自行车上桥、把阳台的薄荷养活、每个月给外婆打一次电话。\n现在回头看，前两个做到了，第三个还在努力。\n谢谢那时候的自己没有把愿望写得太大。"
    },
    {
      "slug": "small-goals",
      "title": "三个月前的小目标",
      "summary": "虚构示例：东京时间开启的、已经开启的信。",
      "fictional": true,
      "date": "2026-06-01",
      "status": "published",
      "author": "北辰",
      "opens": "2026-09-01",
      "zone": "jp",
      "cover": "封面：一页写满数字的草稿纸",
      "letter": "三个月前我想：每周读一本书，每天走八千步，周末至少做一顿像样的饭。\n结果是：读了九本，走路经常不够，做饭倒是越来越熟练。\n下一个三个月，也别把目标定得太满。"
    },
    {
      "slug": "draft-capsule",
      "title": "草稿：还没写完的信",
      "summary": "草稿：不对外公开。",
      "fictional": true,
      "date": "2026-12-06",
      "status": "draft",
      "author": "草稿",
      "opens": "2027-01-01",
      "zone": "cn",
      "cover": "封面：草稿",
      "letter": "草稿数据。"
    }
  ];
  return { items };
}
