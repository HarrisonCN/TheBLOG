-- L118 / v1.118.0 事故复盘（只做加法）：一条复盘一行，整份存成 JSON（goodfirst-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS goodfirst (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goodfirst_status_date ON goodfirst (status, date DESC, slug);
