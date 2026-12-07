-- L74 / v1.74.0 习惯打卡（只做加法）：一条一行，正文整份存成 JSON（habits-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS habits (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_habits_status_date ON habits (status, date DESC, slug);
