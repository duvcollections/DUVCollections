-- Editable homepage (draft/published JSON) and images uploaded from admin.
CREATE TABLE IF NOT EXISTS site_content (
  key          TEXT PRIMARY KEY,
  draft        TEXT,
  published    TEXT,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by   TEXT,
  published_at TEXT
);

-- Images are resized in the browser before upload (max 1600px, WebP), so a
-- row stays far below D1's 2 MB limit.
CREATE TABLE IF NOT EXISTS media (
  id          TEXT PRIMARY KEY,
  mime        TEXT NOT NULL,
  bytes       BLOB NOT NULL,
  width       INTEGER,
  height      INTEGER,
  label       TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  created_by  TEXT
);
