CREATE TABLE IF NOT EXISTS monitors (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, method TEXT NOT NULL,
 interval_s INTEGER NOT NULL, timeout_s INTEGER NOT NULL, expected_status INTEGER NOT NULL,
 failure_threshold INTEGER NOT NULL, recovery_threshold INTEGER NOT NULL,
 paused INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'pending',
 failures INTEGER NOT NULL DEFAULT 0, successes INTEGER NOT NULL DEFAULT 0,
 next_check_at INTEGER NOT NULL, lease_token TEXT, lease_until INTEGER,
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS monitors_due ON monitors(next_check_at);
CREATE TABLE IF NOT EXISTS checks (
 id TEXT PRIMARY KEY, monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
 ok INTEGER NOT NULL, status_code INTEGER, latency_ms INTEGER NOT NULL, error_code TEXT, checked_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS checks_monitor_time ON checks(monitor_id, checked_at);
CREATE TABLE IF NOT EXISTS incidents (
 id TEXT PRIMARY KEY, monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
 started_at INTEGER NOT NULL, resolved_at INTEGER, resolution TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_incident ON incidents(monitor_id) WHERE resolved_at IS NULL;
CREATE TABLE IF NOT EXISTS dev_target (id INTEGER PRIMARY KEY CHECK(id = 1), status_code INTEGER NOT NULL);
INSERT OR IGNORE INTO dev_target(id,status_code) VALUES(1,200);
