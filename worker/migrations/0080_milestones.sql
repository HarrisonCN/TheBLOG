-- L100 / v1.100.0 里程碑（只做加法）：一条里程碑一行，整份存成 JSON（milestones-core.validateItem 校验后写入）；「鼓掌清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS milestones (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_milestones_status_date ON milestones (status, date DESC, slug);
