-- L88 / v1.88.0 正反方辩论（只做加法）：一个辩题一行，整份存成 JSON（debate-core.validateItem 校验后写入）；投票只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS debate (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_debate_status_date ON debate (status, date DESC, slug);
