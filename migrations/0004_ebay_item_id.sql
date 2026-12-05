-- Links a product to the eBay listing it was imported from, so stock and
-- photos can be re-synced later without matching on titles.
ALTER TABLE products ADD COLUMN ebay_item_id TEXT;
CREATE INDEX IF NOT EXISTS idx_products_ebay ON products (ebay_item_id);
