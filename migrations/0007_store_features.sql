-- Reviews, back-in-stock alerts, customer accounts, newsletter, second cart
-- reminder and returns. Additive only.

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sku         TEXT NOT NULL,
  session_id  TEXT NOT NULL,              -- the paid order that proves the purchase
  email       TEXT NOT NULL,
  name        TEXT NOT NULL,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title       TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, sku)
);
CREATE INDEX IF NOT EXISTS idx_reviews_sku ON reviews (sku, status);

CREATE TABLE IF NOT EXISTS stock_alerts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sku         TEXT NOT NULL,
  email       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  notified_at TEXT,
  UNIQUE (sku, email)
);

CREATE TABLE IF NOT EXISTS customer_codes (
  email       TEXT PRIMARY KEY,
  code_hash   TEXT NOT NULL,
  expires_at  INTEGER NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS customer_sessions (
  token_hash  TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  expires_at  INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS customer_addresses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL,
  name        TEXT NOT NULL,
  line1       TEXT NOT NULL,
  line2       TEXT NOT NULL DEFAULT '',
  city        TEXT NOT NULL,
  state       TEXT NOT NULL,
  zip         TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  is_default  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_addr_email ON customer_addresses (email);

CREATE TABLE IF NOT EXISTS newsletter (
  email        TEXT PRIMARY KEY,
  status       TEXT NOT NULL DEFAULT 'subscribed',   -- subscribed | unsubscribed
  token        TEXT NOT NULL,                        -- for one-click unsubscribe
  source       TEXT NOT NULL DEFAULT 'footer',
  consent_at   TEXT NOT NULL DEFAULT (datetime('now')),
  unsub_at     TEXT
);
CREATE TABLE IF NOT EXISTS campaigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  subject     TEXT NOT NULL,
  preheader   TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'draft',          -- draft | sent
  sent_at     TEXT,
  sent_count  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  created_by  TEXT
);

-- First reminder goes when the 3-hour checkout expires; the second at 24 h.
CREATE TABLE IF NOT EXISTS cart_followups (
  session_id   TEXT PRIMARY KEY,
  email        TEXT NOT NULL,
  name         TEXT,
  restore      TEXT NOT NULL,
  items        TEXT NOT NULL,                       -- JSON
  due_at       INTEGER NOT NULL,                    -- unix seconds
  sent_at      INTEGER
);

CREATE TABLE IF NOT EXISTS returns (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   TEXT NOT NULL,
  order_ref    TEXT NOT NULL,
  email        TEXT NOT NULL,
  items        TEXT NOT NULL,                       -- JSON [{title, qty}]
  reason       TEXT NOT NULL,
  details      TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'requested',   -- requested | approved | rejected | received | refunded
  label_url    TEXT,
  tracking     TEXT,
  label_cost   REAL,
  note         TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_returns_status ON returns (status, created_at DESC);
