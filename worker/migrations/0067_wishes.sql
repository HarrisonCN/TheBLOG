-- L85 / v1.85.0 心愿墙（只做加法）：一个心愿一行，整份存成 JSON（wishes-core.validateItem 校验后写入）；「帮你实现」认领只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS wishes (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wishes_status_date ON wishes (status, date DESC, slug);
