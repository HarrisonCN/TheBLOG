# 更新计划（1.24 → 1.32）

2026-10-14 更新。1.23.0 插入了「栏目整理」，原来 L23 之后的计划顺延一版，并加了两版以「丰富内容」为主的版本。
每个新功能都要登记到 `web/src/site-map.ts` 的某个栏目；需要 Cloudflare 的部分（D1 / R2 / Durable Object / Cron / Workers AI / Web Push）
在没有正式部署前只能用 Worker 单元测试和演示站验证，标为 **SKIPPED-verifiable**。

| 版本 | 主题 | 栏目 | 主要验收 | Cloudflare 依赖 |
|---|---|---|---|---|
| **1.24.0** | 内容编辑器 2.0 | 文章（即将发布、发布预览）· 账号 → 站长后台 | 块 ⇄ Markdown 无损；自动保存与草稿恢复；定时发布；模板；媒体库多尺寸；发布预览 | 迁移 0020、Cron 发布、R2 多尺寸：SKIPPED-verifiable |
| **1.25.0** | 系列与影集 2.0 | 文章（系列）· 摄影（影集、月度合集） | 系列详情页 + 阅读进度；影集章节；按月自动合集 | 会员进度同步：SKIPPED-verifiable |
| **1.26.0** | 搜索与推荐 2.0 | 文章（搜索）· 社区（发现）· 工具（⌘K） | 中文分词全文搜索 + 筛选；相关推荐去重与多样性 | D1 FTS5、语义搜索：SKIPPED-verifiable |
| **1.27.0** | 阅读与书影音 2.0 | 专题（书摘、年度书影音）· 工具（稍后读） | 书摘卡片、稍后读与进度、年度报告 | 会员同步：SKIPPED-verifiable |
| **1.28.0** | 兴趣社群 | 社区（小组） | 建组、角色、入组审批、公告、组内动态、举报 | D1 迁移：SKIPPED-verifiable |
| **1.29.0** | 摄影工具箱 | 工具（曝光、景深、黄金时刻、EXIF）· 摄影（作品灯箱曝光值） | 曝光 / 景深 / 黄金时刻计算器、本地 EXIF 查看（零网络请求）；照片取色、器材对比留到以后 | 无 |
| **1.30.0** | 实时社交 2.0 | 账号（私信：图片 / 语音、搜索）· 工具（稍后读跨设备同步） | 私信图片（替代文字必填）/ 语音、消息搜索、clientId 幂等重发与退避重连、阅读进度 + 稍后读跨设备同步；Web Push、正在输入留到以后 | D1 0022、R2、Durable Object：SKIPPED-verifiable |
| **1.31.0** | AI 创作台 2.0 | 账号 → 站长后台（AI 额度、Webhook）· 社区（发布器 AI 面板）· 技术（Webhook / ActivityPub 文档） | 六种 AI 建议（只在点击时、确认后写入，校对逐条采用）、每月额度、Webhook 签名 + 重试、ActivityPub 只读试验 | 模型密钥、真实投递、联邦、D1 0023：SKIPPED-verifiable |
| 1.31.0 | AI 创作工作台 2.0 + 开放网络 2.0 | 账号 → 站长后台 · 技术 · 文章（订阅） | AI 建议必须手动确认、预算上限；Webhook 签名；ActivityPub 只读试验 | 模型密钥、联邦、发信：SKIPPED-verifiable；付费会员等站长选定支付方后再做 |
| **1.32.0** | 平台质量基线 | 关于（使用指南 /guide/）· 全站 | 权限矩阵（后台路由自动收集）、性能预算进 CI、chromium / firefox / webkit × 1280 / 390 浏览器验收、使用指南 | 正式环境灾备演练、真实设备：SKIPPED-verifiable |
| 1.32.0（原计划） | 平台成熟版 | 全部 9 个栏目 + 关于（使用指南） | 全站 axe 0、性能预算进 CI、权限矩阵测试、稳定 API 文档 | 正式环境灾备演练：SKIPPED-verifiable |
| **1.33.0** | 视觉杂志 | 摄影（视觉杂志 /magazine/） | 封面 / 编者按 / 带页码目录；专题 · 对页 · 画廊 · 引语 · 短讯，按宽高比排版；J / K 翻篇；打印一篇一页；/api/magazine + 站长 PUT / DELETE | 后台可视化编辑推迟；D1 迁移 0024：SKIPPED-verifiable |
| **1.34.0** | 视频与声音作品 | 摄影（视频与声音 /av/） | 原生 video / audio（不自动播放）；字幕 / 文字稿是发布条件；章节 + ?t= 深链；文字稿搜索与当前句高亮；WebVTT 解析与生成；/api/av（+ captions.vtt）+ 站长 PUT / DELETE | 媒体上传到 R2、后台编辑界面推迟；D1 迁移 0025：SKIPPED-verifiable |
| **1.35.0** | 3D 与沉浸式展厅 | 摄影（沉浸式展厅 /halls/） | 平面展品列表是基线（无 JS / 无 3D 也完整）；CSS 3D 四面墙房间按需增强；减少动态效果 / 不支持 3D → 平面，可手动切换并记住；键盘导览（方向键、PageUp/Down 换墙、Home/End、Enter 近看、Esc）+ roving tabindex + aria-live 播报；无自动播放 / 自动旋转；每件展品必须有替代文字；/api/halls + 站长 PUT / DELETE | WebGL / 全景照片、后台编辑界面推迟；D1 迁移 0026：SKIPPED-verifiable |
| **1.36.0** | 摄影术语表 | 专题（术语表 /glossary/） | A–Z 首字母索引（普通锚点）；名称 / 英文 / 别名 / 拼音 / 拼音首字母即时搜索（无 JS 隐藏搜索框，列表完整）；相关术语互链且写入时校验存在；配图替代文字必填 | D1 迁移 0027：SKIPPED-verifiable |
| **1.37.0** | 修图前后对比 | 摄影（修图前后 /retouch/） | 无 JS = 并排两图 + 步骤；原生 range 滑块（aria-valuetext、Home/End、快捷位置 aria-pressed、指针拖动）；两图替代文字必填、宽高比一致 | D1 迁移 0028：SKIPPED-verifiable |
| **1.38.0** | 拍摄清单 | 工具（拍摄清单 /checklists/） | 无 JS = 可读可打印的分组清单；本机勾选（localStorage，读回丢掉未知编号）、`<progress>` + role=status 进度、两次确认清空；条目编号整份唯一、1–8 组 / 每组 1–20 项 / 最多 80 项 | D1 迁移 0029：SKIPPED-verifiable |
| **1.39.0** | 照片日历 | 摄影（照片日历 /calendar/） | 地址 = YYYY-MM；日期在当月范围内（含闰年）、每天最多一张、替代文字必填；月历 `<table>`（caption、星期 th、周一开头、前后补空）；今天 = Asia/Shanghai，`aria-current="date"`（客户端） | D1 迁移 0030：SKIPPED-verifiable |
| **1.40.0** | 课程笔记 | 专题（课程笔记 /courses/） | 课程 → 课时（≤24）/ 作业；评分量表 1–8 项、整数权重合计 100、得分 0–5 整数；加权百分制保留一位小数，有未评分项 = 未评分；等级 优秀/良好/中等/及格/不及格；学期倒序 | D1 迁移 0031：SKIPPED-verifiable |
| **1.41.0** | 作品点评 | 社区（作品点评 /critique/） | 四维度 1–5 整数分、每件 ≤12 条点评、替代文字必填；平均分一位小数 + 1–5 分票数分布（表格 + 文字）；自评对比仅浏览器端（不提交、无会员接口、无举报，范围缩减） | D1 迁移 0032：SKIPPED-verifiable |
| **1.42.0** | 扫街路线 | 摄影（扫街路线 /walks/） | 站点 2–15 个、有序、坐标合法；haversine 分段距离（米）；用时 = 距离 / 步速（2–7 km/h）+ 中间站点停留；SVG 示意图 role="img" + 文字说明，站点有序列表为基线；GPX 1.1 rtept | D1 迁移 0033：SKIPPED-verifiable |
| **1.43.0** | 色彩研究 | 摄影（色彩研究 /colors/） | 每份 3–8 色、`#rrggbb` 小写、名称必填；HSL 换算；WCAG 2 相对亮度与对比度（AAA ≥7、AA ≥4.5、AA 大字 ≥3）矩阵表格；色块文字自动选黑/白；复制色值（剪贴板，渐进增强） | D1 迁移 0034：SKIPPED-verifiable |
| **1.44.0** | 摄影人访谈 | 专题（摄影人访谈 /interviews/） | 问答 2–30 组、编号唯一、回答 1–12 段；`person.fictional` 必须为 true；引语 ≤6 条且必须逐字出自某个回答（放在出处之后）；目录 `<nav aria-label>` + `#q-id` 锚点；阅读时长 400 字/分钟 | D1 迁移 0035：SKIPPED-verifiable |
| **1.45.0** | 52 周挑战 | 社区（52 周挑战 /challenges/） | ISO 8601 周（跨年、52/53 周年份）；每周 h2 + `<time>` 周一到周日；本周 `aria-current`（Asia/Shanghai，客户端）；本地勾选 localStorage + role=status 进度；周次范围/递增/链接校验 | D1 迁移 0036：SKIPPED-verifiable |
| **1.46.0** | 胶片记录 | 工具（胶片记录 /film/） | 推拉档数 1/3 档、显影 ×1.3/×0.8 每档估算；互易律 Tc = Tm^p（>1 秒）；补偿表 + 逐张记录表（caption/th scope、可聚焦滚动区）；`<output>` 计算器（JS） | D1 迁移 0037：SKIPPED-verifiable |
| **1.47.0** | 构图辅助线 | 摄影（构图辅助线 /composition/） | 三分 / 黄金分割 / 对角线几何按照片像素；SVG 线组默认 hidden，`aria-pressed` 切换（JS）；兴趣点方位 + 最近交点距离文字为基线；坐标 0–1、辅助线不重复校验 | D1 迁移 0038：SKIPPED-verifiable |
| **1.48.0** | 投稿与展览征集 | 社区（投稿与展览征集 /calls/） | 截止时间必须带时区并按原时区显示；剩余天数向上取整、7 天内即将截止；加载时重算一次（无计时器）并归档；data: `.ics`（CRLF、转义、75 字节折行、VALARM）；主办方必须标明虚构 | D1 迁移 0039：SKIPPED-verifiable |
| **1.49.0** | 作品幕后 | 摄影（作品幕后 /behind/） | 布光示意 SVG role=img + title/desc + 同文 figcaption（文字描述必填）；光源有向角度（左正右负、180° 逆光）与光位名称；参数范围/快门写法/坐标 0–100 校验；器材 → /gear/、术语 → /glossary/:slug/（示例术语存在性单测） | D1 迁移 0040：SKIPPED-verifiable |
| **1.50.0** | 毕业作品集（里程碑） | 摄影（毕业作品集 /portfolio/） | 策展序列 3–24 件、序号从 1 起连续；figure + 「n / N」说明行；打印 break-before: page 一页一件；1.36–1.49 共 14 个入口（版本连续、路由已注册单测）；作者必须标明虚构 | D1 迁移 0041：SKIPPED-verifiable |
| **1.51.0** | 兴趣圈子 | 社区（兴趣圈子 /circles/） | content-kit 字段表校验（web=worker）；守则、圈主、帖子倒序；加入 / 退出 aria-pressed + 本机成员数 +1；列表「已加入」标记与筛选；示例全部虚构 | D1 迁移 0042：SKIPPED-verifiable |
| **1.52.0** | 问答区 | 社区（问答区 /qa/） | 采纳优先 + 票数排序；回答编号唯一、采纳必须存在；赞同 / 反对 aria-pressed、改票 / 取消；「全部 / 待解决 / 已解决」筛选；示例全部虚构 | D1 迁移 0043：SKIPPED-verifiable |
| **1.53.0** | 投票与小测验 | 社区（投票与小测验 /polls/） | progress 结果条；一机一票（localStorage）；测验每题恰好一个正确答案、解析不剧透、得分；投票不能标正确答案；示例全部虚构 | D1 迁移 0044：SKIPPED-verifiable；服务器端计票 SKIPPED |
| **1.54.0** | 关注与动态流 | 社区（关注与动态流 /activity/） | 多人动态合并时间线（mergeFeed）；成员页时间线；关注 aria-pressed + 本机关注者 +1；「只看我关注的」；示例全部虚构 | D1 迁移 0045：SKIPPED-verifiable |
| **1.55.0** | 接龙写作 | 社区（接龙写作 /relay/） | 序号连续、同一作者不能连续两段、段数上限；续写表单（字数提示、规则校验、本机保存 / 删除）；已完结故事无表单；示例全部虚构 | D1 迁移 0046：SKIPPED-verifiable；服务器端收稿 SKIPPED |
| **1.56.0** | 活动与聚会 | 社区（活动与聚会 /meetups/） | .ics（北京时间 → UTC、转义、CRLF、data: 链接无需 JS）；报名单选本机占名额、满员不可参加；按当前时间标「已结束」；示例全部虚构 | D1 迁移 0047：SKIPPED-verifiable；服务器端报名 SKIPPED |
| **1.57.0** | 读书会 | 专题（读书会 /book-club/） | 周次连续、日期递增、讨论编号唯一；Asia/Shanghai 今天的当前周（aria-current）；本机阅读进度条；示例全部虚构 | D1 迁移 0048：SKIPPED-verifiable |
| **1.58.0** | 话题广场 | 社区（话题广场 /threads/） | 三种排序（置顶优先）、标签 aria-pressed 多选取交集、热度公式、楼层与只看楼主；示例全部虚构 | D1 迁移 0049：SKIPPED-verifiable |
| **1.59.0** | 依赖升级与图标体系 | 全站（图标、App 图标）· 技术（MCP） | Motionary 13.5 → 17.17（doctor --v17 无发现、首屏不变）；MCP 协议修订 2026-07-28（server/discover、_meta 信封、标准请求头 -32020 / -32022、resultType、ttlMs / cacheScope）与 2025 握手修订并存，官方 MCP 客户端 v2 e2e 两条路径；mcp-gateway v17（schema v13，CI Node 24）；35 个栏目图标、同栏目不重复与图标存在性单测、纯路径 App 图标 + favicon.ico | 正式环境 MCP 2026 联调：SKIPPED-verifiable |
| **1.60.0** | 内容栏目按路由懒加载 | 全站（性能） | 26 个内容栏目视图按路由 import()（route-views.ts），render.ts 对 core 只剩 import type（route-slugs.ts）；首屏 JS 227.1 → 184.7 KB，预算降回 195；预渲染 / 单测一次性加载全部视图；离线保留预渲染内容 | 无 |
| **1.61.0** | 共享核心包 | 全站（工程） | web 与 worker 的 50 个共用模块合并为 packages/core（@blog/core），412 处导入改为 @blog/core/<模块>，47 处「逐字相同」断言换成同名副本 / 相对引用 / 包内零依赖 / 版本一致四道守卫；产物与行为不变 | 无 |
| **1.62.0** | 工具链 | 全站（CI、依赖） | Playwright 1.65.1 + axe-core 4.14.1，browser 任务回到 ubuntu-latest（三引擎 CI 通过）；vite 8.4、wrangler 4.169、workers-types、zod 4.6.7、marked 18.3、dompurify 3.5；工具链守卫单测；vitest 5 / happy-dom 21 / TypeScript 7 记为后续 | 无 |
| **1.63.0** | 通用内容后台 | 站长后台（内容栏目）· 技术（MCP） | 26 个内容栏目共用后台：字段表 / 数据结构生成表单 + JSON 编辑、与 Worker 同一份校验实时检查（aria-invalid、问题定位）、前台视图预览、复制 / 删除 / 导出导入；MCP list_content / get_content / upsert_content / delete_content；栏目登记表 content-sections（core）+ content-registry（worker），26 段站长路由改为遍历；JS 总量预算 690 → 710（只增懒加载块） | 无 |
| **1.64.0** | MCP 扩展能力 | 技术（MCP） | 删除 / 覆盖前确认（2026 多轮请求 + 表单 elicitation，拒绝 / 取消不执行，老客户端不变）；MCP Apps 预览卡片（ui://winston-blog/preview.html，官方 AppBridge 验收）；Skills over MCP 技能 blog-content（SKILL.md + 26 份栏目字段说明，sha256 摘要，官方 SkillsClient 验收）；栏目表加公开路径，新建模板移入 @blog/core | Tasks 扩展：SKIPPED（官方 SDK 2.4 无 2026 Tasks 运行时） |
| **1.65.0** | AI 爬虫策略与 Markdown 副本 | 站长后台（展示设置）· 全站（robots.txt、llms.txt、index.md） | 设置 ai（train / answer / llmsTxt，默认不允许训练、允许问答），robots.txt 写 Content Signals 与训练 / 问答两组爬虫，后台实时预览；文章与 26 个栏目条目的 Markdown 副本（rel=alternate）、llms.txt；字段中文名补齐并移入 core；首屏 JS 只多 0.1 KB | Search for Agents / Markdown for Agents / pay per crawl：SKIPPED（见 docs/ai-crawlers.md） |
| **1.66.0** | 照片来源凭证（C2PA） | 摄影（影集）· 站长后台（写文章） | 上传前在浏览器里验证内嵌的 C2PA 凭证（官方 c2pa-web 按需加载，不发网络请求，不取远程凭证），摘要随影集照片保存、页面「内容凭证」小标签；无效凭证提醒；AI 来源与训练声明；不做 AI 图检测；CSP 放开 wasm-unsafe-eval 与 blob: Worker；JS 总量预算 710 → 730 | 保留原文件 / 信任列表 / 会员作品：SKIPPED（见 docs/content-credentials.md） |
| **1.67.0** | 个人主页 2.0（成员主页与成就） | 社区（成员主页与成就 /members/） | 8 枚成就规则（BADGES）与进度条；加入日期 / 被采纳数校验；链接只允许 https + nofollow ugc；只看已获得、排序；按 1.66 结构：@blog/core、懒加载视图、通用后台 / MCP 登记、Markdown 副本；示例全部虚构 | D1 迁移 0050：SKIPPED-verifiable；真实账号统计 SKIPPED |
| **1.68.0** | 社区周刊 | 专题（社区周刊 /weekly/） | 每周一期，从成员动态自动组稿（assembleIssue）；周一起始、类型不重复、动态落在本周内；只看我关注的人；示例全部虚构 | D1 迁移 0051：SKIPPED-verifiable；邮件推送 SKIPPED |
| **1.69.0** | 链接分享 | 社区（链接分享 /bookmarks/） | https 链接、标签 1–4、推荐语 1–4 段、讨论 0–50；排序；nofollow ugc；点赞只存本机；示例全部虚构 | D1 迁移 0052：SKIPPED-verifiable |
| **1.70.0** | 树洞 | 社区（树洞 /treehole/） | 匿名纸条，moderate 挡住可识别信息；先审核再公开；抱抱只存本机；示例全部虚构 | D1 迁移 0053：SKIPPED-verifiable |
| **1.71.0** | 互助交换 | 社区（互助交换 /swap/） | 提供 / 需要、类别、方式（交换 / 免费 / 借用）；筛选与只看进行中；我感兴趣只存本机；示例全部虚构 | D1 迁移 0054：SKIPPED-verifiable |
| **1.72.0** | 生活专栏 | 专题（生活专栏 /life/） | 菜谱（食材表、按人数换算、步骤勾选）/ 游记（按天行程）；换算与勾选只存本机；示例全部虚构 | D1 迁移 0055：SKIPPED-verifiable |

