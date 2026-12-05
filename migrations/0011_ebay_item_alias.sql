-- Older / ended eBay listing ids → the product they were for (looked up once, for feedback import).
CREATE TABLE IF NOT EXISTS ebay_item_alias (
  item_id    TEXT PRIMARY KEY,
  sku        TEXT,                 -- NULL = looked up, no confident match
  title      TEXT NOT NULL DEFAULT '',
  how        TEXT NOT NULL DEFAULT '',   -- sku | title | none | unavailable
  checked_at TEXT NOT NULL DEFAULT (datetime('now'))
);
