CREATE TABLE IF NOT EXISTS club_site_settings (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
INSERT OR IGNORE INTO club_site_settings(id,data) VALUES(1,'{}');
CREATE TABLE IF NOT EXISTS club_notice_tokens (token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,operation TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS club_notice_tokens_expiry ON club_notice_tokens(expires);
