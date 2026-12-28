-- Additive Phase 4 migration on a separate, verified Phase 3 copy.
CREATE TABLE site_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  kind TEXT NOT NULL CHECK(kind IN ('Maintenance','Closure','Emergency')),
  message TEXT NOT NULL CHECK(length(trim(message)) BETWEEN 4 AND 240),
  opened INTEGER NOT NULL,
  closed INTEGER CHECK(closed>=opened),
  author INTEGER NOT NULL REFERENCES accounts(id),
  resolver INTEGER REFERENCES accounts(id),
  CHECK((closed IS NULL)=(resolver IS NULL))
) STRICT;
CREATE INDEX active_site_events ON site_events(building_id,kind) WHERE closed IS NULL;
CREATE UNIQUE INDEX one_closure ON site_events(building_id) WHERE closed IS NULL AND kind='Closure';
CREATE TABLE alert_receipts (
  event_id INTEGER NOT NULL REFERENCES site_events(id),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  acknowledged INTEGER NOT NULL,
  PRIMARY KEY(event_id,account_id)
) STRICT;
CREATE TABLE sensor_samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sensor_id INTEGER NOT NULL REFERENCES sensors(id),
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  metric TEXT NOT NULL,
  unit TEXT NOT NULL,
  value REAL NOT NULL,
  source TEXT NOT NULL CHECK(source='Manual'),
  quality TEXT NOT NULL CHECK(quality IN ('Unchecked','Verified','Suspect')),
  measured INTEGER NOT NULL,
  received INTEGER NOT NULL CHECK(received>=measured),
  author INTEGER NOT NULL REFERENCES accounts(id),
  UNIQUE(sensor_id,measured)
) STRICT;
CREATE TRIGGER sample_no_update BEFORE UPDATE ON sensor_samples BEGIN SELECT RAISE(ABORT,'Samples are immutable'); END;
CREATE TRIGGER sample_no_delete BEFORE DELETE ON sensor_samples BEGIN SELECT RAISE(ABORT,'Samples are immutable'); END;
CREATE TRIGGER receipt_no_update BEFORE UPDATE ON alert_receipts BEGIN SELECT RAISE(ABORT,'Receipts are immutable'); END;
CREATE TRIGGER receipt_no_delete BEFORE DELETE ON alert_receipts BEGIN SELECT RAISE(ABORT,'Receipts are immutable'); END;
