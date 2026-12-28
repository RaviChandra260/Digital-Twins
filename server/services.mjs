import {checkLibraryConflict} from './teachingRules.mjs';
import {hasServices} from './phase1c.mjs';

export const serviceNames=['libraries','books','copies','loans','sensors','permissions','reports','terms','sections','enrollments'];
export function ensure(ok,message,status=409){
  if(!ok)throw Object.assign(Error(message),{status});
}
export function positive(value){
  ensure(['string','number'].includes(typeof value)&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(+value),'Select a valid record.',400);
  return +value;
}
function text(value,min=2,max=120){
  ensure(typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value)&&value.trim().length>=min&&value.trim().length<=max,'Check required text fields and their lengths.',400);
  return value.trim();
}
function code(value){
  const result=text(value,1,40).toUpperCase();
  ensure(/^[A-Z0-9][A-Z0-9._/-]*$/.test(result),'Use letters, numbers, dots, dashes, underscores or slashes for codes.',400);
  return result;
}
function date(value){
  ensure(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&
    new Date(value).toISOString().slice(0,10)===value,'Choose a valid calendar date.',400);
  return value;
}
function choice(value,values){
  ensure(values.includes(value),'Choose a supported option.',400);
  return value;
}
export const metrics=['Occupancy','Energy','Temperature','Humidity','Air quality'];
export const sources=['Simulation','Unconnected device'];
export const scopes=['Library desk','Sensor registry'];

