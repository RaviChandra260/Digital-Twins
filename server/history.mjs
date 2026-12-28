import {ensure,positive} from './services.mjs';
import {csv,logAdmin} from './admin.mjs';
import {write} from './studentRules.mjs';

import {period,day,DAY} from './dates.mjs';
// Group by local day in SQLite. The service returns at most 90 daily rows plus comparison totals.
export function report(db,account,params){
  const {id,role}=account;
  const {start,end}=period(params);
  const first=start-(end-start);
  const rows=Array.from({length:(end-first)/DAY},(_,i)=>({date:day(first+DAY*i)}));
  const columns=[];
  const add=(name,sql,args=[])=>{
    columns.push(name);
    for(const row of rows)row[name]=0;
    const data=db.prepare(`SELECT CAST((stamp-?)/86400000 AS INTEGER) bucket,sum(amount) n
      FROM (${sql}) WHERE stamp>=? AND stamp<? GROUP BY bucket`).all(first,...args,first,end);
    for(const r of data)rows[r.bucket][name]=r.n;
  };
  let scope,source;
  if(role==='admin'){
    const building=params.building?positive(params.building):null;
    const site=building&&db.prepare('SELECT name FROM buildings WHERE id=?').get(building);
    ensure(!building||site,'Unknown building.',404);
    scope=site?.name??'All buildings';
    source='Site events by opening and resolution date, manual samples by measurement date, sessions by start date. Includes current uncancelled linked sessions only.';
    const where=building?' AND building_id=?':'',args=building?[building]:[];
    for(const kind of ['Maintenance','Emergency','Closure'])
      add(kind,"SELECT opened stamp,1 amount FROM site_events WHERE kind=?"+where,[kind,...args]);
    add('Resolved','SELECT closed stamp,1 amount FROM site_events WHERE closed IS NOT NULL'+where,args);
    add('Verified','SELECT measured stamp,1 amount FROM sensor_samples WHERE quality=\'Verified\''+where,args);
    add('Other samples','SELECT measured stamp,1 amount FROM sensor_samples WHERE quality!=\'Verified\''+where,args);
    add('Lab sessions',`SELECT t.starts stamp,1 amount FROM teaching t JOIN laboratories l ON l.id=t.lab_id
      JOIN rooms r ON r.id=l.room_id JOIN floors f ON f.id=r.floor_id WHERE t.published=1 AND t.archived=0`+where,args);
    add('Library sessions',`SELECT t.starts stamp,1 amount FROM library_sessions t JOIN session_locations x ON x.session_id=t.id
      JOIN libraries l ON l.id=x.library_id JOIN rooms r ON r.id=l.room_id JOIN floors f ON f.id=r.floor_id WHERE t.cancelled=0`+where,args);
  }else{
    ensure(!params.building,'Building reports require an administrator.',403);
    const student=role==='student';
    scope=student?'My enrolled courses':'My assigned sections';
    source='Active enrolments, published records only. Attendance uses class date, marks use the latest entry date and submissions count each revision.';
    const from=` FROM teaching t JOIN sections s ON s.id=t.section_id JOIN terms m ON m.id=s.term_id JOIN courses c ON c.id=s.course_id
      JOIN enrollments e ON e.section_id=s.id JOIN profiles p ON p.id=e.student_id JOIN profiles f ON f.id=s.faculty_id `;
    const filter=` WHERE ${student?'p':'f'}.account_id=? AND p.kind='student' AND p.archived=0 AND f.kind='faculty'
      AND ${student?'1=1':'f.archived=0'} AND m.archived=0 AND c.archived=0 AND s.archived=0 AND e.archived=0 AND t.published=1 AND t.archived=0`;
    const grade=from+' JOIN current_entries v ON v.item_id=t.id AND v.enrollment_id=e.id '+filter;
    for(const value of ['Present','Absent','Excused'])
      add(value,"SELECT t.starts stamp,1 amount "+grade+" AND t.kind='attendance' AND v.value=?",[id,value]);
    add('Points earned',"SELECT v.recorded*1000 stamp,CAST(v.value AS INTEGER) amount "+grade+" AND t.kind='marks'",[id]);
    add('Points possible',"SELECT v.recorded*1000 stamp,t.maximum amount "+grade+" AND t.kind='marks'",[id]);
    add('Submissions','SELECT x.submitted*1000 stamp,1 amount '+from+
      ' JOIN submissions x ON x.item_id=t.id AND x.enrollment_id=e.id AND x.account_id=p.account_id '+filter,[id]);
    if(student){
      add('Library bookings','SELECT s.starts stamp,1 amount FROM library_sessions s JOIN reservations r ON r.session_id=s.id WHERE s.cancelled=0 AND r.student_id=?',[id]);
      add('Lab bookings',"SELECT i.starts stamp,1 amount FROM student_items i JOIN lab_reservations r ON i.id=r.item_id AND i.enrollment_id=r.enrollment_id AND i.account_id=r.account_id WHERE i.account_id=?",[id]);
    }
  }
  const past=rows.splice(0,rows.length/2);
  const totals=items=>Object.fromEntries(columns.map(c=>[c,items.reduce((n,r)=>n+r[c],0)]));
  return {role,scope,source,from:day(start),to:day(end-1),previousFrom:day(first),generated:Date.now(),
    columns,rows,totals:totals(rows),previous:totals(past)};
}

export function reportRoutes(router,db){
  router.get('/report',(req,res)=>{
    let data;
    if(req.query.saved){
      ensure(req.account.role==='admin','Admin access required.',403);
      const row=db.prepare('SELECT payload FROM report_snapshots WHERE id=?').get(positive(req.query.saved));
      ensure(row,'Snapshot not found.',404);
      data=JSON.parse(row.payload);
    }else data=report(db,req.account,req.query);
    if(req.query.export==='csv'){
      const rows=data.rows.map(r=>({scope:data.scope,role:data.role,generated:new Date(data.generated).toISOString(),...r}));
      logAdmin(db,req,'historical_reports',null,'export','Daily counts · '+data.from+' to '+data.to);
      return res.attachment('campus-'+data.from+'-'+data.to+'.csv').type('text/csv').send(csv(rows));
    }
    res.json(data);
  });
  router.get('/snapshots',(req,res)=>{
    ensure(req.account.role==='admin','Admin access required.',403);
    res.json(db.prepare(`SELECT id,saved,json_extract(payload,'$.scope') scope,json_extract(payload,'$.from') start,
      json_extract(payload,'$.to') end FROM report_snapshots ORDER BY id DESC LIMIT 50`).all());
  });
  router.post('/snapshots',(req,res)=>{
    ensure(req.account.role==='admin','Admin access required.',403);
    const id=write(db,()=>{
      const payload=report(db,req.account,req.body??{});
      const id=db.prepare('INSERT INTO report_snapshots(author,saved,payload) VALUES(?,?,?)')
        .run(req.account.id,payload.generated,JSON.stringify(payload)).lastInsertRowid;
      logAdmin(db,req,'historical_reports',id,'save','Daily counts · '+payload.from+' to '+payload.to);
      return id;
    });
    res.status(201).json({id});
  });
}
