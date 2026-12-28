CREATE TABLE buildings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 32),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  model_key TEXT UNIQUE,
  UNIQUE(code)
) STRICT;

CREATE TABLE floors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 32),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  level INTEGER NOT NULL CHECK(level BETWEEN -5 AND 100),
  UNIQUE(building_id,level), UNIQUE(building_id,code)
) STRICT;

CREATE TABLE rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 32),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  floor_id INTEGER NOT NULL REFERENCES floors(id) ON DELETE RESTRICT,
  room_key TEXT UNIQUE,
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 10000),
  UNIQUE(floor_id,code)
) STRICT;

CREATE TABLE laboratories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 32),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  room_id INTEGER NOT NULL UNIQUE REFERENCES rooms(id) ON DELETE RESTRICT,
  stations INTEGER NOT NULL CHECK(stations BETWEEN 0 AND 10000),
  UNIQUE(code)
) STRICT;

CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 32),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  room_id INTEGER REFERENCES rooms(id) ON DELETE RESTRICT,
  credits INTEGER NOT NULL CHECK(credits BETWEEN 0 AND 40),
  UNIQUE(code)
) STRICT;
CREATE INDEX courses_by_department ON courses(department_id,archived);
CREATE INDEX courses_by_room ON courses(room_id,archived);

-- Keep the existing append-only audit table and its resource constraint intact.
CREATE TABLE campus_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at INTEGER NOT NULL DEFAULT (unixepoch()),
  actor_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  resource TEXT NOT NULL CHECK(resource IN ('courses','buildings','floors','rooms','laboratories')),
  record_id INTEGER,
  action TEXT NOT NULL CHECK(action IN ('create','edit','archive','restore','delete','export')),
  summary TEXT NOT NULL,
  request_id TEXT NOT NULL
) STRICT;
CREATE INDEX campus_event_resource ON campus_events(resource,record_id,id);
CREATE TRIGGER campus_no_update BEFORE UPDATE ON campus_events
BEGIN SELECT RAISE(ABORT,'Audit entries cannot be edited'); END;
CREATE TRIGGER campus_no_delete BEFORE DELETE ON campus_events
BEGIN SELECT RAISE(ABORT,'Audit entries cannot be deleted'); END;
CREATE VIEW directory_events AS
  SELECT * FROM admin_events UNION ALL
  SELECT -id,occurred_at,actor_id,resource,record_id,action,summary,request_id FROM campus_events;
