import express from 'express';
import {hasSmart} from './phase4.mjs';
import {logAdmin} from './admin.mjs';
import {ensure,positive} from './services.mjs';
import {input,write} from './studentRules.mjs';

const limits={Occupancy:['people',0,100000],Energy:['kWh',0,1e10],Temperature:['°C',-60,80],Humidity:['%',0,100],'Air quality':['AQI',0,500]};
const facilityQuery=`
WITH schedule AS (
  SELECT l.room_id,t.starts,t.ends,min(r.capacity,coalesce(nullif(l.stations,0),r.capacity)) seats,
    (SELECT count(*) FROM lab_reservations a WHERE a.item_id=t.id) booked
    FROM teaching t JOIN laboratories l ON l.id=t.lab_id JOIN rooms r ON r.id=l.room_id
    WHERE t.archived=0 AND t.published=1 AND t.kind='labs' AND t.ends>?
  UNION ALL
  SELECT l.room_id,s.starts,s.ends,s.capacity,(SELECT count(*) FROM reservations a WHERE a.session_id=s.id)
    FROM library_sessions s JOIN session_locations x ON x.session_id=s.id JOIN libraries l ON l.id=x.library_id
    WHERE s.cancelled=0 AND s.ends>?
), upcoming AS (SELECT *,row_number() OVER (PARTITION BY room_id ORDER BY starts) n FROM schedule)
SELECT r.id,r.code,r.name,r.room_key,r.capacity,f.level,b.id building_id,b.model_key,b.name building,
  l.name laboratory,y.name library,s.starts,s.ends,s.seats,s.booked,
  CASE WHEN EXISTS(SELECT 1 FROM site_events e WHERE e.building_id=b.id AND e.closed IS NULL AND e.kind='Closure')
    THEN 'Closed' WHEN s.starts<=? THEN 'In session' ELSE 'Unscheduled' END status
FROM rooms r JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
LEFT JOIN laboratories l ON l.room_id=r.id AND l.archived=0
LEFT JOIN libraries y ON y.room_id=r.id AND y.archived=0
LEFT JOIN upcoming s ON s.room_id=r.id AND s.n=1
WHERE r.archived=0 AND f.archived=0 AND b.archived=0
ORDER BY s.starts IS NULL,s.starts,b.name,f.level,r.code`;

export function snapshot(db,account){
  const now=Date.now();
  const admin=account?.role==='admin';
  const events=db.prepare(`SELECT e.id,e.kind,e.message,e.opened,e.building_id,b.model_key,b.name building,
    EXISTS(SELECT 1 FROM alert_receipts a WHERE a.event_id=e.id AND a.account_id=?) acknowledged,
    CASE WHEN ? THEN (SELECT count(*) FROM alert_receipts a WHERE a.event_id=e.id) END receipts
    FROM site_events e JOIN buildings b ON b.id=e.building_id
    WHERE e.closed IS NULL AND (? OR e.kind!='Maintenance')
    ORDER BY e.kind='Emergency' DESC,e.id DESC`).all(account?.id??0,+admin,Number(!!account));
  const counts={};
  // Only infrastructure aggregates and deliberately published notices are public.
  for(const table of ['buildings','floors','rooms','laboratories','libraries','sensors',
      ...(account?['departments','courses','sections','books','copies']:[])]){
    counts[table]=db.prepare('SELECT count(*) n FROM '+table+' WHERE archived=0').get().n;
  }
  if(admin){
    for(const kind of ['student','faculty'])
      counts[kind==='student'?'students':'faculty']=db.prepare('SELECT count(*) n FROM profiles WHERE archived=0 AND kind=?').get(kind).n;
    counts.loans=db.prepare('SELECT count(*) n FROM loans WHERE returned IS NULL').get().n;
  }
  const out={now,events,counts,sites:[],rooms:[],sensors:[],history:[],role:account?.role??null};
  if(!account)return out;
  out.rooms=db.prepare(facilityQuery).all(now,now,now);
  out.sensors=db.prepare(`SELECT s.id,s.version,s.name,s.metric,s.source,s.building_id,b.name building,b.model_key,
      m.measured,m.received,m.quality,m.unit,m.value
    FROM sensors s JOIN buildings b ON b.id=s.building_id
    LEFT JOIN sensor_samples m ON m.id=(SELECT id FROM sensor_samples WHERE sensor_id=s.id
      AND building_id=s.building_id AND metric=s.metric ORDER BY measured DESC LIMIT 1)
      AND s.source='Unconnected device'
    WHERE s.archived=0 AND b.archived=0 ORDER BY s.code`).all()
    .map(row=>({...row,unit:limits[row.metric][0]}));
  if(admin){
    out.sites=db.prepare('SELECT id,name FROM buildings WHERE archived=0 ORDER BY name').all();
    out.history=db.prepare(`SELECT e.id,e.kind,e.message,e.opened,e.closed,b.name building,
      (SELECT count(*) FROM alert_receipts a WHERE a.event_id=e.id) receipts
      FROM site_events e JOIN buildings b ON b.id=e.building_id WHERE e.closed IS NOT NULL ORDER BY e.closed DESC LIMIT 30`).all();
  }
  return out;
}

