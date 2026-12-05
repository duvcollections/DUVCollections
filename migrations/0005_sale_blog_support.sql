-- Sale prices, featured products, blog and support inbox.
-- Additive only: no existing column or row is changed.

-- The "was" price. A product is on sale when this is set and above `price`.
ALTER TABLE products ADD COLUMN compare_at_price REAL;
-- Shown in the Featured section. 0/1.
ALTER TABLE products ADD COLUMN featured INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS blog_posts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  excerpt      TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL DEFAULT '',       -- Markdown-lite: ## headings, - lists, blank-line paragraphs, [text](url)
  cover        TEXT,                            -- image URL or /products/… path
  tag          TEXT NOT NULL DEFAULT 'Guides',
  status       TEXT NOT NULL DEFAULT 'draft',   -- draft | published
  published_at TEXT,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  author       TEXT NOT NULL DEFAULT 'DUV Collections'
);
CREATE INDEX IF NOT EXISTS idx_blog_status ON blog_posts (status, published_at DESC);

-- One thread per customer conversation. `token` lets the customer's reply
-- link and the admin view find the same thread without exposing ids.
CREATE TABLE IF NOT EXISTS support_threads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,
  email       TEXT NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  subject     TEXT NOT NULL,
  topic       TEXT NOT NULL DEFAULT 'general',
  order_ref   TEXT,
  status      TEXT NOT NULL DEFAULT 'open',     -- open | answered | closed
  source      TEXT NOT NULL DEFAULT 'form',     -- form | email
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_support_status ON support_threads (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS support_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id   INTEGER NOT NULL REFERENCES support_threads (id),
  direction   TEXT NOT NULL,                    -- in (customer) | out (us)
  author      TEXT NOT NULL,                    -- customer email, or staff email
  body        TEXT NOT NULL,
  message_id  TEXT,                             -- email Message-ID, for threading
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_support_msgs ON support_messages (thread_id, id);
