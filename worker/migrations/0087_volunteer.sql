-- L107 / v1.107.0 志愿与公益（只做加法）：一次志愿活动一行，整份存成 JSON（volunteer-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS volunteer (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_volunteer_status_date ON volunteer (status, date DESC, slug);
