-- Phase 1A. Run only through the migration runner, on a new database copy.
CREATE TABLE departments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(code) BETWEEN 2 AND 24),
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(name) BETWEEN 2 AND 100),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
) STRICT;

CREATE TABLE profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('student','faculty')),
  code TEXT NOT NULL COLLATE NOCASE CHECK(length(code) BETWEEN 2 AND 32),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
  email TEXT COLLATE NOCASE CHECK(email IS NULL OR length(email) BETWEEN 5 AND 254),
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  detail TEXT NOT NULL CHECK(length(detail) BETWEEN 1 AND 80),
  account_id INTEGER UNIQUE REFERENCES accounts(id) ON DELETE RESTRICT,
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE(kind,code)
) STRICT;
CREATE INDEX profile_roster ON profiles(kind,archived,name COLLATE NOCASE,id);
CREATE INDEX department_members ON profiles(department_id,archived,kind);
CREATE INDEX department_directory ON departments(archived,name COLLATE NOCASE,id);

CREATE TABLE admin_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at INTEGER NOT NULL DEFAULT (unixepoch()),
  actor_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  resource TEXT NOT NULL CHECK(resource IN ('departments','students','faculty','accounts','library_sessions','audit')),
  record_id INTEGER,
  action TEXT NOT NULL CHECK(action IN ('create','edit','archive','restore','delete','export','unlink','cancel')),
  summary TEXT NOT NULL,
  request_id TEXT NOT NULL
) STRICT;
CREATE INDEX event_resource ON admin_events(resource,record_id,id);
CREATE TRIGGER events_no_update BEFORE UPDATE ON admin_events
BEGIN SELECT RAISE(ABORT,'Audit entries cannot be edited'); END;
CREATE TRIGGER events_no_delete BEFORE DELETE ON admin_events
BEGIN SELECT RAISE(ABORT,'Audit entries cannot be deleted'); END;
