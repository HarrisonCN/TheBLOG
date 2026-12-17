# 节日卡片边框与节日勋章（L91 · 1.91.0）

节日期间，首页的大卡片、精选卡片和各页面的瓷砖会多一圈节日配色的细描边，大卡片左上角挂一个小装饰；已登录的好朋友在节日期间打开网站（或登录）会领到一枚当年的**节日勋章**，永久保存。节日由日期自动触发，不用手动开关。

## 节日日历

- **日期写法**：`MM-DD`（每年）、`YYYY-MM-DD`（只在那一年）、农历 `L月-日`（每年自动换算成公历）。除夕写 `L12-30`，腊月是小月时自动取廿九；闰月不算（节日都在正月里过）。
- **农历换算**：`packages/core/src/festival-core.ts` 带 2000–2100 年的农历历表（香港天文台口径），与天文台公布的日期逐年一致（单测抽查 2024–2033 的春节和 2026–2027 的中秋、端午、七夕、元宵）。浏览器自带的 `Intl` 中国历在个别年份有误（如 2027、2030 年的春节），所以不用它。
- **公开接口** `GET /api/festivals`：每个节日附上 `occurrences`（去年 / 今年 / 明年的开始日期，农历已换算），前端按它判断今天是不是节日，所以首屏不用带农历表。按哪个时区算「今年」由 Worker 变量 `SITE_TZ` 决定（默认 `Asia/Shanghai`，不用配置）。
- **新字段（都可选）**：`frame` 卡片边框（`xmas` 圣诞松绿 + 金 + 莓红、`lunar` 新春朱红 + 金、`moon` 月色银 + 淡金、`love` 心动玫瑰粉、`halloween` 南瓜橙 + 炭灰、`fireworks` 烟火冰蓝 + 钴蓝；不填按横幅主题 `theme`）、`badge`（`false` = 这个节日不发勋章）。
- **后台**：「节日」页可以写农历日期、选卡片边框、关掉勋章；「补全推荐节日」一键加上元旦、情人节、春节、元宵、劳动节、端午、七夕、中秋、国庆、万圣节、圣诞节里还没有的（只加不改）。MCP `set_festivals` 同样接受这些字段。
- **预览**：任何页面加 `?festival=<id>`（如 `?festival=christmas`）就把那个节日临时挪到今天，横幅、瓷砖、边框和勋章领取都按它来，只影响本次浏览。

## 卡片边框

- 全部是 CSS（`web/src/festival.css`），只有正在过节时才下载（约 3 KB gzip），首屏 JS / CSS 预算不变。
- `<html data-fest-frame="…">` 时生效：`.panel` `.side-card` `.fcard` `.tile`（带背景图的瓷砖除外）的边框换成 1.5px 的节日渐变描边，`.panel` `.side-card` 左上角加一个 26px 的小装饰（冬青、灯笼、月牙、心、南瓜、烟花）；深色模式有单独的配色。
- 动效克制：描边只在鼠标移上去（或键盘焦点在卡片里）时缓慢流动，小装饰 5 秒轻轻晃一下；系统开启「减少动态效果」时全部静止；打印时不显示。

## 节日勋章

- **发放**：节日期间登录（邮箱验证码、Google、Passkey 都算），或已登录的好朋友打开网站时，由服务器判断此刻是不是节日，是就发一枚；一人一个节日一年一枚（重复领取不重复发）。
- **防改时钟**：判断用服务器时间，只要地球上任一处（UTC-12 到 UTC+14）还在节日里就算，不看浏览器的本地时钟。
- **永久**：勋章领取时把节日名字和边框样式存下来，之后改名或删掉这个节日，已发的勋章不变；删除好朋友账号时一起删除。
- **显示**：「加入好朋友」页登录后显示「节日勋章」；公开主页（社交 ID）的徽章区多一栏「节日勋章」；刚领到时右下角提示一次。
- **接口**：`GET /api/members/me/festival-badges`（我的勋章）、`POST /api/members/me/festival-badges/claim`（领取，每人每小时最多 30 次），`GET /api/social/users/:u/badges` 的返回多一个 `festival` 数组。都用好朋友的 Bearer 令牌。

## 数据与上线

- **D1 迁移** `0073_festival_badges.sql`：只新增一张表 `festival_badges`（主键 `member_id + festival_id + year`），不改、不删任何旧表和旧数据。旧版 Worker 不读这张表，迁移后照常运行；新 Worker 在还没跑迁移时也不报错（登录照常，勋章接口返回空列表）。
- **已有节日数据不会被改动**：线上库里原来那份节日列表原样保留，边框按各节日的 `theme` 自动选（圣诞节已经是 `xmas`）。想用农历自动换算，在后台点「补全推荐节日」，或把年份写死的农历节日改成 `L月-日`。
- **上线步骤（手动 wrangler）**：

  ```powershell
  # 1. 拉代码（保住本地 wrangler.jsonc 里真实的 database_id）
  git stash; git pull; git stash pop
  npm ci
  # 2. 备份线上数据库
  npx wrangler d1 export blog --remote --output backup-before-0073.sql
  # 3. 只做加法的迁移（新增 festival_badges 表）
  cd worker; npx wrangler d1 migrations apply blog --remote
  npx wrangler d1 execute blog --remote --command "PRAGMA foreign_key_check; PRAGMA quick_check;"
  # 4. 部署 Worker
  npx wrangler deploy; cd ..
  # 5. 构建并部署前端（换成你的域名）
  $env:BLOG_API_URL="https://你的博客地址"; $env:BLOG_SITE_URL="https://你的博客地址/"; npm run build
  npx wrangler pages deploy web/dist --project-name winston-blog --branch main   # 项目名换成你在 Cloudflare 上建的 Pages 项目
  ```

- **回滚**：把 Worker 和前端换回 1.90.0 即可，`festival_badges` 表留着无害；确实要删：`npx wrangler d1 execute blog --remote --command "DROP TABLE festival_badges;"`（会删掉已发的勋章）。数据库出问题时用第 2 步的备份或 D1 Time Travel 恢复，见 [ops.md](ops.md)。
