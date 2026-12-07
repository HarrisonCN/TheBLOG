/**
 * L78 / v1.78.0 推荐清单演示数据：整理人、书影音名称和好物全部虚构。
 */
import type { Item } from '@blog/core/lists-core';
import type { State } from './mock-lists';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "winter-books",
      "title": "冬天窝在家读的五本书",
      "summary": "虚构示例：节奏慢、读完心里暖一点的书。",
      "fictional": true,
      "date": "2026-12-05",
      "status": "published",
      "cat": "book",
      "curator": "阿禾",
      "entries": [
        {
          "id": "e1",
          "name": "《山脚的信》（虚构）",
          "note": "一封封慢慢写的信，适合睡前读两页。"
        },
        {
          "id": "e2",
          "name": "《渡口早班船》（虚构）",
          "note": "短篇合集，每篇十分钟能读完。"
        },
        {
          "id": "e3",
          "name": "《旧书店的猫》（虚构）",
          "note": "温吞的日常，没有什么大事发生。"
        },
        {
          "id": "e4",
          "name": "《河湾笔记》（虚构）",
          "note": "一年四季的散步记录。"
        },
        {
          "id": "e5",
          "name": "《晚饭之前》（虚构）",
          "note": "写做饭和等人的小散文。"
        }
      ]
    },
    {
      "slug": "cozy-series",
      "title": "下饭的治愈系剧集",
      "summary": "虚构示例：吃饭时开着也不累的剧。",
      "fictional": true,
      "date": "2026-12-02",
      "status": "published",
      "cat": "video",
      "curator": "小满",
      "entries": [
        {
          "id": "e1",
          "name": "《小镇早餐店》（虚构）",
          "note": "每集一道早餐，节奏很慢。"
        },
        {
          "id": "e2",
          "name": "《隔壁的编辑部》（虚构）",
          "note": "办公室日常，笑点温和。"
        },
        {
          "id": "e3",
          "name": "《夜班公交》（虚构）",
          "note": "每集一个乘客的故事。"
        },
        {
          "id": "e4",
          "name": "《阳台种菜指南》（虚构）",
          "note": "边看边想去买花盆。"
        }
      ]
    },
    {
      "slug": "writing-music",
      "title": "写作时听的纯音乐",
      "summary": "虚构示例：没有歌词、不抢注意力的专辑。",
      "fictional": true,
      "date": "2026-11-26",
      "status": "published",
      "cat": "music",
      "curator": "夏至",
      "entries": [
        {
          "id": "e1",
          "name": "《雨停之前》（虚构专辑）",
          "note": "钢琴为主，下雨天最合适。"
        },
        {
          "id": "e2",
          "name": "《慢速河流》（虚构专辑）",
          "note": "电子氛围，适合长时间专注。"
        },
        {
          "id": "e3",
          "name": "《木窗》（虚构专辑）",
          "note": "吉他独奏，温暖安静。"
        },
        {
          "id": "e4",
          "name": "《晨雾》（虚构专辑）",
          "note": "弦乐小品，适合早上。"
        }
      ]
    },
    {
      "slug": "desk-tools",
      "title": "我的桌面小工具",
      "summary": "虚构示例：每天都会点开的几个工具。",
      "fictional": true,
      "date": "2026-11-20",
      "status": "published",
      "cat": "tool",
      "curator": "木木",
      "entries": [
        {
          "id": "e1",
          "name": "便签板（虚构应用）",
          "note": "把今天要做的三件事钉在屏幕边上。"
        },
        {
          "id": "e2",
          "name": "番茄钟（虚构应用）",
          "note": "二十五分钟一轮，结束会轻轻响一下。"
        },
        {
          "id": "e3",
          "name": "剪贴历史（虚构应用）",
          "note": "复制过的东西能翻回去找。"
        },
        {
          "id": "e4",
          "name": "截图标注（虚构应用）",
          "note": "画个箭头就能发给同事。"
        },
        {
          "id": "e5",
          "name": "单词本（虚构应用）",
          "note": "碎片时间背几个。"
        }
      ]
    },
    {
      "slug": "handy-goods",
      "title": "让生活顺手一点的小物",
      "summary": "虚构示例：不贵、但每天都在用的东西。",
      "fictional": true,
      "date": "2026-11-12",
      "status": "published",
      "cat": "goods",
      "curator": "北辰",
      "entries": [
        {
          "id": "e1",
          "name": "折叠沥水篮",
          "note": "用完能压扁，放在抽屉里。"
        },
        {
          "id": "e2",
          "name": "磁吸理线夹",
          "note": "桌边的充电线不会再掉到地上。"
        },
        {
          "id": "e3",
          "name": "硅胶保鲜盖",
          "note": "碗和盘子都能盖，不用保鲜膜。"
        },
        {
          "id": "e4",
          "name": "小号手电",
          "note": "停电或者找东西都用得上。"
        }
      ]
    },
    {
      "slug": "draft-list",
      "title": "草稿：年底整理的清单",
      "summary": "草稿：还没公布的清单。",
      "fictional": true,
      "date": "2026-12-06",
      "status": "draft",
      "cat": "goods",
      "curator": "草稿",
      "entries": [
        {
          "id": "e1",
          "name": "草稿条目一",
          "note": "草稿数据。"
        },
        {
          "id": "e2",
          "name": "草稿条目二",
          "note": "草稿数据。"
        },
        {
          "id": "e3",
          "name": "草稿条目三",
          "note": "草稿数据。"
        }
      ]
    }
  ];
  return { items };
}
