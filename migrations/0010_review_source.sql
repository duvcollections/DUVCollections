-- Where a review came from: 'site' (written here) or 'ebay' (buyer feedback imported from eBay).
ALTER TABLE reviews ADD COLUMN source TEXT NOT NULL DEFAULT 'site';
