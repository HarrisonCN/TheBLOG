-- L116 / v1.116.0 我的开发环境（只做加法）：一条环境一行，整份存成 JSON（uses-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS uses (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_uses_status_date ON uses (status, date DESC, slug);
