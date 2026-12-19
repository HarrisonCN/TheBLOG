-- 会员投稿到栏目（只做加法）：作品（user_posts）多一列 section = 投到的社区栏目 key（@blog/core/content-sections 的 MEMBER_SECTIONS），
-- 没投到栏目的作品为 NULL。旧代码不读这一列，照常运行；回滚时这一列可以保留（旧代码忽略），SQLite 3.35+ 也可 ALTER TABLE … DROP COLUMN。
ALTER TABLE user_posts ADD COLUMN section TEXT;
CREATE INDEX IF NOT EXISTS idx_user_posts_section ON user_posts (section, published_at DESC, id DESC);
