/**
 * 1.63 通用内容后台：新建条目的结构模板（只有键与空值，不含任何内容）；1.64 起放在 @blog/core，MCP 技能说明也用它列字段。
 * 由 web/test/content-templates.test.ts 从演示种子推导生成，不要手改：
 *   cd web && UPDATE_CONTENT_TEMPLATES=1 npx vitest run test/content-templates.test.ts
 * optional：不是每条种子都有的字段（点号路径，数组元素写成 []），留空时保存前去掉。
 */
import type { ContentSectionKey } from './content-sections';

export const CONTENT_TEMPLATES: Record<ContentSectionKey, { shape: Record<string, unknown>; optional: string[] }> = {
  "magazine": {
    "shape": {
      "slug": "",
      "no": 0,
      "title": "",
      "date": "",
      "status": "",
      "cover": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0,
        "credit": ""
      },
      "editorNote": "",
      "pieces": [
        {
          "kind": "",
          "title": "",
          "dek": "",
          "ref": "",
          "images": [
            {
              "src": "",
              "alt": "",
              "w": 0,
              "h": 0,
              "credit": ""
            }
          ],
          "text": "",
          "by": ""
        }
      ]
    },
    "optional": [
      "pieces[].title",
      "pieces[].dek",
      "pieces[].ref",
      "pieces[].images",
      "pieces[].text",
      "pieces[].by"
    ]
  },
  "av": {
    "shape": {
      "slug": "",
      "kind": "",
      "title": "",
      "summary": "",
      "date": "",
      "status": "",
      "duration": 0,
      "width": 0,
      "height": 0,
      "credit": "",
      "poster": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "sources": [
        {
          "src": "",
          "type": ""
        }
      ],
      "chapters": [
        {
          "t": 0,
          "title": ""
        }
      ],
      "cues": [
        {
          "start": 0,
          "end": 0,
          "text": ""
        }
      ]
    },
    "optional": [
      "width",
      "height",
      "poster"
    ]
  },
  "hall": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "intro": "",
      "date": "",
      "status": "",
      "exhibits": [
        {
          "id": "",
          "title": "",
          "wall": "",
          "image": {
            "src": "",
            "alt": "",
            "w": 0,
            "h": 0
          },
          "caption": "",
          "credit": ""
        }
      ]
    },
    "optional": [
      "intro"
    ]
  },
  "glossary": {
    "shape": {
      "slug": "",
      "title": "",
      "en": "",
      "reading": "",
      "aliases": [],
      "category": "",
      "summary": "",
      "body": [],
      "related": [
        {
          "slug": "",
          "title": ""
        }
      ],
      "date": "",
      "status": "",
      "image": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      }
    },
    "optional": [
      "image"
    ]
  },
  "retouch": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "before": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "after": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "steps": [
        {
          "kind": "",
          "label": "",
          "detail": ""
        }
      ],
      "start": 0,
      "credit": "",
      "date": "",
      "status": ""
    },
    "optional": [
      "steps[].detail",
      "credit"
    ]
  },
  "checklist": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "kind": "",
      "groups": [
        {
          "title": "",
          "items": [
            {
              "id": "",
              "label": "",
              "note": ""
            }
          ]
        }
      ],
      "date": "",
      "status": ""
    },
    "optional": [
      "groups[].items[].note"
    ]
  },
  "calendar": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "status": "",
      "days": [
        {
          "day": 0,
          "title": "",
          "image": {
            "src": "",
            "alt": "",
            "w": 0,
            "h": 0
          },
          "note": ""
        }
      ]
    },
    "optional": [
      "summary",
      "days[].note"
    ]
  },
  "course": {
    "shape": {
      "slug": "",
      "title": "",
      "term": "",
      "summary": "",
      "date": "",
      "status": "",
      "lessons": [
        {
          "no": 0,
          "title": "",
          "notes": [],
          "assignment": {
            "title": "",
            "due": "",
            "brief": "",
            "rubric": [
              {
                "name": "",
                "weight": 0,
                "score": 0
              }
            ]
          }
        }
      ]
    },
    "optional": [
      "lessons[].assignment",
      "lessons[].assignment.rubric[].score"
    ]
  },
  "critique": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "image": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "ask": "",
      "date": "",
      "status": "",
      "reviews": [
        {
          "by": "",
          "scores": {
            "composition": 0,
            "light": 0,
            "color": 0,
            "story": 0
          },
          "comment": ""
        }
      ]
    },
    "optional": [
      "ask"
    ]
  },
  "walk": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "area": "",
      "pace": 0,
      "stopMinutes": 0,
      "date": "",
      "status": "",
      "stops": [
        {
          "id": "",
          "name": "",
          "lat": 0,
          "lng": 0,
          "tip": "",
          "image": {
            "src": "",
            "alt": "",
            "w": 0,
            "h": 0
          }
        }
      ]
    },
    "optional": [
      "stops[].tip",
      "stops[].image"
    ]
  },
  "color": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "image": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "swatches": [
        {
          "hex": "",
          "name": "",
          "role": ""
        }
      ],
      "notes": [],
      "date": "",
      "status": ""
    },
    "optional": [
      "swatches[].role"
    ]
  },
  "interview": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "person": {
        "name": "",
        "role": "",
        "bio": "",
        "fictional": false
      },
      "cover": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "qa": [
        {
          "id": "",
          "q": "",
          "a": []
        }
      ],
      "quotes": [],
      "date": "",
      "status": ""
    },
    "optional": [
      "cover"
    ]
  },
  "challenge": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "year": 0,
      "cover": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "weeks": [
        {
          "week": 0,
          "theme": "",
          "tip": "",
          "link": {
            "href": "",
            "text": ""
          }
        }
      ],
      "date": "",
      "status": ""
    },
    "optional": [
      "cover",
      "weeks[].tip",
      "weeks[].link"
    ]
  },
  "film": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "stock": {
        "name": "",
        "iso": 0,
        "format": "",
        "p": 0
      },
      "ei": 0,
      "process": "",
      "developer": "",
      "baseMinutes": 0,
      "cover": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "frames": [
        {
          "n": 0,
          "subject": "",
          "shutter": "",
          "aperture": 0,
          "note": ""
        }
      ],
      "date": "",
      "status": ""
    },
    "optional": [
      "stock.p",
      "cover",
      "frames[].note"
    ]
  },
  "composition": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "photo": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "guides": [],
      "points": [
        {
          "x": 0,
          "y": 0,
          "label": ""
        }
      ],
      "notes": [],
      "date": "",
      "status": ""
    },
    "optional": []
  },
  "call": {
    "shape": {
      "slug": "",
      "title": "",
      "organizer": "",
      "fictional": false,
      "kind": "",
      "summary": "",
      "deadline": "",
      "fee": 0,
      "url": "",
      "rules": [],
      "date": "",
      "status": ""
    },
    "optional": [
      "url"
    ]
  },
  "behind": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "photo": {
        "src": "",
        "alt": "",
        "w": 0,
        "h": 0
      },
      "exif": {
        "camera": "",
        "lens": "",
        "focal": 0,
        "aperture": 0,
        "shutter": "",
        "iso": 0
      },
      "setup": {
        "camera": {
          "x": 0,
          "y": 0
        },
        "subject": {
          "x": 0,
          "y": 0
        },
        "lights": [
          {
            "id": "",
            "kind": "",
            "label": "",
            "x": 0,
            "y": 0
          }
        ]
      },
      "lightingText": "",
      "steps": [],
      "gear": [],
      "terms": [
        {
          "slug": "",
          "label": ""
        }
      ],
      "date": "",
      "status": ""
    },
    "optional": []
  },
  "portfolio": {
    "shape": {
      "slug": "",
      "title": "",
      "author": "",
      "fictional": false,
      "year": 0,
      "statement": [],
      "works": [
        {
          "n": 0,
          "title": "",
          "year": 0,
          "medium": "",
          "size": "",
          "photo": {
            "src": "",
            "alt": "",
            "w": 0,
            "h": 0
          },
          "note": ""
        }
      ],
      "date": "",
      "status": ""
    },
    "optional": [
      "works[].size",
      "works[].note"
    ]
  },
  "circles": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "tags": [],
      "members": 0,
      "rules": [],
      "hosts": [
        {
          "name": "",
          "role": ""
        }
      ],
      "posts": [
        {
          "id": "",
          "author": "",
          "date": "",
          "text": "",
          "replies": 0
        }
      ]
    },
    "optional": []
  },
  "qa": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "asker": "",
      "tags": [],
      "body": [],
      "answers": [
        {
          "id": "",
          "author": "",
          "date": "",
          "text": "",
          "votes": 0
        }
      ],
      "accepted": ""
    },
    "optional": [
      "accepted"
    ]
  },
  "polls": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "kind": "",
      "host": "",
      "questions": [
        {
          "id": "",
          "text": "",
          "options": [
            {
              "id": "",
              "text": "",
              "votes": 0,
              "correct": false
            }
          ],
          "explain": ""
        }
      ]
    },
    "optional": [
      "questions[].options[].correct",
      "questions[].explain"
    ]
  },
  "activity": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "member": "",
      "bio": "",
      "interests": [],
      "followers": 0,
      "entries": [
        {
          "id": "",
          "at": "",
          "verb": "",
          "text": ""
        }
      ]
    },
    "optional": []
  },
  "relay": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "starter": "",
      "prompt": "",
      "maxTurns": 0,
      "paragraphs": [
        {
          "n": 0,
          "author": "",
          "text": ""
        }
      ]
    },
    "optional": []
  },
  "meetups": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "host": "",
      "start": "",
      "end": "",
      "place": "",
      "online": false,
      "capacity": 0,
      "going": 0,
      "agenda": [
        {
          "time": "",
          "text": ""
        }
      ],
      "tags": []
    },
    "optional": []
  },
  "bookclub": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "author": "",
      "host": "",
      "pages": 0,
      "weeks": [
        {
          "week": 0,
          "from": "",
          "chapters": "",
          "posts": [
            {
              "id": "",
              "author": "",
              "text": ""
            }
          ]
        }
      ]
    },
    "optional": []
  },
  "threads": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "author": "",
      "tags": [],
      "body": [],
      "pinned": false,
      "views": 0,
      "replies": [
        {
          "id": "",
          "author": "",
          "date": "",
          "text": "",
          "likes": 0
        }
      ]
    },
    "optional": []
  },
  "profiles": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "name": "",
      "joined": "",
      "bio": "",
      "city": "",
      "stats": [
        {
          "posts": 0,
          "answers": 0,
          "accepted": 0,
          "meetups": 0,
          "streak": 0
        }
      ],
      "avatar": [
        {
          "src": "",
          "alt": "",
          "w": 0,
          "h": 0
        }
      ],
      "links": [
        {
          "label": "",
          "url": ""
        }
      ]
    },
    "optional": [
      "avatar"
    ]
  },
  "weekly": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "from": "",
      "editor": "",
      "intro": [],
      "sections": [
        {
          "verb": "",
          "items": [
            {
              "member": "",
              "slug": "",
              "at": "",
              "text": ""
            }
          ]
        }
      ]
    },
    "optional": []
  },
  "bookmarks": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "url": "",
      "sharer": "",
      "tags": [],
      "note": [],
      "votes": 0,
      "comments": [
        {
          "id": "",
          "author": "",
          "text": ""
        }
      ]
    },
    "optional": []
  },
  "treehole": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "mood": "",
      "body": [],
      "hugs": 0,
      "replies": [
        {
          "id": "",
          "text": ""
        }
      ]
    },
    "optional": []
  },
  "swap": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "kind": "",
      "cat": "",
      "method": "",
      "owner": "",
      "area": "",
      "wants": "",
      "body": [],
      "open": false,
      "interested": 0,
      "result": ""
    },
    "optional": [
      "wants",
      "result"
    ]
  },
  "life": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "kind": "",
      "author": "",
      "tags": [],
      "intro": [],
      "servings": 0,
      "minutes": 0,
      "ingredients": [
        {
          "name": "",
          "amount": 0,
          "unit": ""
        }
      ],
      "steps": [],
      "place": "",
      "days": 0,
      "stops": [
        {
          "day": 0,
          "name": "",
          "note": ""
        }
      ]
    },
    "optional": [
      "servings",
      "minutes",
      "ingredients",
      "steps",
      "place",
      "days",
      "stops"
    ]
  },
  "guidelines": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "chapter": 0,
      "rules": [
        {
          "id": "",
          "text": "",
          "example": ""
        }
      ],
      "actions": [],
      "log": [
        {
          "month": "",
          "reports": 0,
          "removed": 0,
          "warned": 0,
          "dismissed": 0
        }
      ]
    },
    "optional": [
      "rules[].example"
    ]
  },
  "habits": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "start": "",
      "days": 0,
      "rule": "",
      "makeupLimit": 0,
      "makeupWindow": 0,
      "tips": [],
      "members": [
        {
          "name": "",
          "dates": []
        }
      ]
    },
    "optional": []
  },
  "wiki": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "topic": "",
      "tags": [],
      "revisions": [
        {
          "rev": 0,
          "date": "",
          "editor": "",
          "note": "",
          "body": []
        }
      ]
    },
    "optional": []
  },
  "local": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "kind": "",
      "place": "",
      "posts": [
        {
          "id": "",
          "author": "",
          "day": "",
          "tag": "",
          "text": ""
        }
      ],
      "recs": [
        {
          "id": "",
          "name": "",
          "cat": "",
          "note": "",
          "votes": 0
        }
      ]
    },
    "optional": []
  },
  "prompts": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "theme": "",
      "hint": "",
      "answers": [
        {
          "id": "",
          "author": "",
          "day": "",
          "text": ""
        }
      ]
    },
    "optional": []
  },
  "lists": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "cat": "",
      "curator": "",
      "entries": [
        {
          "id": "",
          "name": "",
          "note": ""
        }
      ]
    },
    "optional": []
  },
  "capsule": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "author": "",
      "opens": "",
      "zone": "",
      "cover": "",
      "letter": ""
    },
    "optional": []
  },
  "explore": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "interest": "",
      "minutes": 0,
      "stops": [
        {
          "id": "",
          "path": "",
          "why": ""
        }
      ]
    },
    "optional": []
  },
  "penpals": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "pen": "",
      "from": "",
      "to": "",
      "km": 0,
      "interests": [],
      "box": "",
      "body": ""
    },
    "optional": []
  },
  "watchlog": {
    "shape": {
      "slug": "",
      "title": "",
      "summary": "",
      "fictional": false,
      "date": "",
      "status": "",
      "kind": "",
      "year": 0,
      "episodes": 0,
      "rating": 0,
      "genres": [],
      "review": "",
      "spoiler": ""
    },
    "optional": [
      "spoiler"
    ]
  },
  "squads": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "game": "",
      "platform": "",
      "rank": "",
      "slots": 0,
      "joined": 0,
      "tz": "",
      "startsAt": "",
      "intro": "",
      "rules": ""
    },
    "optional": [
      "rules"
    ]
  },
  "wishes": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "nick": "",
      "category": "",
      "size": "",
      "granted": false,
      "intro": "",
      "result": "",
      "helper": ""
    },
    "optional": [
      "result",
      "helper"
    ]
  },
  "study": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "host": "",
      "subject": "",
      "focus": 0,
      "rest": 0,
      "rounds": 0,
      "when": "",
      "intro": "",
      "goals": []
    },
    "optional": [
      "goals"
    ]
  },
  "quiz": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "topic": "",
      "intro": "",
      "questions": [
        {
          "q": "",
          "options": [],
          "answer": 0,
          "why": ""
        }
      ]
    },
    "optional": []
  },
  "debate": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "topic": "",
      "motion": "",
      "intro": "",
      "posts": [
        {
          "side": "",
          "name": "",
          "text": "",
          "date": "",
          "agree": 0
        }
      ]
    },
    "optional": []
  },
  "welcome": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "audience": "",
      "intro": "",
      "buddy": "",
      "buddyLine": "",
      "steps": [
        {
          "title": "",
          "text": "",
          "path": "",
          "minutes": 0
        }
      ]
    },
    "optional": []
  },
  "year": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "year": 0,
      "mood": "",
      "intro": "",
      "stats": [
        {
          "label": "",
          "value": "",
          "note": ""
        }
      ],
      "highlights": [
        {
          "month": 0,
          "title": "",
          "text": "",
          "path": ""
        }
      ],
      "thanks": "",
      "thanksLine": ""
    },
    "optional": []
  },
  "bookdrift": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "book": "",
      "bookAuthor": "",
      "genre": "",
      "mode": "",
      "condition": "",
      "intro": "",
      "rules": "",
      "hops": [
        {
          "date": "",
          "city": "",
          "holder": "",
          "note": ""
        }
      ]
    },
    "optional": []
  },
  "shopnotes": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "venue": "",
      "area": "",
      "category": "",
      "price": "",
      "vibe": "",
      "intro": "",
      "tips": "",
      "visits": [
        {
          "date": "",
          "dish": "",
          "who": "",
          "note": ""
        }
      ]
    },
    "optional": []
  },
  "retro": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "goal": "",
      "scope": "",
      "category": "",
      "pace": "",
      "mood": "",
      "intro": "",
      "reminder": "",
      "weeks": [
        {
          "date": "",
          "done": "",
          "learned": "",
          "next": ""
        }
      ]
    },
    "optional": []
  },
  "howto": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "theme": "",
      "scene": "",
      "category": "",
      "effort": "",
      "verdict": "",
      "intro": "",
      "pitfall": "",
      "steps": [
        {
          "date": "",
          "doing": "",
          "outcome": "",
          "hint": ""
        }
      ]
    },
    "optional": []
  },
  "milestones": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "theme": "",
      "scene": "",
      "category": "",
      "scale": "",
      "mood": "",
      "intro": "",
      "thanks": "",
      "steps": [
        {
          "date": "",
          "did": "",
          "felt": "",
          "plan": ""
        }
      ]
    },
    "optional": []
  },
  "studybuddy": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "subject": "",
      "place": "",
      "category": "",
      "pace": "",
      "mode": "",
      "intro": "",
      "offer": "",
      "steps": [
        {
          "date": "",
          "did": "",
          "gain": "",
          "plan": ""
        }
      ]
    },
    "optional": []
  },
  "playlists": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "theme": "",
      "scene": "",
      "category": "",
      "energy": "",
      "moment": "",
      "intro": "",
      "pitch": "",
      "tracks": [
        {
          "date": "",
          "song": "",
          "vibe": "",
          "next": ""
        }
      ]
    },
    "optional": []
  },
  "trips": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "dest": "",
      "stay": "",
      "category": "",
      "budget": "",
      "ride": "",
      "intro": "",
      "fit": "",
      "legs": [
        {
          "date": "",
          "spot": "",
          "spend": "",
          "warn": ""
        }
      ]
    },
    "optional": []
  },
  "fitness": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "aim": "",
      "place": "",
      "category": "",
      "intensity": "",
      "slot": "",
      "intro": "",
      "fit": "",
      "sets": [
        {
          "date": "",
          "move": "",
          "reps": "",
          "felt": ""
        }
      ]
    },
    "optional": []
  },
  "pets": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "pet": "",
      "nest": "",
      "category": "",
      "temper": "",
      "feed": "",
      "intro": "",
      "fit": "",
      "diary": [
        {
          "date": "",
          "happening": "",
          "care": "",
          "felt": ""
        }
      ]
    },
    "optional": []
  },
  "poems": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "theme": "",
      "place": "",
      "category": "",
      "mood": "",
      "rhyme": "",
      "intro": "",
      "fit": "",
      "stanzas": [
        {
          "date": "",
          "couplet": "",
          "imagery": "",
          "felt": ""
        }
      ]
    },
    "optional": []
  },
  "volunteer": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "cause": "",
      "place": "",
      "category": "",
      "pace": "",
      "bring": "",
      "intro": "",
      "fit": "",
      "shifts": [
        {
          "date": "",
          "task": "",
          "skill": "",
          "felt": ""
        }
      ]
    },
    "optional": []
  },
  "careers": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "role": "",
      "field": "",
      "category": "",
      "stage": "",
      "result": "",
      "intro": "",
      "fit": "",
      "steps": [
        {
          "date": "",
          "doing": "",
          "lesson": "",
          "felt": ""
        }
      ]
    },
    "optional": []
  },
  "pickup": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "activity": "",
      "area": "",
      "category": "",
      "rhythm": "",
      "seats": "",
      "intro": "",
      "fit": "",
      "meets": [
        {
          "date": "",
          "play": "",
          "bring": "",
          "felt": ""
        }
      ]
    },
    "optional": []
  },
  "snippets": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "lang": "",
      "category": "",
      "level": "",
      "tags": [],
      "intro": "",
      "caveat": "",
      "pieces": [
        {
          "name": "",
          "code": "",
          "explain": ""
        }
      ]
    },
    "optional": []
  },
  "til": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "lang": "",
      "category": "",
      "level": "",
      "tags": [],
      "intro": "",
      "caveat": "",
      "pieces": [
        {
          "name": "",
          "code": "",
          "explain": ""
        }
      ]
    },
    "optional": []
  },
  "uses": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "lang": "",
      "category": "",
      "level": "",
      "tags": [],
      "intro": "",
      "caveat": "",
      "pieces": [
        {
          "name": "",
          "code": "",
          "explain": ""
        }
      ]
    },
    "optional": []
  },
  "postmortems": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "lang": "",
      "category": "",
      "level": "",
      "tags": [],
      "intro": "",
      "caveat": "",
      "pieces": [
        {
          "name": "",
          "code": "",
          "explain": ""
        }
      ]
    },
    "optional": []
  },
  "goodfirst": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "lang": "",
      "category": "",
      "level": "",
      "tags": [],
      "intro": "",
      "caveat": "",
      "pieces": [
        {
          "name": "",
          "code": "",
          "explain": ""
        }
      ]
    },
    "optional": []
  },
  "papers": {
    "shape": {
      "fictional": false,
      "status": "",
      "slug": "",
      "title": "",
      "summary": "",
      "date": "",
      "author": "",
      "lang": "",
      "category": "",
      "level": "",
      "tags": [],
      "intro": "",
      "caveat": "",
      "pieces": [
        {
          "name": "",
          "code": "",
          "explain": ""
        }
      ]
    },
    "optional": []
  }
};
