-- Monitoring alerts, eBay sync state, and order cost records for accounting.
CREATE TABLE IF NOT EXISTS alerts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  key          TEXT NOT NULL,                 -- dedupe: one open alert per key
  severity     TEXT NOT NULL,                 -- urgent | warn | info
  title        TEXT NOT NULL,
  detail       TEXT NOT NULL DEFAULT '',
  link         TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at  TEXT,
  emailed_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_alerts_open ON alerts (resolved_at, severity);
CREATE TABLE IF NOT EXISTS ops_state (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ebay_orders_applied (
  ebay_order_id TEXT NOT NULL,
  line_item_id  TEXT NOT NULL,
  sku           TEXT,
  qty           INTEGER NOT NULL,
  applied_at    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (ebay_order_id, line_item_id)
);
CREATE TABLE IF NOT EXISTS ebay_sync_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  direction  TEXT NOT NULL,                   -- in (eBay→site) | out (site→eBay)
  sku        TEXT,
  item_id    TEXT,
  detail     TEXT NOT NULL,
  ok         INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
