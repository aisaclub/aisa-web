CREATE TABLE IF NOT EXISTS club_content_details (collection TEXT NOT NULL,record_id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,record_id));
CREATE TABLE IF NOT EXISTS club_audit_logs (id TEXT PRIMARY KEY,timestamp TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,entity TEXT NOT NULL,record_id TEXT NOT NULL,details TEXT NOT NULL);
