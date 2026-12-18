-- L101 / v1.101.0 搭子帖（只做加法）：一条搭子帖一行，整份存成 JSON（studybuddy-core.validateItem 校验后写入）；「想约清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS studybuddy (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_studybuddy_status_date ON studybuddy (status, date DESC, slug);
