-- Every written feedback buyers left for the store on eBay (shown on /reviews).
CREATE TABLE IF NOT EXISTS ebay_feedback (
  feedback_id TEXT PRIMARY KEY,
  buyer       TEXT NOT NULL,          -- masked, e.g. j***s
  comment     TEXT NOT NULL,
  type        TEXT NOT NULL,          -- Positive | Neutral | Negative
  item_id     TEXT,
  item_title  TEXT NOT NULL DEFAULT '',
  sku         TEXT,                   -- matching product here, if any
  left_at     TEXT,
  hidden      INTEGER NOT NULL DEFAULT 0,
  imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ebay_feedback_left ON ebay_feedback (hidden, left_at);
