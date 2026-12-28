PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS documents(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 category TEXT NOT NULL,
 audience TEXT NOT NULL CHECK(audience IN ('Admin','Faculty','Student','Members')),
 authority TEXT NOT NULL CHECK(authority IN ('Primary','Summary','External')),
 active INTEGER,
 version INTEGER NOT NULL DEFAULT 1,
 CHECK(authority!='External' OR audience='Admin')
) STRICT;
CREATE TABLE IF NOT EXISTS editions(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 document INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
 name TEXT NOT NULL, digest TEXT NOT NULL, pdf BLOB NOT NULL,
 created INTEGER NOT NULL, actor INTEGER,
 status TEXT NOT NULL CHECK(status IN ('Queued','Processing','Ready','Error')),
 progress INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0,
 ocr INTEGER NOT NULL DEFAULT 0, empty INTEGER NOT NULL DEFAULT 0,
 error TEXT, title TEXT, model TEXT, vocabulary TEXT, projection BLOB
) STRICT;
CREATE INDEX IF NOT EXISTS jobs ON editions(document,id DESC);
CREATE INDEX IF NOT EXISTS digests ON editions(digest);
CREATE TABLE IF NOT EXISTS pages(
 edition INTEGER NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
 page INTEGER NOT NULL, method TEXT NOT NULL, label TEXT NOT NULL, content TEXT NOT NULL,
 PRIMARY KEY(edition,page)
) STRICT;
CREATE TABLE IF NOT EXISTS chunks(
 edition INTEGER NOT NULL, page INTEGER NOT NULL, ordinal INTEGER NOT NULL,
 content TEXT NOT NULL, embedding BLOB NOT NULL,
 PRIMARY KEY(edition,page,ordinal),
 FOREIGN KEY(edition,page) REFERENCES pages(edition,page) ON DELETE CASCADE
) STRICT;
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1),generation INTEGER NOT NULL) STRICT;
INSERT OR IGNORE INTO settings VALUES(1,0);