const links={
  buildings:[['sensors','building_id']],
  rooms:[['libraries','room_id']],
  profiles:[['enrollments','student_id'],['sections','faculty_id']],
  courses:[['sections','course_id']],
  libraries:[['copies','library_id']],
  books:[['copies','book_id']],
  terms:[['sections','term_id']],
  sections:[['enrollments','section_id']]
};
export function guardLinks(db,key,id,action){
  if(!hasServices(db))return;
  const deleting=action==='delete';
  for(const [child,column] of links[key]??[]){
    const condition=deleting?'':' AND archived=0';
    ensure(!db.prepare('SELECT 1 FROM '+child+' WHERE '+column+'=?'+condition).get(id),
      'Resolve linked '+child+' first.'+(deleting?' Archived links also prevent deletion.':''));
  }
  if(key==='copies'){
    const open=deleting?'':' AND returned IS NULL';
    ensure(!db.prepare('SELECT 1 FROM loans WHERE copy_id=?'+open).get(id),
      deleting?'Loan history requires keeping this copy archived.':'Return this copy before archiving it.');
  }
  if(key==='libraries'){
    const future=deleting?'':' AND s.cancelled=0 AND s.ends>unixepoch()*1000';
    ensure(!db.prepare('SELECT 1 FROM session_locations x JOIN library_sessions s ON s.id=x.session_id WHERE x.library_id=?'+future).get(id),
      deleting?'Session history requires keeping this location archived.':'Resolve scheduled sessions first.');
  }
}
export function guardRoom(db,id,values,old){
  if(!hasServices(db))return;
  const booked=db.prepare(`SELECT max(s.capacity) seats FROM libraries l JOIN session_locations x ON x.library_id=l.id
    JOIN library_sessions s ON s.id=x.session_id WHERE l.room_id=? AND s.cancelled=0 AND s.ends>unixepoch()*1000`).get(id);
  if(booked.seats)ensure(values.capacity>=booked.seats&&values.floor_id===old.floor_id&&values.code===old.code,
    'Keep the scheduled room and enough seats for its library sessions.');
}
export function serviceValues(db,key,input,old){
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  function active(table,value,kind){
    const id=positive(value);
    const row=one('SELECT * FROM '+table+' WHERE archived=0 AND id=?',id);
    ensure(row&&(!kind||row.kind===kind),'Choose an active '+(kind||table)+' record.');
    return id;
  }
  function account(value,role){
    const id=positive(value);
    ensure(one('SELECT 1 FROM accounts WHERE enabled=1 AND id=? AND role=?',id,role),'Choose an active '+role+' account.');
    return id;
  }
  const named=()=>({code:code(input.code),name:text(input.name)});
  switch(key){
    case 'libraries':{
      const room_id=active('rooms',input.room_id);
      if(old&&old.room_id!==room_id){
        ensure(!one("SELECT 1 FROM session_locations x JOIN library_sessions s ON x.session_id=s.id WHERE library_id=? AND s.cancelled=0 AND s.ends>unixepoch()*1000",old.id),'Resolve scheduled sessions before moving the library.');
      }
      return {...named(),room_id};
    }
    case 'books':return {...named(),author:text(input.author)};
    case 'copies':{
      const data={barcode:code(input.barcode),book_id:active('books',input.book_id),library_id:active('libraries',input.library_id)};
      if(old&&one('SELECT 1 FROM loans WHERE copy_id=?',old.id)){
        ensure(data.barcode===old.barcode&&data.book_id===old.book_id,'Barcode and title are locked after first issue.');
        if(data.library_id!==old.library_id)guardLinks(db,key,old.id,'archive');
      }
      return data;
    }
    case 'loans':{
      const copy_id=active('copies',input.copy_id);
      const borrower_id=account(input.borrower_id,'student');
      const due=date(input.due);
      ensure(due>=one("SELECT date('now','+330 minutes') today").today,'Due date must be today or later in India.',400);
      ensure(!one('SELECT 1 FROM loans WHERE copy_id=? AND returned IS NULL',copy_id),'This copy is already on loan.');
      return {copy_id,borrower_id,due};
    }
    case 'sensors':return {...named(),building_id:active('buildings',input.building_id),
      metric:choice(input.metric,metrics),source:choice(input.source,sources)};
    case 'permissions':return {account_id:account(input.account_id,'faculty'),scope:choice(input.scope,scopes)};
    case 'terms':{
      const starts=date(input.starts),ends=date(input.ends);
      ensure(ends>=starts,'Term end must be on or after the start date.',400);
      return {...named(),starts,ends};
    }
    case 'sections':return {code:code(input.code),term_id:active('terms',input.term_id),
      course_id:active('courses',input.course_id),faculty_id:active('profiles',input.faculty_id,'faculty')};
    case 'enrollments':return {section_id:active('sections',input.section_id),student_id:active('profiles',input.student_id,'student')};
    default:throw Error('Unknown service');
  }
}
export function permissionList(db,actor){
  if(!hasServices(db))return [];
  if(actor.role==='admin')return serviceNames;
  if(actor.role!=='faculty')return [];
  return db.prepare('SELECT scope FROM permissions WHERE account_id=?').all(actor.id)
    .map(({scope})=>scope==='Library desk'?'loans':'sensors');
}
export function libraryOptions(db){
  return db.prepare(`SELECT l.id,l.name,b.code site,f.code floor,r.code room,r.capacity FROM libraries l
    JOIN rooms r ON l.room_id=r.id JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
    WHERE l.archived=0 ORDER BY l.name`).all();
}
export function scheduledLibrary(db,raw,starts,ends,capacity){
  if(!raw)return null;
  ensure(hasServices(db),'Library links are unavailable.');
  const place=libraryOptions(db).find(l=>l.id===positive(raw));
  ensure(place,'Choose an active library.');
  checkLibraryConflict(db,db.prepare('SELECT room_id FROM libraries WHERE id=?').get(place.id).room_id,starts,ends);
  ensure(capacity<=place.capacity,'The room has only '+place.capacity+' seats.');
  ensure(!db.prepare(`SELECT 1 FROM session_locations x JOIN library_sessions s ON x.session_id=s.id
    WHERE x.library_id=? AND s.cancelled=0 AND s.starts<? AND s.ends>?`).get(place.id,ends,starts),'This library already has a session at that time.');
  return place;
}
