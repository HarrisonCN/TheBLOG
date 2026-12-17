-- L91 / v1.91.0 节日勋章（只做加法）：节日期间登录领取的永久小勋章，一人一个节日一年一枚；名字与边框在领取时存下，之后改节日不影响已发的勋章
-- 不改、不删任何旧表和旧数据，旧版 Worker 不读这张表照常运行；回滚 = Worker 换回 1.90.0（表留着无害，确实要删：DROP TABLE festival_badges;）
CREATE TABLE IF NOT EXISTS festival_badges (
  member_id   INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  festival_id TEXT    NOT NULL,
  year        INTEGER NOT NULL,
  name        TEXT    NOT NULL,
  frame       TEXT    NOT NULL DEFAULT 'fireworks',
  granted_at  TEXT    NOT NULL,
  PRIMARY KEY (member_id, festival_id, year)
);
CREATE INDEX IF NOT EXISTS idx_festival_badges_member ON festival_badges (member_id, granted_at);
