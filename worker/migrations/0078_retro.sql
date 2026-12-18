-- L98 / v1.98.0 每周复盘（只做加法）：一篇每周复盘一行，整份存成 JSON（retro-core.validateItem 校验后写入）；「复盘收藏」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS retro (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_retro_status_date ON retro (status, date DESC, slug);
