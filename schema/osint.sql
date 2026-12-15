CREATE TABLE IF NOT EXISTS osint_modules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  rate_limit INTEGER NOT NULL DEFAULT 5,
  timeout_ms INTEGER NOT NULL DEFAULT 15000,
  proxy_required INTEGER NOT NULL DEFAULT 0,
  config TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS osint_scans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('email','username')),
  results_json TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS osint_audit_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_osint_scans_user ON osint_scans(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_osint_audit_user ON osint_audit_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_osint_audit_ip ON osint_audit_log(ip, created_at DESC);

INSERT OR IGNORE INTO osint_modules (id, name, category, enabled, rate_limit, timeout_ms, proxy_required, config) VALUES
('password_reset', 'Password Reset Enumeration', 'Account Enumeration', 1, 5, 15000, 0, '{}'),
('social_network', 'Social Network Check', 'Account Enumeration', 1, 10, 15000, 0, '{}'),
('breach_hunt', 'Breach Data Hunting', 'Breach Intelligence', 0, 3, 15000, 0, '{}'),
('username_perm', 'Username Permutation', 'Username Intelligence', 1, 10, 10000, 0, '{}'),
('domain_mx_smtp', 'Domain / MX / SMTP', 'Infrastructure', 1, 10, 15000, 0, '{}'),
('paste_search', 'Public Paste / Leak Search', 'Leak Intelligence', 0, 5, 15000, 0, '{}');