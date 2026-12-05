-- info@ (Zoho Mail) → Support: one row per Zoho message seen, so each is imported once.
CREATE TABLE IF NOT EXISTS zoho_imported (
  message_id  TEXT PRIMARY KEY,
  thread_id   INTEGER,              -- NULL = seen but ignored (automated / our own mail)
  imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);
