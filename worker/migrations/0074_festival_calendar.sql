-- L92 / v1.92.0 内置节日日历设置（只做加法）：是否启用内置日历、关掉的内置节日、指定的美国选举日，一行 JSON
-- 不改、不删任何旧表和旧数据；旧版 Worker 不读这张表照常运行。没有这行 = 内置日历全开、选举日自动。
-- 回滚 = Worker 换回 1.91.0（表留着无害，确实要删：DROP TABLE festival_calendar;）
CREATE TABLE IF NOT EXISTS festival_calendar (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  data       TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);
