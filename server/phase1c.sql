-- Run against a separate SQLite backup of the Phase 1B installation.
CREATE TABLE libraries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  code TEXT UNIQUE COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 40),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 120),
  room_id INTEGER NOT NULL UNIQUE REFERENCES rooms(id)
) STRICT;
CREATE TABLE books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  code TEXT UNIQUE COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 40),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 120),
  author TEXT NOT NULL CHECK(length(author) BETWEEN 2 AND 120)
) STRICT;
CREATE TABLE copies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  barcode TEXT UNIQUE COLLATE NOCASE NOT NULL CHECK(length(barcode) BETWEEN 1 AND 40),
  book_id INTEGER NOT NULL REFERENCES books(id),
  library_id INTEGER NOT NULL REFERENCES libraries(id)
) STRICT;
CREATE INDEX copies_location ON copies(library_id,archived);
CREATE INDEX copies_title ON copies(book_id,archived);
CREATE TABLE loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  copy_id INTEGER NOT NULL REFERENCES copies(id),
  borrower_id INTEGER NOT NULL REFERENCES accounts(id),
  issued INTEGER NOT NULL DEFAULT(unixepoch()),
  due TEXT NOT NULL CHECK(length(due)=10 AND due=date(due,'+0 days')),
  returned INTEGER CHECK(returned IS NULL OR returned>=issued)
) STRICT;
CREATE UNIQUE INDEX one_loan ON loans(copy_id) WHERE returned IS NULL;
CREATE INDEX borrower_loans ON loans(borrower_id,returned);
CREATE TABLE session_locations (
  session_id INTEGER PRIMARY KEY REFERENCES library_sessions(id),
  library_id INTEGER NOT NULL REFERENCES libraries(id)
) STRICT;
CREATE INDEX sessions_library ON session_locations(library_id);
CREATE TABLE sensors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  code TEXT UNIQUE COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 40),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 120),
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  metric TEXT NOT NULL CHECK(metric IN ('Occupancy','Energy','Temperature','Humidity','Air quality')),
  source TEXT NOT NULL CHECK(source IN ('Simulation','Unconnected device'))
) STRICT;
CREATE INDEX building_sensors ON sensors(building_id,archived);
CREATE TABLE permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  scope TEXT NOT NULL CHECK(scope IN ('Library desk','Sensor registry')),
  UNIQUE(account_id,scope)
) STRICT;
CREATE TABLE terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  code TEXT UNIQUE COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 40),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 120),
  starts TEXT NOT NULL,
  ends TEXT NOT NULL CHECK(ends>=starts)
) STRICT;
CREATE TABLE sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  code TEXT COLLATE NOCASE NOT NULL CHECK(length(code) BETWEEN 1 AND 40),
  term_id INTEGER NOT NULL REFERENCES terms(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  faculty_id INTEGER NOT NULL REFERENCES profiles(id),
  UNIQUE(term_id,course_id,code)
) STRICT;
CREATE INDEX sections_faculty ON sections(faculty_id,archived);
CREATE INDEX sections_course ON sections(course_id,archived);
CREATE TABLE enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  section_id INTEGER NOT NULL REFERENCES sections(id),
  student_id INTEGER NOT NULL REFERENCES profiles(id),
  UNIQUE(section_id,student_id)
) STRICT;
CREATE INDEX enrolled_student ON enrollments(student_id,archived);
CREATE TABLE service_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at INTEGER NOT NULL DEFAULT (unixepoch()),
  actor_id INTEGER NOT NULL REFERENCES accounts(id),
  resource TEXT NOT NULL,
  record_id INTEGER,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  request_id TEXT NOT NULL
) STRICT;
CREATE INDEX service_event_resource ON service_events(resource,record_id,id);
CREATE TRIGGER service_no_update BEFORE UPDATE ON service_events
BEGIN SELECT RAISE(ABORT,'Audit entries cannot be edited'); END;
CREATE TRIGGER service_no_delete BEFORE DELETE ON service_events
BEGIN SELECT RAISE(ABORT,'Audit entries cannot be deleted'); END;
CREATE VIEW all_directory_events AS
  SELECT * FROM directory_events UNION ALL
  SELECT 1000000000000+id,occurred_at,actor_id,resource,record_id,action,summary,request_id FROM service_events;
