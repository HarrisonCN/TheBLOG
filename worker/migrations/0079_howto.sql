-- L99 / v1.99.0 经验帖（只做加法）：一篇经验帖一行，整份存成 JSON（howto-core.validateItem 校验后写入）；「有用清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS howto (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_howto_status_date ON howto (status, date DESC, slug);
