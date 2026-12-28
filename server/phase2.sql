CREATE TABLE teaching (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id INTEGER NOT NULL REFERENCES sections(id),
  kind TEXT NOT NULL CHECK(kind IN ('attendance','marks','assignments','announcements','labs')),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 2 AND 120),
  details TEXT NOT NULL DEFAULT '' CHECK(length(details)<=2000),
  starts INTEGER,
  ends INTEGER,
  maximum INTEGER CHECK(maximum BETWEEN 1 AND 10000),
  lab_id INTEGER REFERENCES laboratories(id),
  author INTEGER NOT NULL REFERENCES accounts(id),
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  CHECK((kind='labs' AND lab_id IS NOT NULL AND starts IS NOT NULL AND ends>starts AND ends IS NOT NULL)
         OR (kind!='labs' AND lab_id IS NULL AND ends IS NULL)),
  CHECK((kind='marks')=(maximum IS NOT NULL)),
  CHECK((kind IN ('labs','attendance','assignments'))=(starts IS NOT NULL))
) STRICT;
CREATE INDEX teaching_list ON teaching(section_id,kind,archived,id);
CREATE UNIQUE INDEX one_register ON teaching(section_id,starts) WHERE kind='attendance' AND archived=0;
CREATE UNIQUE INDEX one_assessment ON teaching(section_id,title COLLATE NOCASE) WHERE kind='marks' AND archived=0;
CREATE INDEX lab_bookings ON teaching(lab_id,starts,ends) WHERE archived=0 AND published=1;

-- A correction adds a revision, preserving the original value and its author.
CREATE TABLE teaching_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES teaching(id),
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
  actor INTEGER NOT NULL REFERENCES accounts(id),
  value TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  recorded INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX student_entries ON teaching_entries(enrollment_id,item_id,id DESC);
CREATE INDEX item_entries ON teaching_entries(item_id,enrollment_id,id DESC);
CREATE TRIGGER check_entry BEFORE INSERT ON teaching_entries BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM teaching t JOIN enrollments e ON e.section_id=t.section_id
    WHERE e.id=NEW.enrollment_id AND t.id=NEW.item_id AND e.archived=0 AND t.archived=0
      AND (t.published=0 OR length(trim(NEW.reason))>=3)
      AND ((t.kind='attendance' AND NEW.value IN ('Present','Absent','Excused')) OR
           (t.kind='marks' AND NEW.value=CAST(CAST(NEW.value AS INTEGER) AS TEXT)
            AND CAST(NEW.value AS INTEGER) BETWEEN 0 AND t.maximum))
  ) THEN RAISE(ABORT,'Invalid entry') END;
END;
CREATE TRIGGER entry_no_update BEFORE UPDATE ON teaching_entries BEGIN SELECT RAISE(ABORT,'Use a correction'); END;
CREATE TRIGGER entry_no_delete BEFORE DELETE ON teaching_entries BEGIN SELECT RAISE(ABORT,'History is retained'); END;
CREATE VIEW current_entries AS SELECT e.* FROM teaching_entries e
  WHERE e.id=(SELECT max(n.id) FROM teaching_entries n WHERE n.enrollment_id=e.enrollment_id AND n.item_id=e.item_id);
