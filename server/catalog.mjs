import {hasServices} from './phase1c.mjs';
import {buildings,spaces} from './model.mjs';

export const catalog=['courses','buildings','floors','rooms','laboratories'];
export const hasCatalog=db=>!!db.prepare("SELECT 1 FROM sqlite_schema WHERE name='directory_events'").get();

const roomPath=' LEFT JOIN floors f ON f.id=r.floor_id LEFT JOIN buildings b ON b.id=f.building_id';
const roomColumns='b.id building_id,b.model_key,b.code building,f.level,f.code floor,r.code room,r.room_key';
export const listings={
  buildings:['t.*,t.id building_id','buildings t'],
  floors:['t.*,b.model_key,b.code building','floors t JOIN buildings b ON b.id=t.building_id'],
  rooms:['t.*,b.id building_id,b.model_key,b.code building,f.level,f.code floor','rooms t JOIN floors f ON f.id=t.floor_id JOIN buildings b ON b.id=f.building_id'],
  laboratories:['t.*,'+roomColumns,'laboratories t JOIN rooms r ON r.id=t.room_id'+roomPath],
  courses:['t.*,d.code department,'+roomColumns,'courses t JOIN departments d ON d.id=t.department_id LEFT JOIN rooms r ON r.id=t.room_id'+roomPath]
};

export function summary(db){
  if(!hasCatalog(db))return {};
  const count=t=>db.prepare('SELECT count(*) n FROM '+t+' WHERE archived=0').get().n;
  return {...Object.fromEntries(catalog.map(t=>[t,count(t)])),
    sites:db.prepare('SELECT id,code,name,model_key FROM buildings WHERE archived=0 ORDER BY code').all()};
}

export function picker(db){
  return {
    levels:db.prepare(`SELECT f.id,b.code site,b.model_key,f.level,f.code,f.name FROM floors f
      JOIN buildings b ON b.id=f.building_id WHERE f.archived=0 ORDER BY b.code,f.level`).all(),
    spaces:db.prepare(`SELECT r.id,r.code,r.name,r.capacity,b.code site,f.code floor FROM rooms r`+roomPath+
      ' WHERE r.archived=0 ORDER BY b.code,f.level,r.code').all(),
    used:db.prepare('SELECT model_key FROM buildings WHERE model_key IS NOT NULL').all().map(r=>r.model_key),
    linked:db.prepare('SELECT room_key FROM rooms WHERE room_key IS NOT NULL').all().map(r=>r.room_key)
  };
}

// Only mapped, active directory fields are shared with signed-in campus users.
export function campusDirectory(db,twin=false){
  if(!hasCatalog(db))return [];
  const extra=hasServices(db)?`,(SELECT name FROM libraries WHERE room_id=r.id AND archived=0) library,
    (SELECT group_concat(metric||' · '||source,' / ') FROM sensors WHERE building_id=b.id AND archived=0) registry`:'';
  return db.prepare(`SELECT ${twin?'b.id building_id,f.id floor_id,r.id room_id,':''}b.model_key,b.name building,b.code site,f.level,f.name floor,f.code floor_code,
    r.code room_code,r.name room,r.capacity,r.room_key,l.name lab,l.code lab_code,l.stations,
    c.name course,c.code course_code,d.code department${extra}
    FROM buildings b LEFT JOIN floors f ON f.building_id=b.id AND f.archived=0
    LEFT JOIN rooms r ON r.floor_id=f.id AND r.archived=0
    LEFT JOIN laboratories l ON l.room_id=r.id AND l.archived=0
    LEFT JOIN courses c ON c.room_id=r.id AND c.archived=0
    LEFT JOIN departments d ON d.id=c.department_id
    WHERE b.archived=0 ${twin?'':'AND b.model_key IS NOT NULL'} ORDER BY b.id,f.level,r.code,c.code`).all();
}

const dependencies={
  departments:[['courses','department_id']],
  buildings:[['floors','building_id']],
  floors:[['rooms','floor_id']],
  rooms:[['laboratories','room_id'],['courses','room_id']]
};
function requireValid(ok,message,status=409){
  if(!ok)throw Object.assign(Error(message),{status});
}
function numeric(input,min,max){
  requireValid(['number','string'].includes(typeof input)&&/^-?\d+$/.test(String(input))&&
    Number(input)>=min&&Number(input)<=max,'Enter a whole number from '+min+' to '+max+'.',400);
  return Number(input);
}
export function validateDependencies(db,table,id,action){
  for(const [child,key] of dependencies[table]??[]){
    const active=action==='archive'?' AND archived=0':'';
    const exists=db.prepare('SELECT 1 FROM '+child+' WHERE '+key+'=?'+active).get(id);
    requireValid(!exists,action==='archive'?'Move or archive active '+child+' first.':'Remove or reassign linked '+child+', including archived records.');
  }
}
export function catalogValues(db,table,data,id){
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const parent=(table,raw)=>{
    const row=one('SELECT * FROM '+table+' WHERE id=? AND archived=0',numeric(raw,1,Number.MAX_SAFE_INTEGER));
    requireValid(row,'Choose an active record in '+table+'.');
    return row;
  };
  if(table==='courses'){
    return {department_id:parent('departments',data.department_id).id,credits:numeric(data.credits,0,40),
      room_id:data.room_id==null||data.room_id===''?null:parent('rooms',data.room_id).id};
  }
  if(table==='buildings'){
    const key=data.model_key||null;
    const model=buildings.find(b=>b.id===key);
    requireValid(!key||model,'Choose a campus model from the list.',400);
    if(id && model && !model.levels)requireValid(!one('SELECT 1 FROM floors WHERE building_id=?',id),'This location cannot contain floors.');
    if(id && key!=='wing_se')requireValid(!one('SELECT 1 FROM rooms r JOIN floors f ON f.id=r.floor_id WHERE f.building_id=? AND r.room_key IS NOT NULL',id),'Unlink modeled interiors first.');
    return {model_key:key};
  }
  if(table==='floors'){
    const b=parent('buildings',data.building_id);
    const level=numeric(data.level,-5,100);
    requireValid(!b.model_key||buildings.some(x=>x.id===b.model_key&&x.levels),'This campus location cannot contain floors.');
    if(id){
      for(const {room_key} of db.prepare('SELECT room_key FROM rooms WHERE floor_id=? AND room_key IS NOT NULL').all(id))
        checkSpace(b.model_key,level,room_key);
    }
    return {building_id:b.id,level};
  }
  if(table==='rooms'){
    const floor=parent('floors',data.floor_id);
    const capacity=numeric(data.capacity,1,10000);
    const key=data.room_key||null;
    if(key)checkSpace(parent('buildings',floor.building_id).model_key,floor.level,key);
    if(id)requireValid(!one('SELECT 1 FROM laboratories WHERE room_id=? AND stations>?',id,capacity),'Capacity must cover all lab stations.');
    return {floor_id:floor.id,room_key:key,capacity};
  }
  const room=parent('rooms',data.room_id);
  return {room_id:room.id,stations:numeric(data.stations,0,room.capacity)};
}
function checkSpace(key,level,room){
  requireValid(key==='wing_se'&&spaces.some(s=>s.level===level&&s.id===room),'This modeled room belongs to another floor. Check the 3D link.');
}
