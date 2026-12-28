import {requireOpen} from './smartRules.mjs';
import {hasStudent} from './phase3.mjs';
import {ensure as check} from './services.mjs';

export function input(v,min,max){
  check(typeof v==='string' && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)
    &&v.trim().length>=min&&v.trim().length<=max,'Check the required fields and text lengths.',400);
  return v.trim();
}
export function write(db,fn){
  db.exec('BEGIN IMMEDIATE');
  try{
    const out=fn();
    db.exec('COMMIT');
    return out;
  }catch(err){db.exec('ROLLBACK');throw err}
}
export function list(db,req,source,args,search,order){
  const page=Number(req.query.page??1),q=input(req.query.q??'',0,100);
  check(Number.isSafeInteger(page)&&page>0&&page<=1000000,'Invalid page.',400);
  const from=' FROM ('+source+')'+(q?' WHERE instr(lower('+search+'),lower(?))>0':'');
  if(q)args.push(q);
  const total=db.prepare('SELECT count(*) n'+from).get(...args).n;
  const rows=db.prepare('SELECT *'+from+' ORDER BY '+order+' LIMIT 10 OFFSET ?').all(...args,(page-1)*10);
  return {total,rows};
}
export const labCapacity='min(r.capacity,coalesce(nullif(l.stations,0),r.capacity))';
export function checkLabOverlap(db,account,starts,ends){
  check(!db.prepare(`SELECT 1 FROM lab_reservations a JOIN teaching t ON a.item_id=t.id
    WHERE a.account_id=? AND t.archived=0 AND t.starts<? AND t.ends>?`).get(account,ends,starts),
    'You have a lab reservation at this time.');
}
export function reserveLibrary(db,account,session){
  const save=()=>db.prepare('INSERT INTO reservations(session_id,student_id) VALUES(?,?)').run(session,account);
  if(!hasStudent(db))return save();
  return write(db,()=>{
    const slot=db.prepare('SELECT starts,ends FROM library_sessions WHERE id=? AND cancelled=0').get(session);
    check(slot&&slot.starts>Date.now(),'Library session unavailable.');
    requireOpen(db,db.prepare('SELECT room_id FROM session_locations x JOIN libraries l ON l.id=x.library_id WHERE session_id=?').get(session)?.room_id);
    checkLabOverlap(db,account,slot.starts,slot.ends);
    return save();
  });
}
export function releaseStudentLabs(db,account){
  if(!hasStudent(db))return;
  db.prepare('DELETE FROM lab_reservations WHERE account_id=? AND item_id IN (SELECT id FROM teaching WHERE starts>?)').run(account,Date.now());
}
export function protectStudent(db,key,old,action,next){
  if(!old||!hasStudent(db))return;
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  if(key==='profiles'&&old.kind==='student'&&old.account_id&&
    (action==='archive'||(action==='edit'&&old.account_id!==next?.account_id)))releaseStudentLabs(db,old.account_id);
  if(key==='enrollments'){
    if(action==='archive')db.prepare('DELETE FROM lab_reservations WHERE enrollment_id=? AND item_id IN (SELECT id FROM teaching WHERE starts>?)').run(old.id,Date.now());
    if(action==='delete'||action==='edit'){
      check(!one('SELECT 1 FROM submissions WHERE enrollment_id=?',old.id)&&!one('SELECT 1 FROM lab_reservations WHERE enrollment_id=?',old.id),
        'This enrollment has student history. Archive it instead.');
    }
  }
  if(key==='laboratories'&&action==='edit'&&next.stations>0){
    check(!one(`SELECT 1 FROM lab_reservations a JOIN teaching t ON t.id=a.item_id WHERE t.lab_id=? AND t.ends>?
      GROUP BY t.id HAVING count(*)>?`,old.id,Date.now(),next.stations),'Keep enough stations for reserved seats.');
  }
  if(key==='teaching'&&old.kind==='labs'){
    if(action==='archive'&&old.starts>Date.now())db.prepare('DELETE FROM lab_reservations WHERE item_id=?').run(old.id);
    if(action==='edit'&&(old.starts!==next.starts||old.ends!==next.ends||old.lab_id!==next.lab_id))
      check(!one('SELECT 1 FROM lab_reservations WHERE item_id=?',old.id),'Archive the booked session and publish a replacement to change time or room.');
  }
}
