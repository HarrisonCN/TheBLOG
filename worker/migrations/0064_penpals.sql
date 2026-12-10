-- L82 / v1.82.0 笔友信（只做加法）：一封信一行，整份存成 JSON（penpals-core.validateItem 校验后写入）；box = open（公开信箱）/ private（私信，只有站长接口看得到）
CREATE TABLE IF NOT EXISTS penpals (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  box TEXT NOT NULL DEFAULT 'open',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_penpals_status_box_date ON penpals (status, box, date DESC, slug);
