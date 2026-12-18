-- L108 / v1.108.0 实习求职经验（只做加法）：一份求职经历一行，整份存成 JSON（careers-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS careers (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_careers_status_date ON careers (status, date DESC, slug);
