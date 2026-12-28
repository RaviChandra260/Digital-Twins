PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 3000;

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 80),
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  role TEXT NOT NULL CHECK(role IN ('admin','faculty','student')),
  salt TEXT NOT NULL,
  digest TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS logins (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS login_owner ON logins(account_id);
CREATE INDEX IF NOT EXISTS login_expiry ON logins(expires);

CREATE TABLE IF NOT EXISTS library_sessions (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 2 AND 100),
  location TEXT NOT NULL CHECK(length(location) BETWEEN 2 AND 100),
  starts INTEGER NOT NULL,
  ends INTEGER NOT NULL CHECK(ends > starts),
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 500),
  owner INTEGER NOT NULL REFERENCES accounts(id),
  cancelled INTEGER NOT NULL DEFAULT 0 CHECK(cancelled IN (0,1))
) STRICT;
CREATE INDEX IF NOT EXISTS schedule ON library_sessions(starts,ends);
CREATE TABLE IF NOT EXISTS reservations (
  session_id INTEGER NOT NULL REFERENCES library_sessions(id),
  student_id INTEGER NOT NULL REFERENCES accounts(id),
  booked_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(session_id,student_id)
) STRICT;
CREATE INDEX IF NOT EXISTS student_schedule ON reservations(student_id);
CREATE TRIGGER IF NOT EXISTS guard_reservation BEFORE INSERT ON reservations
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM accounts WHERE id=NEW.student_id AND role='student' AND enabled=1
  ) THEN RAISE(ABORT,'student_required') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM library_sessions s WHERE s.id=NEW.session_id AND s.cancelled=0
    AND s.starts>unixepoch()*1000
    AND (SELECT count(*) FROM reservations r WHERE r.session_id=s.id)<s.capacity
  ) THEN RAISE(ABORT,'unavailable') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM reservations r JOIN library_sessions a ON a.id=r.session_id
    JOIN library_sessions b ON b.id=NEW.session_id
    WHERE r.student_id=NEW.student_id AND a.cancelled=0 AND a.starts<b.ends AND a.ends>b.starts
  ) THEN RAISE(ABORT,'overlap') END;
END;