export function smartRouter(db){
  const router=express.Router();
  router.use((req,res,next)=>{
    if(!hasSmart(db))return res.status(503).json({error:'Campus operations require the Phase 4 database.'});
    next();
  });
  router.get('/',(req,res)=>res.json(snapshot(db,req.account)));
  router.use((req,res,next)=>req.account?next():res.status(401).json({error:'Sign in to continue.'}));
  router.get('/sensors/:id',(req,res)=>{
    const sensor=positive(req.params.id);
    const rows=db.prepare(`SELECT m.measured,m.received,m.quality,m.source,m.unit,m.value
      FROM sensor_samples m JOIN sensors s ON s.id=m.sensor_id AND s.building_id=m.building_id AND s.metric=m.metric
      WHERE s.id=? AND s.archived=0 AND s.source='Unconnected device' ORDER BY m.measured DESC LIMIT 60`).all(sensor);
    res.json({rows});
  });
  router.post('/acknowledge',(req,res)=>{
    const id=positive(req.body?.id);
    write(db,()=>{
      ensure(db.prepare("SELECT 1 FROM site_events WHERE id=? AND kind='Emergency' AND closed IS NULL").get(id),'Alert no longer active.');
      if(db.prepare('INSERT OR IGNORE INTO alert_receipts VALUES(?,?,?)').run(id,req.account.id,Date.now()).changes)
        logAdmin(db,req,'site_events',id,'acknowledge','Emergency receipt');
    });
    res.json({ok:true});
  });
  router.use((req,res,next)=>req.account.role==='admin'?next():res.status(403).json({error:'Admin access required.'}));
  router.post('/open',(req,res)=>{
    const {kind,message,building_id}=req.body??{};
    ensure(['Emergency','Closure','Maintenance'].includes(kind),'Select an event type.',400);
    const text=input(message,4,240),site=positive(building_id);
    const id=write(db,()=>{
      ensure(db.prepare('SELECT 1 FROM buildings WHERE id=? AND archived=0').get(site),'Building unavailable.');
      if(kind==='Closure')ensure(!db.prepare("SELECT 1 FROM site_events WHERE building_id=? AND closed IS NULL AND kind='Closure'").get(site),'Already closed.');
      const event=db.prepare('INSERT INTO site_events(building_id,kind,message,opened,author) VALUES(?,?,?,?,?)')
        .run(site,kind,text,Date.now(),req.account.id).lastInsertRowid;
      logAdmin(db,req,'site_events',event,'open',kind);
      return event;
    });
    res.status(201).json({id});
  });
  router.post('/resolve',(req,res)=>{
    const id=positive(req.body?.id);
    write(db,()=>{
      ensure(db.prepare('UPDATE site_events SET closed=?,resolver=? WHERE id=? AND closed IS NULL')
        .run(Date.now(),req.account.id,id).changes,'Event already resolved or unavailable.');
      logAdmin(db,req,'site_events',id,'resolve','Campus event resolved');
    });
    res.json({ok:true});
  });
  router.post('/samples',(req,res)=>{
    const {sensor_id,version,value,quality,measured}=req.body??{};
    const received=Date.now();
    ensure(Number.isSafeInteger(measured)&&measured>0&&measured<=received,'Select a valid past measurement time.',400);
    ensure(['Unchecked','Verified','Suspect'].includes(quality),'Choose a quality flag.',400);
    const id=write(db,()=>{
      const sensor=db.prepare("SELECT * FROM sensors WHERE id=? AND archived=0 AND source='Unconnected device'").get(positive(sensor_id));
      ensure(sensor&&sensor.version===version,'Select an active, unconnected device and refresh its details.');
      const [unit,min,max]=limits[sensor.metric];
      ensure(Number.isFinite(value)&&value>=min&&value<=max&&(unit!=='people'||Number.isInteger(value)),'Invalid value for '+sensor.metric+'.',400);
      const saved=db.prepare(`INSERT INTO sensor_samples(sensor_id,building_id,metric,unit,value,source,quality,measured,received,author)
        VALUES(?,?,?,?,?,'Manual',?,?,?,?) ON CONFLICT(sensor_id,measured) DO NOTHING`)
        .run(sensor.id,sensor.building_id,sensor.metric,unit,value,quality,measured,received,req.account.id);
      ensure(saved.changes,'A reading already exists for this time.');
      logAdmin(db,req,'sensor_samples',saved.lastInsertRowid,'record','Manual reading for sensor '+sensor.id);
      return saved.lastInsertRowid;
    });
    res.status(201).json({id});
  });
  return router;
}
