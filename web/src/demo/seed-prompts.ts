/**
 * L77 / v1.77.0 每日一问演示数据：昵称和回答全部虚构。
 */
import type { Item } from '@blog/core/prompts-core';
import type { State } from './mock-prompts';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "2026-12-07",
      "title": "今天有什么小事让你笑了一下？",
      "summary": "虚构示例：一句话记下今天的小确幸。",
      "fictional": true,
      "date": "2026-12-07",
      "status": "published",
      "theme": "life",
      "hint": "不用很大，一句话就行。",
      "answers": [
        {
          "id": "a1",
          "author": "阿禾",
          "day": "2026-12-07",
          "text": "早上公交司机把车窗开了一条缝，飘进来烤红薯的味道。"
        },
        {
          "id": "a2",
          "author": "小满",
          "day": "2026-12-07",
          "text": "同桌把我画歪的猫认成了狐狸，还夸画得像。"
        },
        {
          "id": "a3",
          "author": "木木",
          "day": "2026-12-07",
          "text": "晾在阳台的袜子被风吹成了一排小旗子。"
        }
      ]
    },
    {
      "slug": "2026-12-06",
      "title": "你最近学到的一个小技巧是什么？",
      "summary": "虚构示例：不起眼但真的好用的小办法。",
      "fictional": true,
      "date": "2026-12-06",
      "status": "published",
      "theme": "study",
      "hint": "可以是学习、做饭、用软件，什么都行。",
      "answers": [
        {
          "id": "a1",
          "author": "夏至",
          "day": "2026-12-06",
          "text": "背单词前先把手机放到另一个房间，二十分钟能背完平时一小时的量。"
        },
        {
          "id": "a2",
          "author": "北辰",
          "day": "2026-12-06",
          "text": "表格里按 Ctrl+; 直接填今天的日期，之前一直手打。"
        }
      ]
    },
    {
      "slug": "2026-12-05",
      "title": "说说你小时候常去的一个地方。",
      "summary": "虚构示例：一个只有你记得清楚的角落。",
      "fictional": true,
      "date": "2026-12-05",
      "status": "published",
      "theme": "memory",
      "hint": "地方不用出名，说说那里的气味或声音。",
      "answers": [
        {
          "id": "a1",
          "author": "云朵",
          "day": "2026-12-05",
          "text": "外婆家楼下的小卖部，冰柜打开时有一股凉凉的纸箱味。"
        },
        {
          "id": "a2",
          "author": "小棠",
          "day": "2026-12-06",
          "text": "学校后门的石阶，下雨天会冒出很多蜗牛。"
        },
        {
          "id": "a3",
          "author": "阿杰",
          "day": "2026-12-06",
          "text": "河边的废船，我们当它是海盗船，从来没人真的上去过。"
        }
      ]
    },
    {
      "slug": "2026-11-30",
      "title": "一年后的今天，你希望自己在做什么？",
      "summary": "虚构示例：写给一年后的自己的一句话。",
      "fictional": true,
      "date": "2026-11-30",
      "status": "published",
      "theme": "future",
      "hint": "可以很具体，也可以只是一个心情。",
      "answers": [
        {
          "id": "a1",
          "author": "墨墨",
          "day": "2026-11-30",
          "text": "在一个有窗的房间里，慢慢喝一杯还热着的茶。"
        },
        {
          "id": "a2",
          "author": "青禾",
          "day": "2026-12-01",
          "text": "把这学期欠下的几本书都读完，并且写了读后感。"
        }
      ]
    },
    {
      "slug": "2026-11-15",
      "title": "最近有人对你做过什么小小的善意之举？",
      "summary": "虚构示例：记下被温柔对待的瞬间。",
      "fictional": true,
      "date": "2026-11-15",
      "status": "published",
      "theme": "kind",
      "hint": "哪怕只是一句“慢慢来”也算。",
      "answers": [
        {
          "id": "a1",
          "author": "阿禾",
          "day": "2026-11-15",
          "text": "加班到很晚，保安大叔特意给我留了一盏楼梯灯。"
        },
        {
          "id": "a2",
          "author": "小满",
          "day": "2026-11-16",
          "text": "邻居把多出来的一张菜地照片发给我，说想让我也看看长得多好。"
        }
      ]
    },
    {
      "slug": "2026-12-08",
      "title": "明天想先做的一件小事是什么？",
      "summary": "草稿：还没公布的题目。",
      "fictional": true,
      "date": "2026-12-08",
      "status": "draft",
      "theme": "life",
      "hint": "草稿，不对外公开。",
      "answers": [
        {
          "id": "a1",
          "author": "草稿",
          "day": "2026-12-08",
          "text": "草稿数据。"
        }
      ]
    }
  ];
  return { items };
}
