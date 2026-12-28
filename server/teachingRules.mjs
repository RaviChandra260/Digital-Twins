import {requireOpen} from './smartRules.mjs';
import {protectStudent} from './studentRules.mjs';
import {hasTeaching} from './phase2.mjs';

export function requireRule(ok,message,status=409){
  if(!ok)throw Object.assign(new Error(message),{status});
}
const booked='t.archived=0 AND t.published=1 AND t.kind=\'labs\'';
const active=booked+' AND t.ends>unixepoch()*1000';
const labJoin=' FROM teaching t JOIN laboratories l ON l.id=t.lab_id ';
export function checkLibraryConflict(db,room,starts,ends){
  if(!hasTeaching(db))return;
  requireOpen(db,room);
  requireRule(!db.prepare('SELECT 1'+labJoin+'WHERE '+booked+' AND l.room_id=? AND t.starts<? AND t.ends>?').get(room,ends,starts),
    'This room is already scheduled for a laboratory class.');
}
export function validateLab(db,section,item){
  const {lab_id,starts,ends,id}=item;
  const room=db.prepare(`SELECT r.id,r.capacity FROM laboratories l JOIN rooms r ON r.id=l.room_id
    WHERE l.id=? AND r.archived=0 AND l.archived=0`).get(lab_id);
  requireRule(room,'Select an active laboratory.');
  requireOpen(db,room.id);
  const n=db.prepare('SELECT count(*) n FROM enrollments WHERE section_id=? AND archived=0').get(section.id).n;
  requireRule(n<=room.capacity,'The enrolled class exceeds room capacity.');
  const conflict=db.prepare('SELECT 1'+labJoin+`JOIN sections s ON s.id=t.section_id WHERE ${booked}
    AND t.id!=? AND t.starts<? AND t.ends>? AND (l.room_id=? OR t.section_id=? OR s.faculty_id=?
    OR EXISTS(SELECT 1 FROM enrollments a JOIN enrollments b ON b.student_id=a.student_id
      WHERE a.section_id=t.section_id AND b.section_id=? AND a.archived=0 AND b.archived=0))`)
    .get(id??0,ends,starts,room.id,section.id,section.faculty_id,section.id);
  requireRule(!conflict,'The room, instructor or class has a conflicting lab schedule.');
  requireRule(!db.prepare(`SELECT 1 FROM library_sessions s JOIN session_locations x ON x.session_id=s.id
    JOIN libraries b ON b.id=x.library_id WHERE b.room_id=? AND s.cancelled=0 AND s.starts<? AND s.ends>?`)
    .get(room.id,ends,starts),'The room has a conflicting library session.');
}

// Keep the student, term and location of saved teaching records stable.
export function protectTeaching(db,key,old,action,next){
  if(!hasTeaching(db))return;
  protectStudent(db,key,old,action,next);
  const id=old?.id;
  const one=(sql,...params)=>db.prepare(sql).get(...params);
  if(key==='enrollments'&&id&&(action==='edit'||action==='delete')){
    requireRule(!one('SELECT 1 FROM teaching_entries WHERE enrollment_id=?',id),
      'This enrollment has academic history. Archive it and create a new enrollment.');
  }
  if(key==='enrollments'&&['edit','restore','create'].includes(action)){
    const row=next??old;
    const conflicts=one('SELECT 1'+labJoin+`JOIN rooms r ON r.id=l.room_id WHERE ${active} AND t.section_id=?
      AND ((SELECT count(*) FROM enrollments WHERE section_id=? AND archived=0 AND id!=?)>=r.capacity
      OR EXISTS(SELECT 1 FROM teaching b JOIN enrollments e ON e.section_id=b.section_id
        WHERE e.student_id=? AND e.archived=0 AND e.section_id!=t.section_id AND b.kind='labs'
          AND b.published=1 AND b.archived=0 AND b.starts<t.ends AND b.ends>t.starts))`,
      row.section_id,row.section_id,id??0,row.student_id);
    requireRule(!conflicts,'Enrollment conflicts with a scheduled lab or room capacity.');
  }
  if(!id)return;
  if(key==='sections'){
    if(action==='delete'||(next&&(next.course_id!==old.course_id||next.term_id!==old.term_id)))
      requireRule(!one('SELECT 1 FROM teaching WHERE section_id=?',id),'Keep the section with its teaching history.');
    if(action==='archive'||(next&&next.faculty_id!==old.faculty_id))
      requireRule(!one('SELECT 1 FROM teaching t WHERE '+active+' AND t.section_id=?',id),'Cancel upcoming lab sessions first.');
  }
  if(key==='terms'&&next&&(next.starts!==old.starts||next.ends!==old.ends)){
    requireRule(!one(`SELECT 1 FROM teaching t JOIN sections s ON s.id=t.section_id WHERE s.term_id=?
      AND (date(t.starts/1000,'unixepoch','+330 minutes')<? OR date(coalesce(t.ends,t.starts)/1000,'unixepoch','+330 minutes')>?)`,id,next.starts,next.ends),
      'The new dates would exclude teaching records.');
  }
  if(key==='laboratories'){
    if(action==='delete'||(next&&old.room_id!==next.room_id))
      requireRule(!one('SELECT 1 FROM teaching WHERE lab_id=?',id),'This lab has teaching history. Keep its room link.');
    if(action==='archive')requireRule(!one('SELECT 1 FROM teaching t WHERE '+active+' AND t.lab_id=?',id),'Cancel upcoming lab sessions first.');
  }
  if(key==='rooms'&&next&&(next.floor_id!==old.floor_id||next.capacity<old.capacity)){
    requireRule(!one('SELECT 1'+labJoin+'WHERE '+active+' AND l.room_id=?',id),'Resolve upcoming laboratory classes first.');
  }
}
