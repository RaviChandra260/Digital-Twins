-- Stable model keys keep supplied references attached to their original geometry.
CREATE TABLE twin_assets (
  id INTEGER PRIMARY KEY,
  model_key TEXT NOT NULL,
  level INTEGER NOT NULL,
  room_key TEXT,
  file TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('Photo','Render')),
  source TEXT NOT NULL,
  captured TEXT,
  verification TEXT NOT NULL,
  access TEXT NOT NULL CHECK(access='Public project asset')
) STRICT;
INSERT INTO twin_assets VALUES
 (1,'wing_se',0,'corridor_main','FLoor_40aad44c.jpeg','Central corridor','Photo','Supplied project archive',NULL,'Project association only','Public project asset'),
 (2,'wing_se',0,NULL,'image_cf862edb.png','Ground floor cutaway','Render','Supplied project archive',NULL,'Model reference','Public project asset');

-- These are project descriptions. They do not assert a physical room number or operational status.
CREATE TABLE twin_features (
  model_key TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Campus model'
) STRICT;
INSERT INTO twin_features(model_key,description) VALUES
 ('rotunda','Reception atrium · Administrative galleries · Entrance portico'),
 ('wing_sw','Lecture halls · Laboratories · Central light well · Rooftop solar'),
 ('wing_se','Electronics and electrical engineering · Faculty offices · Seminar rooms · Rooftop solar'),
 ('wing_nw','Digital library · Computing centres · Research labs · Postgraduate classrooms'),
 ('wing_ne','Mechanical and civil engineering · Drafting halls · Simulation labs · Tutorial rooms'),
 ('workshop_north','Machine tools · Foundry · Welding · Carpentry · Loading yard'),
 ('annex_east','Basic science lecture halls · Dining · Department offices · Student amenities'),
 ('solar_plant','Rooftop photovoltaic arrays · Inverters · Campus power distribution'),
 ('forecourt_entrance','Entrance promenade · Drop-off loop · Pedestrian links · Main stairs'),
 ('parking_bike_west','Covered two-wheeler parking · Pedestrian route to South-West wing'),
 ('parking_bike_east','Covered two-wheeler parking · Bicycle racks · Safety signage');

-- A member-only amenity is owned by exactly one existing directory record.
CREATE TABLE amenities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  building_id INTEGER REFERENCES buildings(id) ON DELETE CASCADE,
  floor_id INTEGER REFERENCES floors(id) ON DELETE CASCADE,
  room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
  name TEXT COLLATE NOCASE NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 90),
  state TEXT NOT NULL CHECK(state IN ('Available','Restricted','Out of service','Unknown')),
  version INTEGER NOT NULL DEFAULT 1,
  CHECK((building_id IS NOT NULL)+(floor_id IS NOT NULL)+(room_id IS NOT NULL)=1)
) STRICT;
CREATE UNIQUE INDEX amenities_unique ON amenities(ifnull(building_id,0),ifnull(floor_id,0),ifnull(room_id,0),name);
CREATE VIEW twin_locations AS
 SELECT b.id building_id,b.name building,b.model_key,f.id floor_id,f.level,f.name floor,r.id room_id,r.room_key,r.code room_code,r.name room
 FROM buildings b
 LEFT JOIN floors f ON f.building_id=b.id AND f.archived=0
 LEFT JOIN rooms r ON r.floor_id=f.id AND r.archived=0
 WHERE b.archived=0;
CREATE VIEW active_amenities AS
 SELECT DISTINCT a.id,a.name,a.state,a.version,a.building_id,a.floor_id,a.room_id,
   t.model_key,t.building,CASE WHEN a.building_id IS NULL THEN t.level END level,
   CASE WHEN a.room_id IS NOT NULL THEN t.room_code END room_code,
   CASE WHEN a.room_id IS NOT NULL THEN t.room_key END room_key
 FROM amenities a JOIN twin_locations t ON a.room_id=t.room_id OR a.floor_id=t.floor_id OR a.building_id=t.building_id;