每一版的固定流程：先写失败的测试（保存失败日志）→ 实现 → web / worker 单元测试 → 新的 E2E（1280 浅色 + 390 深色，axe 0）→
全量回归 → README / CHANGELOG / 版本号 → PR + CI（含 Pages 敏感字符串检查）→ squash 合并 → 发布 + `chore-freeze-1nn` → 线上验证。
| **1.73.0** | 社区守则与治理 | 社区（社区守则与治理 /guidelines/） | 守则章节（条文、示例、处理方式）/ 治理透明度看板 / 本机举报表单（检查通过只存本机）；示例全部虚构 | D1 迁移 0056：SKIPPED-verifiable |
| **1.74.0** | 习惯打卡 | 社区（习惯打卡 /habits/） | 公开打卡挑战 / Asia/Shanghai 日界的连续天数 / 本机打卡与补卡规则 / 参与者排行；示例全部虚构 | D1 迁移 0057：SKIPPED-verifiable |
| **1.75.0** | 社区维基 | 社区（社区维基 /wiki/） | 协作词条 / 修订历史与逐段差异对比 / [[互链]] 校验与被引用；示例全部虚构 | D1 迁移 0058：SKIPPED-verifiable |
| **1.76.0** | 同城与校园 | 社区（同城与校园 /local/） | 城市 / 校园分版 / 推荐榜与本地帖 / 本机「我的分版」与投票；地名必须带「虚构」 | D1 迁移 0059：SKIPPED-verifiable |
| **1.77.0** | 每日一问 | 专题（每日一问 /prompts/） | 每天一个话题 / 往期按月归档 / 地址即日期的深链 / 北京时间日界 / 本机回答草稿与连续天数；示例全部虚构 | D1 迁移 0060：SKIPPED-verifiable |
| **1.78.0** | 推荐清单 | 专题（推荐清单 /lists/） | 书影音 / 工具 / 好物清单 / 条目按整理人排序 / 本机收藏与自己调整顺序（可还原）；示例全部虚构 | D1 迁移 0061：SKIPPED-verifiable |
| **1.79.0** | 时间胶囊 | 专题（时间胶囊 /capsule/） | 写给未来的信 / 没到期正文不出服务端 / 按时区 0 点开启 / .ics 日历提醒；示例全部虚构 | D1 迁移 0062：SKIPPED-verifiable |
| **1.80.0** | 社区导航（里程碑） | 社区（社区导航 /explore/） | 导览路线（每一站必须是已登记的栏目入口）/ 1.67–1.80 新增栏目一览与版本连续单测 / 本机兴趣排序；示例全部虚构 | D1 迁移 0063：SKIPPED-verifiable |
| **1.81.0** | 粒子成员卡片 | 社区（成员主页与成就 /members/） | 成员头像 halftone 网点 → 粒子散开 → 彩色照片的悬停 / 聚焦 / 点按动效（懒加载 canvas 模块，首屏 JS 不变）/ 可选 avatar 字段与校验 / 无 JS 与减少动态效果显示静态照片；示例头像为 AI 生成的虚构人像 | 无新迁移；Cloudflare 部署：SKIPPED-verifiable |
| **1.82.0** | 笔友信 | 社区（笔友信 /penpals/） | 慢信件 / 按距离算在途天数（在途正文不出服务端）/ 公开信箱与私信分开 / 按兴趣配对排序（本机）；示例全部虚构 | D1 迁移 0064：SKIPPED-verifiable |
| **1.83.0** | 观影追剧记录 | 社区（观影追剧记录 /watchlog/） | 片单 / 集数打卡与进度（本机）/ 公开短评与默认折叠的防剧透长评；示例全部虚构 | D1 迁移 0065：SKIPPED-verifiable |
| **1.84.0** | 游戏组队 | 社区（游戏组队 /squads/） | 按游戏 / 平台 / 段位找队友、开始时间时区换算、时间一到自动关闭、「我感兴趣」（本机）；⌘K 关键词懒加载；示例全部虚构 | D1 迁移 0066：SKIPPED-verifiable |
| **1.85.0** | 心愿墙 | 社区（心愿墙 /wishes/） | 小心愿卡片、「我来帮忙」认领（本机）、实现后晒结果、只看待实现；举报与审核沿用社区守则；预算 810→850 / 150→160；示例全部虚构 | D1 |
| **1.86.0** | 线上自习室 | 社区（线上自习室 /study/） | 番茄钟共学房间、按开始时刻推算的计时、今日目标勾选、本机专注记录（今日 / 近 7 天 / 连续天数）；举报与审核沿用社区守则；示例全部虚构 | D1 |
| **1.87.0** | 趣味测验 | 社区（趣味测验 /quiz/） | 选择题测验、交卷判分与解析、答案默认折叠（没有 JS 也能看）、本机最好成绩与次数、可复制成绩文字；示例全部虚构 | D1 |
| **1.88.0** | 正反方辩论 | 社区（正反方辩论 /debates/） | 辩题正反两栏发言、读前读后立场投票与前后对比、发言按时间 / 赞同排序（没有 JS 也能读完）；示例全部虚构 | D1 |
| **1.89.0** | 新人引导 | 社区（新人引导 /welcome/） | 新成员上手清单：3–8 步、站内链接白名单、结伴人一句话、本机勾选进度与剩余时间（没有 JS 也能读完）；示例全部虚构 | D1 |
| **1.90.0** | 年度回顾 | 社区（年度回顾 /year/） | 社区的一年：年度数据、按月份排的大事、站内链接白名单、致谢、本机「我也在」标记；示例全部虚构 | D1 |
| **1.91.0** | 节日边框与节日勋章 | 首页卡片 / 好朋友 | 节日卡片边框（六种配色，按日期自动触发、减少动态效果时静止）、农历节日每年自动换算、节日期间登录领永久节日勋章（服务器判断时间） | D1 |
| **1.92.0** | Claude 连接器（MCP OAuth） | 站长后台 / MCP | `/mcp` 支持 MCP 授权规范的 OAuth 2.1：Claude 自定义连接器只填地址，站长在授权页输入后台密码 + 二次验证后连接；PKCE、令牌轮换与重放吊销、后台可撤销 | D1 |
| **1.93.0** | Motionary 18 与 Sigilrail 18 | 全站动效 · 技术（MCP 网关） | Motionary 17.17 → 18.5，全站按需加 18 个组件（液态玻璃提示 / 按钮、滚动数字、MCP 写作台、文末烟花、归档热力图、标签云、404 小兔子、关于页动效橱窗），首屏不变、减少动态效果时不加载；日期选择和分页统一钴蓝；mcp-gateway → Sigilrail 18（schema v13） | — |
| **1.94.0** | 节日日历扩充与选举见证者勋章 | 首页卡片 / 好朋友 | 内置 30 个节日（中国传统、节气、美国与西方节日）默认全开、按访客本地日期触发；第几个星期几与节气日期写法；四种新边框（纪念日静止、不出横幅）；同日多节日都发勋章；美国选举日中立「见证者」勋章，选举日后台可改 | D1 |
| **1.95.0** | 账号安全修补 | 好朋友 / MCP / 留言板 | 被站长限制的会员不能再发文章评论；邮箱验证码输错次数按邮箱（24 小时 10 次）和 IP（1 小时 20 次）累计、重发不清零；admin 角色的会员令牌最高只到社区审核，站长全权限只来自密码 + 二次验证授权的连接器；留言板每个 IP 10 分钟最多 3 条 | — |
| **1.112.0** | 自动开发日志草稿 | 站长后台 / MCP / 开发日志 | Motionary、Sigilrail 每发一个正式 Release，定时任务（每个仓库每小时一次，ETag）生成一篇「开发日志」草稿：中文开头 + 按小节整理的更新要点 + 对比链接；配了 AI 时正文写成中文。只存草稿、从不发布；一个版本只处理一次，首次检查不补旧版本，预发布跳过。后台「自动开发日志」面板、MCP `list_devlog_releases` / `sync_devlogs` / `draft_devlog` | D1 迁移 0091（只做加法）；不需要新密钥（可选 GITHUB_TOKEN） |
| **1.112.1** | 自动开发日志：限流时改读订阅源 | 开发日志 | GitHub 公开 API 的额度按 Cloudflare 共用出口 IP 计算，常被别的网站用完；API 失败时改读 github.com 的 releases.atom（不占额度、不要密钥），正文 HTML 转回 Markdown，生成规则不变；漏掉的 Motionary 18.8.0 上线后自动补草稿 | 无迁移；不需要新密钥 |
| **1.113.0** | 作品展示 | 项目（开源项目 /opensource/#showcase） | 四件作品按真实进度展示：唱片机（能放歌的唱片箱，曲子现场合成）、悬崖海景庄园与雪見の湯（真模型、离线算好的光照，可走进去看、拨日夜、整屏）、问道残卷（只写进度）。交互、3D 代码和模型都按需下载；说明见 docs/showcase.md | 无迁移；不需要新密钥 |
