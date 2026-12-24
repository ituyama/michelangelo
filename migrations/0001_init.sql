-- Michelangelo: people, their sessions, the pieces they post, likes, comments and reports.
CREATE TABLE users (
  id TEXT PRIMARY KEY,            -- the X account id
  username TEXT NOT NULL,         -- @handle
  name TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,          -- sha-256 of the cookie value; the value itself is never stored
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE works (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  code TEXT NOT NULL,             -- the body, as the editor's share code
  image BLOB NOT NULL,
  image_type TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX works_new ON works(hidden, created_at DESC);
CREATE INDEX works_top ON works(hidden, likes DESC, created_at DESC);
CREATE INDEX works_user ON works(user_id, created_at DESC);
CREATE TABLE likes (
  work_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (work_id, user_id)
);
CREATE INDEX likes_user ON likes(user_id);
CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX comments_work ON comments(work_id, created_at);
CREATE INDEX comments_user ON comments(user_id, created_at);
CREATE TABLE reports (
  kind TEXT NOT NULL,             -- 'work' or 'comment'
  target TEXT NOT NULL,
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (kind, target, user_id)
);
