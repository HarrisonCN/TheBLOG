/**
 * L82 / v1.82.0 笔友信演示数据：笔名、地名和信的内容全部虚构。
 * 在途与否由「现在」决定（见 penpals-core.publicItem）：2026-12-10 时，灯塔与慢车两封还在路上，其余已送达；私信和草稿不公开。
 */
import type { Item } from '@blog/core/penpals-core';
import type { State } from './mock-penpals';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "same-town",
      "title": "同城的一封慢信",
      "summary": "虚构示例：住在同一个小镇，也想慢慢写信。",
      "fictional": true,
      "date": "2026-12-09",
      "status": "published",
      "pen": "小柚",
      "from": "云杉镇",
      "to": "云杉镇",
      "km": 6,
      "interests": [
        "散步",
        "猫",
        "手写"
      ],
      "box": "open",
      "body": "你好，住在镇子另一头的笔友。\n我们大概在菜市场擦肩而过很多次了，可还是想用写信的方式认识你。\n今天路过河边，那只橘猫又在长椅上睡觉。你见过它吗？"
    },
    {
      "slug": "lighthouse-postcard",
      "title": "灯塔下的第一封信",
      "summary": "虚构示例：从海边小镇寄出，还在路上。",
      "fictional": true,
      "date": "2026-12-08",
      "status": "published",
      "pen": "海鸥",
      "from": "青石镇",
      "to": "雾港",
      "km": 1800,
      "interests": [
        "读书",
        "手写",
        "海边"
      ],
      "box": "open",
      "body": "你好，素未谋面的朋友。\n我住的小镇有一座不再使用的灯塔，傍晚的时候我常去那里读书。\n听说雾港冬天会下雪，那里的海是什么颜色的？"
    },
    {
      "slug": "slow-train",
      "title": "慢车上写的信",
      "summary": "虚构示例：在一趟很慢的火车上写完，路上要一周。",
      "fictional": true,
      "date": "2026-12-06",
      "status": "published",
      "pen": "木舟",
      "from": "北岭",
      "to": "南溪",
      "km": 3200,
      "interests": [
        "火车",
        "手账",
        "读书"
      ],
      "box": "open",
      "body": "这封信是在一趟停靠每个小站的慢车上写的。\n窗外一直是收割完的田，偶尔有一排白杨。\n我在手账里贴了一张车票，等你回信时，也给我讲讲南溪的车站吧。"
    },
    {
      "slug": "winter-recipes",
      "title": "交换冬天的菜谱",
      "summary": "虚构示例：近邻笔友之间交换的家常菜谱，已经送达。",
      "fictional": true,
      "date": "2026-12-01",
      "status": "published",
      "pen": "豆包",
      "from": "柳湾",
      "to": "石桥镇",
      "km": 420,
      "interests": [
        "做饭",
        "手写"
      ],
      "box": "open",
      "body": "上次你说想学萝卜炖汤，我把外婆的做法抄在下面了：萝卜切滚刀块，先煎一下再炖，最后撒一把葱花。\n作为交换，请把你的南瓜饼做法写给我。"
    },
    {
      "slug": "star-map",
      "title": "给远方笔友的星空",
      "summary": "虚构示例：走了两周才送到的一封长途信。",
      "fictional": true,
      "date": "2026-11-20",
      "status": "published",
      "pen": "远山",
      "from": "高原镇",
      "to": "东湾",
      "km": 7000,
      "interests": [
        "天文",
        "读书"
      ],
      "box": "open",
      "body": "这里海拔高，晴天的夜里能看到银河。\n我画了一张今晚的星图夹在信里，右下角那颗最亮的是木星。\n你那边靠海，能看到海上升起的月亮吗？"
    },
    {
      "slug": "private-reply",
      "title": "私信：给海鸥的回信",
      "summary": "私信：只有收信人和站长看得到，不进公开信箱。",
      "fictional": true,
      "date": "2026-12-09",
      "status": "published",
      "pen": "雾港来客",
      "from": "雾港",
      "to": "青石镇",
      "km": 1800,
      "interests": [
        "读书"
      ],
      "box": "private",
      "body": "私信示例数据。"
    },
    {
      "slug": "draft-letter",
      "title": "草稿：还没写完的信",
      "summary": "草稿：不对外公开。",
      "fictional": true,
      "date": "2026-12-09",
      "status": "draft",
      "pen": "草稿",
      "from": "草稿",
      "to": "草稿",
      "km": 0,
      "interests": [
        "草稿"
      ],
      "box": "open",
      "body": "草稿数据。"
    }
  ];
  return { items };
}
