-- L89 / v1.89.0 新人引导（只做加法）：一个引导一行，整份存成 JSON（welcome-core.validateItem 校验后写入）；完成进度只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS welcome (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_welcome_status_date ON welcome (status, date DESC, slug);
