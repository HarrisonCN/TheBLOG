-- L86 / v1.86.0 线上自习室（只做加法）：一间自习室一行，整份存成 JSON（study-core.validateItem 校验后写入）；计时、目标勾选和专注记录只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS study (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_study_status_date ON study (status, date DESC, slug);
