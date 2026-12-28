import {hasSmart} from './phase4.mjs';

// A closure immediately suspends scheduling and new bookings. Existing seats are retained.
export function requireOpen(db,room){
  if(!room||!hasSmart(db))return;
  const closed=db.prepare(`SELECT 1 FROM rooms r JOIN floors f ON f.id=r.floor_id
    JOIN site_events e ON e.building_id=f.building_id
    WHERE r.id=? AND e.kind='Closure' AND e.closed IS NULL`).get(room);
  if(closed)throw Object.assign(Error('Building temporarily closed. Check campus operations.'),{status:409});
}
export function protectSite(db,key,old,action){
  if(old && key==='buildings' && action==='archive' && hasSmart(db) &&
    db.prepare('SELECT 1 FROM site_events WHERE building_id=? AND closed IS NULL').get(old.id))
      throw Object.assign(Error('Resolve open campus events before archiving this building.'),{status:409});
}
