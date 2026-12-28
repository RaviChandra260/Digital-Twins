import {requireOpen} from './smartRules.mjs';
import express from 'express';
import {csv,logAdmin} from './admin.mjs';
import {positive} from './services.mjs';
import {requireRule as check} from './teachingRules.mjs';
import {input,list,write,labCapacity,checkLabOverlap} from './studentRules.mjs';
import {hasStudent} from './phase3.mjs';

const work=`SELECT i.id,i.title,i.details,i.course,i.term,i.section,i.starts,i.version,
  (SELECT count(*) FROM submissions x WHERE x.item_id=i.id AND x.enrollment_id=i.enrollment_id AND x.account_id=i.account_id) revisions
  FROM student_items i WHERE i.account_id=? AND i.kind='assignments'`;
const results=`SELECT i.id,i.kind,i.title,i.course,i.course_name,i.section,i.term,i.starts,v.value,i.maximum
  FROM student_items i JOIN current_entries v ON v.item_id=i.id AND v.enrollment_id=i.enrollment_id
  WHERE i.account_id=? AND i.kind IN ('marks','attendance')`;
const labSlots=`SELECT t.id,'Lab' kind,t.title,t.starts,t.ends,0 cancelled,
    l.name||' · '||b.code||' / '||f.code||' / '||r.code location,${labCapacity} capacity,
    (SELECT count(*) FROM lab_reservations a WHERE a.item_id=t.id) booked,
    EXISTS(SELECT 1 FROM lab_reservations a WHERE a.item_id=t.id AND a.account_id=t.account_id) mine,
    b.model_key,f.level,r.room_key,r.code roomCode,t.course,t.version
    FROM student_items t JOIN laboratories l ON t.lab_id=l.id JOIN rooms r ON r.id=l.room_id
    JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id
    WHERE t.kind='labs' AND t.account_id=? AND l.archived=0`;
const slots=labSlots+` UNION ALL SELECT s.id,'Library',s.title,s.starts,s.ends,s.cancelled,s.location,s.capacity,
    (SELECT count(*) FROM reservations a WHERE a.session_id=s.id),
    EXISTS(SELECT 1 FROM reservations a WHERE a.session_id=s.id AND a.student_id=?),
    b.model_key,f.level,r.room_key,r.code,NULL,1 FROM library_sessions s
    LEFT JOIN session_locations x ON x.session_id=s.id LEFT JOIN libraries l ON x.library_id=l.id
    LEFT JOIN rooms r ON r.id=l.room_id LEFT JOIN floors f ON f.id=r.floor_id LEFT JOIN buildings b ON b.id=f.building_id`;
const totals=`sum(CASE WHEN value='Present' THEN 1 ELSE 0 END) present,
    sum(CASE WHEN value IN ('Present','Absent') THEN 1 ELSE 0 END) classes,
    sum(CASE WHEN kind='marks' THEN CAST(value AS INTEGER) END) earned,sum(maximum) possible`;

