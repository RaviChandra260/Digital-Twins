-- Additions to a verified Phase 4 copy. No change to accounts or previous tables.
CREATE TABLE inbox_preferences (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id),
  academic INTEGER NOT NULL CHECK(academic IN (0,1)),
  services INTEGER NOT NULL CHECK(services IN (0,1))
) STRICT;
CREATE TABLE inbox_reads (
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  item TEXT NOT NULL,
  seen INTEGER NOT NULL,
  PRIMARY KEY(account_id,item)
) STRICT;
CREATE TABLE report_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author INTEGER NOT NULL REFERENCES accounts(id),
  saved INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK(json_valid(payload))
) STRICT;
CREATE TABLE inspection_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author INTEGER NOT NULL REFERENCES accounts(id),
  reviewed INTEGER NOT NULL,
  sensor_id INTEGER NOT NULL REFERENCES sensors(id),
  fingerprint TEXT NOT NULL,
  evidence TEXT NOT NULL CHECK(json_valid(evidence)),
  decision TEXT NOT NULL CHECK(decision IN ('Inspect','Dismiss')),
  event_id INTEGER REFERENCES site_events(id),
  UNIQUE(sensor_id,fingerprint)
) STRICT;
CREATE TRIGGER reviews_no_update BEFORE UPDATE ON inspection_reviews BEGIN SELECT RAISE(ABORT,'Reviews are retained'); END;
CREATE TRIGGER reviews_no_delete BEFORE DELETE ON inspection_reviews BEGIN SELECT RAISE(ABORT,'Reviews are retained'); END;
CREATE TRIGGER reports_no_update BEFORE UPDATE ON report_snapshots BEGIN SELECT RAISE(ABORT,'Snapshots are retained'); END;
CREATE TRIGGER reports_no_delete BEFORE DELETE ON report_snapshots BEGIN SELECT RAISE(ABORT,'Snapshots are retained'); END;
