-- Shop departments, managed in Admin → Categories. id is the URL (/shop/<id>) and never changes.
CREATE TABLE IF NOT EXISTS categories (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  short      TEXT NOT NULL DEFAULT '',
  blurb      TEXT NOT NULL DEFAULT '',
  long       TEXT NOT NULL DEFAULT '',
  theme      TEXT NOT NULL DEFAULT 'cyan',
  sort       INTEGER NOT NULL DEFAULT 0,
  hidden     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO categories (id, name, short, blurb, long, theme, sort) VALUES
 ('printing-supplies', 'Printing Supplies', 'Printing', 'DTF film and ink, heat transfer papers, vinyl and printing materials.',
  'DTF film, ink and powder, heat transfer papers, vinyl and other printing materials — everything that goes through the printer and the press, tested in our own press room.', 'cyan', 0),
 ('jewelry', 'Jewelry', 'Jewelry', 'Gold-plated chains, pendants, earrings, bangles and rings.',
  'Gold-plated pieces sold singly and in wholesale lots. The multi-pair packs are priced for resellers and market stalls; the individual chains and pendants are for gifting.', 'amber', 1),
 ('mens', 'Men''s Collection', 'Men''s', 'Caps, tees and everyday accessories for men.',
  'Caps, T-shirts and everyday accessories for men — brand new, photographed as they ship, and sent from Texas with the rest of your order.', 'violet', 2),
 ('eyewear', 'Eyewear', 'Eyewear', 'Sunglasses for men and women, including UV400-rated frames.',
  'A small, fast-moving selection of sunglasses — classic aviators, rectangular shades and wraparound UV400 frames.', 'coral', 3);
