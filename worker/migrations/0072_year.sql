-- L90 / v1.90.0 年度回顾（只做加法）：一个引导一行，整份存成 JSON（year-core.validateItem 校验后写入）；完成进度只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS year (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_year_status_date ON year (status, date DESC, slug);
