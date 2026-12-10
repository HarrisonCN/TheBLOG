-- L84 / v1.84.0 游戏组队（只做加法）：一个组队帖一行，整份存成 JSON（squads-core.validateItem 校验后写入）；「我感兴趣」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS squads (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_squads_status_date ON squads (status, date DESC, slug);