export function studentRouter(db){
  const router=express.Router();
  const one=(sql,...params)=>db.prepare(sql).get(...params);
  const all=(sql,...params)=>db.prepare(sql).all(...params);
  router.use((req,res,next)=>{
    check(hasStudent(db),'Student dashboard requires Phase 3.',503);
    next();
  });
  router.get('/home',(req,res)=>{
    const uid=req.account.id,now=Date.now();
    const profile=one(`SELECT p.code,p.name,p.detail,d.name department FROM profiles p JOIN departments d ON d.id=p.department_id
      WHERE p.kind='student' AND p.archived=0 AND p.account_id=?`,uid);
    const personal=one('SELECT preferred_name,phone,contact_email,bio,version FROM student_personal WHERE account_id=?',uid);
    const pending=all('SELECT id,title,course,starts,count(*) OVER() total FROM ('+work+') WHERE revisions=0 AND starts>? ORDER BY starts LIMIT 4',uid,now);
    const plans=all('SELECT *,count(*) OVER() total FROM ('+slots+') WHERE mine AND NOT cancelled AND ends>? ORDER BY starts LIMIT 4',uid,uid,now);
    const pendingCount=pending[0]?.total??0,bookingCount=plans[0]?.total??0;
    const news=all("SELECT title,course,details,id FROM student_items WHERE account_id=? AND kind='announcements' ORDER BY id DESC LIMIT 3",uid);
    const courses=all('SELECT course,course_name,section,term,'+totals+' FROM ('+results+') GROUP BY term,course,section ORDER BY term,course',uid);
    const stats={present:0,classes:0,earned:null,possible:null};
    for(const course of courses){
      stats.present+=course.present;
      stats.classes+=course.classes;
      if(course.possible!==null){
        stats.earned=(stats.earned??0)+course.earned;
        stats.possible=(stats.possible??0)+course.possible;
      }
    }
    res.json({pendingCount,bookingCount,profile:profile??null,personal:personal??{preferred_name:req.account.name,phone:'',contact_email:'',bio:'',version:0},
      login:req.account.email,pending,plans,news,stats,courses});
  });
  router.post('/profile',(req,res)=>{
    const uid=req.account.id,b=req.body??{};
    check(Object.keys(b).every(k=>['preferred_name','contact_email','phone','bio','version'].includes(k)),'Only personal contact fields can be edited.',400);
    const name=input(b.preferred_name,1,80),email=input(b.contact_email??'',0,254),phone=input(b.phone??'',0,20),bio=input(b.bio??'',0,400);
    check(!email||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),'Check your contact email.',400);
    check(!phone||(/^\+?[0-9 ()-]+$/.test(phone)&&/^\d{7,15}$/.test(phone.replace(/\D/g,''))),'Enter 7–15 phone digits.',400);
    check(!/[\r\n]/.test(name),'Enter a single-line name.',400);
    write(db,()=>{
      const old=one('SELECT version FROM student_personal WHERE account_id=?',uid);
      check((old?.version??0)===b.version,'Profile changed. Refresh before saving.');
      db.prepare(`INSERT INTO student_personal(account_id,preferred_name,phone,contact_email,bio) VALUES(?,?,?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET preferred_name=excluded.preferred_name,phone=excluded.phone,
          contact_email=excluded.contact_email,bio=excluded.bio,version=version+1`).run(uid,name,phone,email,bio);
      logAdmin(db,req,'student_profile',uid,'edit','Personal details');
    });
    res.json({ok:true});
  });
  router.get('/results',(req,res)=>{
    const kind=req.query.kind,uid=req.account.id;
    check(!kind||['marks','attendance'].includes(kind),'Unknown type.',400);
    const sql=results+(kind?' AND i.kind=?':''),params=kind?[uid,kind]:[uid];
    const search="course||' '||course_name||' '||term||' '||title||' '||value";
    if(req.query.export==='csv'){
      const q=input(req.query.q??'',0,100);
      const rows=all('SELECT course,term,section,kind,title,starts,value,maximum FROM ('+sql+') WHERE instr(lower('+search+'),lower(?))>0 ORDER BY id DESC LIMIT 5001',...params,q);
      check(rows.length>0&&rows.length<=5000,'Select 1–5,000 records to export.',422);
      for(const row of rows)if(row.starts)row.starts=new Date(row.starts).toISOString();
      logAdmin(db,req,'student_profile',uid,'export','Published results');
      return res.attachment('my-results.csv').type('text/csv').send(csv(rows));
    }
    res.json(list(db,req,sql,params,search,'id DESC'));
  });
  router.get('/assignments',(req,res)=>{
    const state=req.query.state??'all';
    const conditions={pending:'revisions=0 AND starts>?',submitted:'revisions>0',missed:'revisions=0 AND starts<=?',all:'1'};
    check(Object.hasOwn(conditions,state)&&typeof state==='string','Unknown filter.',400);
    const args=[req.account.id];
    if(state==='pending'||state==='missed')args.push(Date.now());
    const target=req.query.id;
    if(target)args.push(positive(target));
    res.json(list(db,req,'SELECT * FROM ('+work+') WHERE '+conditions[state]+(target?' AND id=?':''),args,"title||' '||course||' '||term",'starts DESC,id DESC'));
  });
  router.get('/bookings',(req,res)=>{
    const uid=req.account.id,kind=req.query.kind,state=req.query.state??'upcoming';
    check(!kind||['Library','Lab'].includes(kind),'Unknown session type.',400);
    const where={upcoming:'ends>? AND (cancelled=0 OR mine)',mine:'ends>? AND mine',past:'ends<=? AND mine'};
    check(typeof state==='string'&&Object.hasOwn(where,state),'Unknown schedule.',400);
    const params=[uid,uid,Date.now()];
    if(kind)params.push(kind);
    res.json(list(db,req,'SELECT * FROM ('+slots+') WHERE '+where[state]+(kind?' AND kind=?':''),params,
      "title||' '||location||' '||coalesce(course,'')",state==='past'?'starts DESC,kind,id':'starts,kind,id'));
  });
  router.post('/labs/:id/:action',(req,res)=>{
    const id=positive(req.params.id),uid=req.account.id,action=req.params.action;
    check(['reserve','release'].includes(action),'Unknown action.',400);
    write(db,()=>{
      const slot=one(labSlots+' AND t.id=?',uid,id);
      check(slot,'Lab session unavailable.',404);
      check(slot.starts>Date.now(),'This lab session has already started.');
      if(action==='reserve'){
        requireOpen(db,one('SELECT room_id FROM teaching t JOIN laboratories l ON l.id=t.lab_id WHERE t.id=?',id)?.room_id);
        check(slot.version===req.body?.version,'Session changed. Refresh before reserving.');
        check(!slot.mine&&slot.booked<slot.capacity,'This lab is full or you already have a seat.');
        checkLabOverlap(db,uid,slot.starts,slot.ends);
        check(!one(`SELECT 1 FROM library_sessions s JOIN reservations a ON a.session_id=s.id
          WHERE a.student_id=? AND s.cancelled=0 AND s.starts<? AND s.ends>?`,uid,slot.ends,slot.starts),'You have a library reservation at this time.');
        db.prepare(`INSERT INTO lab_reservations(item_id,account_id,enrollment_id)
          SELECT id,account_id,enrollment_id FROM student_items WHERE account_id=? AND id=?`).run(uid,id);
      }else{
        check(slot.mine,'You do not have a seat for this session.');
        db.prepare('DELETE FROM lab_reservations WHERE item_id=? AND account_id=?').run(id,uid);
      }
      logAdmin(db,req,'lab_reservations',id,action,'Lab seat');
    });
    res.json({ok:true});
  });
  return router;
}
