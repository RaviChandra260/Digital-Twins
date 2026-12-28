-- Additional student records only. Authentication, profiles and grades retain their existing schema.
CREATE TABLE student_personal (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id),
  preferred_name TEXT NOT NULL CHECK(length(preferred_name) BETWEEN 1 AND 80),
  phone TEXT NOT NULL DEFAULT '' CHECK(length(phone)<=20),
  contact_email TEXT NOT NULL DEFAULT '' CHECK(length(contact_email)<=254),
  bio TEXT NOT NULL DEFAULT '' CHECK(length(bio)<=400),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
) STRICT;

CREATE TABLE lab_reservations (
  item_id INTEGER NOT NULL REFERENCES teaching(id),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
  booked_at INTEGER NOT NULL DEFAULT(unixepoch()),
  PRIMARY KEY(item_id,account_id),
  UNIQUE(item_id,enrollment_id)
) STRICT;
CREATE INDEX student_labs ON lab_reservations(account_id);
CREATE INDEX enrolled_labs ON lab_reservations(enrollment_id);

CREATE TABLE submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES teaching(id),
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  revision INTEGER NOT NULL CHECK(revision>0),
  submitted INTEGER NOT NULL DEFAULT(unixepoch()),
  answer TEXT NOT NULL CHECK(length(answer)<=6000),
  filename TEXT,
  bytes INTEGER CHECK(bytes BETWEEN 1 AND 2097152),
  attachment BLOB,
  CHECK(length(answer)>0 OR attachment IS NOT NULL),
  CHECK((attachment IS NULL AND filename IS NULL AND bytes IS NULL) OR
    (attachment IS NOT NULL AND filename IS NOT NULL AND bytes IS NOT NULL AND length(attachment)=bytes)),
  UNIQUE(item_id,enrollment_id,account_id,revision)
) STRICT;
CREATE INDEX submissions_by_student ON submissions(account_id,item_id);
CREATE INDEX submissions_by_enrollment ON submissions(enrollment_id);
CREATE TRIGGER preserve_submission BEFORE UPDATE ON submissions BEGIN SELECT RAISE(ABORT,'Submit a new revision'); END;
CREATE TRIGGER retain_submission BEFORE DELETE ON submissions BEGIN SELECT RAISE(ABORT,'Submission history is retained'); END;
CREATE TABLE submission_feedback (
  submission_id INTEGER PRIMARY KEY REFERENCES submissions(id),
  actor INTEGER NOT NULL REFERENCES accounts(id),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 2 AND 1600),
  reviewed INTEGER NOT NULL DEFAULT(unixepoch()),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
) STRICT;

CREATE TABLE complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner INTEGER NOT NULL REFERENCES accounts(id),
  category TEXT NOT NULL CHECK(category IN ('Academics','Library','Laboratories','Facilities','Other')),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 3 AND 120),
  created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE INDEX complaints_by_owner ON complaints(owner,id DESC);
CREATE TABLE complaint_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket INTEGER NOT NULL REFERENCES complaints(id),
  actor INTEGER NOT NULL REFERENCES accounts(id),
  status TEXT NOT NULL CHECK(status IN ('Open','In progress','Resolved','Withdrawn')),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 2 AND 2000),
  changed INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE INDEX complaint_history ON complaint_events(ticket,id DESC);
CREATE TRIGGER preserve_ticket BEFORE UPDATE ON complaint_events BEGIN SELECT RAISE(ABORT,'Append an update'); END;
CREATE TRIGGER retain_ticket BEFORE DELETE ON complaint_events BEGIN SELECT RAISE(ABORT,'History is retained'); END;

-- Live authorization for course and file access. No results are inferred from a login email.
CREATE VIEW student_items AS
  SELECT p.account_id,e.id enrollment_id,t.id,t.kind,t.title,t.details,t.starts,t.ends,t.maximum,t.lab_id,
    t.version,s.id section_id,c.code course,c.name course_name,s.code section,m.code term
  FROM profiles p JOIN enrollments e ON e.student_id=p.id JOIN sections s ON s.id=e.section_id
  JOIN courses c ON c.id=s.course_id JOIN terms m ON m.id=s.term_id JOIN teaching t ON t.section_id=s.id
  WHERE p.kind='student' AND p.archived=0 AND p.account_id IS NOT NULL AND e.archived=0 AND s.archived=0
    AND c.archived=0 AND m.archived=0 AND t.published=1 AND t.archived=0;
