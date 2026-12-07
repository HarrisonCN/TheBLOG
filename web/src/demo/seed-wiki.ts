/**
 * L75 / v1.75.0 社区维基演示数据：昵称、词条和修订记录全部虚构。
 */
import type { Item } from '@blog/core/wiki-core';
import type { State } from './mock-wiki';

export function seed(_base = '/'): State {
  const items: Item[] = [
    {
      "slug": "getting-started",
      "title": "新人入门",
      "summary": "刚来社区先看这一页：怎么逛、怎么发言、遇到问题找谁。",
      "fictional": true,
      "date": "2026-11-20",
      "status": "published",
      "topic": "guide",
      "tags": [
        "入门",
        "新人"
      ],
      "revisions": [
        {
          "rev": 1,
          "date": "2026-10-02",
          "editor": "阿禾",
          "note": "建立词条",
          "body": [
            "欢迎来到社区。先逛逛各个栏目，不用急着发言。",
            "有问题可以去问答区发帖。"
          ]
        },
        {
          "rev": 2,
          "date": "2026-10-25",
          "editor": "小满",
          "note": "补充提问方法",
          "body": [
            "欢迎来到社区。先逛逛各个栏目，不用急着发言。",
            "有问题可以去问答区发帖，提问前先读 [[how-to-ask]]。",
            "发帖前看一眼社区守则，守则很短。"
          ]
        },
        {
          "rev": 3,
          "date": "2026-11-20",
          "editor": "夏至",
          "note": "补充排版与术语入口",
          "body": [
            "欢迎来到社区。先逛逛各个栏目，不用急着发言。",
            "有问题可以去问答区发帖，提问前先读 [[how-to-ask]]。",
            "想把文章排得好看，可以看 [[markdown-basics]]。",
            "发帖前看一眼社区守则，守则很短。",
            "想了解常见说法，比如「连续打卡」，见 [[streak|连续打卡的算法]]。"
          ]
        }
      ]
    },
    {
      "slug": "how-to-ask",
      "title": "怎样提问",
      "summary": "把问题写清楚，更快得到有用的回答。",
      "fictional": true,
      "date": "2026-11-12",
      "status": "published",
      "topic": "guide",
      "tags": [
        "提问",
        "沟通"
      ],
      "revisions": [
        {
          "rev": 1,
          "date": "2026-10-10",
          "editor": "木木",
          "note": "建立词条",
          "body": [
            "先说你想做什么，再说卡在哪一步。",
            "贴出你试过的办法和看到的现象。"
          ]
        },
        {
          "rev": 2,
          "date": "2026-11-12",
          "editor": "墨墨",
          "note": "加入示例与回访",
          "body": [
            "先说你想做什么，再说卡在哪一步。",
            "贴出你试过的办法和看到的现象。",
            "一个帖子只问一件事，多个问题请分开发。",
            "问题解决后回来补一句结果，方便后来的人。"
          ]
        }
      ]
    },
    {
      "slug": "markdown-basics",
      "title": "Markdown 速查",
      "summary": "发帖和写词条最常用的几种写法。",
      "fictional": true,
      "date": "2026-11-05",
      "status": "published",
      "topic": "tool",
      "tags": [
        "排版",
        "工具"
      ],
      "revisions": [
        {
          "rev": 1,
          "date": "2026-10-18",
          "editor": "青禾",
          "note": "建立词条",
          "body": [
            "标题用 # 开头，井号越多标题越小。",
            "列表每行以 - 开头。",
            "链接写成 [文字](地址)。"
          ]
        },
        {
          "rev": 2,
          "date": "2026-11-05",
          "editor": "北辰",
          "note": "补充引用与代码",
          "body": [
            "标题用 # 开头，井号越多标题越小。",
            "列表每行以 - 开头。",
            "链接写成 [文字](地址)。",
            "引用以 > 开头，代码用反引号包起来。",
            "更多提问写法见 [[how-to-ask]]。"
          ]
        }
      ]
    },
    {
      "slug": "streak",
      "title": "连续打卡",
      "summary": "连续打卡怎么算：今天还没打卡不算断，漏一天就归零。",
      "fictional": true,
      "date": "2026-11-28",
      "status": "published",
      "topic": "term",
      "tags": [
        "术语",
        "打卡"
      ],
      "revisions": [
        {
          "rev": 1,
          "date": "2026-11-28",
          "editor": "云朵",
          "note": "建立词条",
          "body": [
            "连续打卡 = 从今天（或昨天）往回数，每天都有记录的天数。",
            "今天还没打卡时从昨天数，因为今天还有机会。",
            "日期按北京时间算。新人可先读 [[getting-started]]。"
          ]
        }
      ]
    },
    {
      "slug": "corner-bookshop",
      "title": "街角书店",
      "summary": "虚构的小店：社区读书会常去的地方，周末有安静角。",
      "fictional": true,
      "date": "2026-10-30",
      "status": "published",
      "topic": "place",
      "tags": [
        "地点",
        "读书"
      ],
      "revisions": [
        {
          "rev": 1,
          "date": "2026-10-30",
          "editor": "小棠",
          "note": "建立词条",
          "body": [
            "这是一家虚构的小书店，在示例街区的转角。",
            "周末下午有安静角，不接电话、不外放声音。",
            "第一次来的朋友可以先看 [[getting-started]]。"
          ]
        },
        {
          "rev": 2,
          "date": "2026-11-15",
          "editor": "小棠",
          "note": "补充营业时间",
          "body": [
            "这是一家虚构的小书店，在示例街区的转角。",
            "周末下午有安静角，不接电话、不外放声音。",
            "营业时间：每天 10:00–21:00（示例）。",
            "第一次来的朋友可以先看 [[getting-started]]。"
          ]
        }
      ]
    },
    {
      "slug": "draft-cheatsheet",
      "title": "速查表合集",
      "summary": "草稿：把常用词条做成一页速查表。",
      "fictional": true,
      "date": "2026-12-05",
      "status": "draft",
      "topic": "guide",
      "tags": [
        "草稿"
      ],
      "revisions": [
        {
          "rev": 1,
          "date": "2026-12-05",
          "editor": "阿杰",
          "note": "起草",
          "body": [
            "先收集 [[how-to-ask]] 和 [[markdown-basics]] 的要点。",
            "还要补一个 [[not-yet-written]] 词条。"
          ]
        }
      ]
    }
  ];
  return { items };
}
