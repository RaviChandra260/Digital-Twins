import {protectStudent} from './studentRules.mjs';
import express from 'express';
import {csv,logAdmin} from './admin.mjs';
import {positive} from './services.mjs';
import {hasTeaching} from './phase2.mjs';
import {requireRule as check,validateLab} from './teachingRules.mjs';

const kinds=['attendance','marks','assignments','announcements','labs'];
const graded=k=>k==='attendance'||k==='marks';
const ist=ms=>new Date(ms+19800000).toISOString().slice(0,10);
function field(input,min,max){
  check(typeof input==='string'&&input.trim().length>=min&&input.trim().length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(input),'Check the text fields and their lengths.',400);
  return input.trim();
}
const scope=`SELECT s.id,s.code,s.faculty_id,c.code courseCode,c.name course,m.code term,m.starts,m.ends,
    (SELECT count(*) FROM enrollments WHERE section_id=s.id AND archived=0) size
  FROM sections s JOIN courses c ON c.id=s.course_id JOIN terms m ON m.id=s.term_id
    JOIN profiles p ON p.id=s.faculty_id
  WHERE p.account_id=? AND p.kind='faculty' AND p.archived=0 AND s.archived=0 AND m.archived=0 AND c.archived=0`;
const roster=` FROM enrollments e JOIN profiles p ON p.id=e.student_id
  WHERE e.section_id=? AND e.archived=0 AND p.archived=0 AND p.kind='student'`;
const place=` LEFT JOIN laboratories l ON l.id=t.lab_id LEFT JOIN rooms r ON r.id=l.room_id
  LEFT JOIN floors f ON f.id=r.floor_id LEFT JOIN buildings b ON b.id=f.building_id `;
const locationFields='l.name lab,r.code roomCode,b.model_key,f.level,r.room_key,b.code site';
const stats=`SELECT e.id,p.code,p.name,p.detail,
  sum(CASE WHEN x.value='Present' THEN 1 ELSE 0 END) present,
  sum(CASE WHEN x.value IN ('Present','Absent') THEN 1 ELSE 0 END) classes,
  sum(CASE WHEN x.maximum IS NOT NULL THEN CAST(x.value AS INTEGER) END) earned,sum(x.maximum) possible
  FROM enrollments e JOIN profiles p ON p.id=e.student_id LEFT JOIN (
    SELECT v.enrollment_id,v.value,t.maximum FROM current_entries v JOIN teaching t ON t.id=v.item_id
    WHERE t.published=1 AND t.archived=0 AND t.section_id=?
  ) x ON x.enrollment_id=e.id WHERE e.section_id=? AND e.archived=0 AND p.archived=0
  GROUP BY e.id`;
function pageData(db,req,res,source,params,search,order,resource,section){
  const page=positive(req.query.page??1),q=field(req.query.q??'',0,100);
  check(page<=1000000,'Invalid page.',400);
  const from=' FROM ('+source+')'+(q?' WHERE instr(lower('+search+'),lower(?))>0':'');
  if(q)params.push(q);
  const total=db.prepare('SELECT count(*) n'+from).get(...params).n;
  const sql='SELECT *'+from+' ORDER BY '+order;
  if(req.query.export==='csv'){
    check(resource&&total>0&&total<=5000,'Select a class report with 1–5,000 students.',422);
    const rows=db.prepare(sql).all(...params);
    const exported=rows.map(({id,...r})=>({term:section.term,course:section.courseCode,section:section.code,...r,
      attendance_pct:r.classes?Math.round(100*r.present/r.classes):'',marks_pct:r.possible?Math.round(100*r.earned/r.possible):''}));
    logAdmin(db,req,'teaching',section.id,'export',resource+' · '+total+' records');
    return res.attachment('class-'+section.id+'.csv').type('text/csv').send(csv(exported));
  }
  res.json({total,rows:db.prepare(sql+' LIMIT 10 OFFSET ?').all(...params,(page-1)*10)});
}
export function studentFeed(db,req,res){
  if(!hasTeaching(db))return res.json({rows:[],total:0});
  const source=`SELECT t.id,t.kind,t.title,t.details,t.starts,t.ends,t.maximum,v.value,c.code course,s.code section,m.code term,${locationFields}
    FROM profiles p JOIN enrollments e ON e.student_id=p.id JOIN sections s ON e.section_id=s.id
    JOIN terms m ON s.term_id=m.id JOIN courses c ON c.id=s.course_id JOIN teaching t ON t.section_id=s.id
    LEFT JOIN current_entries v ON v.item_id=t.id AND v.enrollment_id=e.id ${place}
    WHERE p.account_id=? AND p.kind='student' AND p.archived=0 AND e.archived=0 AND s.archived=0 AND m.archived=0
      AND c.archived=0 AND t.published=1 AND t.archived=0 AND (t.kind NOT IN ('attendance','marks') OR v.id IS NOT NULL)`;
  const kind=req.query.kind;
  check(!kind||kinds.includes(kind),'Invalid filter.',400);
  pageData(db,req,res,source+(kind?' AND t.kind=?':''),kind?[req.account.id,kind]:[req.account.id],"title||' '||course||' '||term",'id DESC');
}
export function facultyRouter(db){
  const router=express.Router();
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  router.use((req,res,next)=>{
    check(hasTeaching(db),'Teaching tools require the Phase 2 database.',503);
    next();
  });
  router.get('/sections',(req,res)=>{
    const sections=all(scope+' ORDER BY m.starts DESC,c.code,s.code',req.account.id);
    const labs=sections.length?all(`SELECT l.id,l.name,r.capacity,b.code site,f.code floor,r.code room,b.model_key,f.level
      FROM laboratories l JOIN rooms r ON r.id=l.room_id JOIN floors f ON f.id=r.floor_id
      JOIN buildings b ON b.id=f.building_id WHERE l.archived=0 AND r.archived=0 AND f.archived=0 AND b.archived=0 ORDER BY l.name`):[];
    res.json({sections,labs});
  });
  router.use('/:section/:kind',(req,res,next)=>{
    const section=one(scope+' AND s.id=?',req.account.id,positive(req.params.section));
    check(section,'Section unavailable.',403);
    req.section=section;
    next();
  });
  router.get('/:section/:kind',(req,res)=>{
    const {kind}=req.params,s=req.section;
    if(kind==='students'||kind==='reports'){
      return pageData(db,req,res,stats,[s.id,s.id],"code||' '||name||' '||detail",'code COLLATE NOCASE,id',kind,s);
    }
    check(kinds.includes(kind),'Unknown class tool.',404);
    const sql=`SELECT t.*,${locationFields},(SELECT count(*) FROM current_entries v JOIN enrollments e ON e.id=v.enrollment_id
      WHERE v.item_id=t.id AND e.archived=0) recorded FROM teaching t ${place} WHERE t.section_id=? AND t.kind=? AND t.archived=?`;
    pageData(db,req,res,sql,[s.id,kind,Number(req.query.archived==='1')],"title||' '||details||' '||coalesce(lab,'')",'id DESC');
  });
  function item(req){
    const row=one('SELECT * FROM teaching WHERE id=? AND section_id=? AND kind=?',positive(req.params.id),req.section.id,req.params.kind);
    check(row,'Teaching record unavailable.',404);
    return row;
  }
  router.get('/:section/:kind/:id',(req,res)=>{
    const t=item(req);
    check(graded(t.kind)&&!t.archived,'This record has no active register.',404);
    const rows=all(`SELECT e.id,p.code,p.name,(SELECT value FROM teaching_entries v WHERE v.item_id=? AND v.enrollment_id=e.id ORDER BY v.id DESC LIMIT 1) value`+roster+' ORDER BY p.code',t.id,t.section_id);
    const history=all(`SELECT p.code,v.recorded,v.value,v.reason FROM teaching_entries v JOIN enrollments e ON v.enrollment_id=e.id
      JOIN profiles p ON e.student_id=p.id WHERE v.item_id=? AND e.archived=0 AND v.reason!='' ORDER BY v.id DESC LIMIT 20`,t.id);
    res.json({item:t,rows,history});
  });
  function saveEntries(req,t,body){
    const {entries}=body;
    check(graded(t.kind)&&!t.archived&&Array.isArray(entries)&&entries.length>0&&entries.length<=100,'Save 1–100 entries at a time.',400);
    const reason=t.published?field(body.reason,3,250):'';
    const seen=new Set();
    const select=db.prepare('SELECT e.id'+roster+' AND e.id=?');
    const insert=db.prepare('INSERT INTO teaching_entries(item_id,enrollment_id,actor,value,reason) VALUES(?,?,?,?,?)');
    let count=0;
    for(const entry of entries){
      const id=positive(entry?.id),v=entry.value;
      check(!seen.has(id)&&select.get(t.section_id,id),'Duplicate or unavailable student.',400);
      seen.add(id);
      check(t.kind==='attendance'?['Present','Absent','Excused'].includes(v):
        (typeof v==='number'||typeof v==='string')&&/^(0|[1-9]\d*)$/.test(String(v))&&Number(v)<=t.maximum,'Check attendance or marks range.',400);
      if(one('SELECT value FROM current_entries WHERE item_id=? AND enrollment_id=?',t.id,id)?.value===String(v))continue;
      insert.run(t.id,id,req.account.id,String(v),reason);count++;
    }
    check(count,'No changes to save.',400);
    run('UPDATE teaching SET version=version+1 WHERE id=?',t.id);
    return (t.published?'Correction':'Draft')+' · '+count+' entries';
  }
  function validated(req,old,data){
    const kind=req.params.kind;
    const values={title:field(data.title,2,120),details:field(data.details??'',kind==='assignments'||kind==='announcements'?2:0,2000),
      starts:null,ends:null,maximum:null,lab_id:null};
    if(kind==='marks'){
      values.maximum=positive(data.maximum);
      check(values.maximum<=10000,'Maximum must be between 1 and 10,000.',400);
    }
    const validTime=ms=>Number.isSafeInteger(ms)&&ms>0&&ms<8640000000000000-19800000&&ms%60000===0&&ist(ms)>=req.section.starts&&ist(ms)<=req.section.ends;
    if(['assignments','attendance','labs'].includes(kind)){
      check(validTime(data.starts),'Select a date and time within the academic term.',400);
      values.starts=data.starts;
      if(kind==='attendance')check(values.starts<=Date.now(),'Attendance cannot be taken in advance.',400);
      else check(values.starts>Date.now(),'Choose a future time.',400);
    }
    if(kind==='labs'){
      values.lab_id=positive(data.lab_id);
      check(validTime(data.ends)&&data.ends>data.starts&&data.ends-data.starts<=86400000,'Choose a later end within the term and within 24 hours.',400);
      values.ends=data.ends;
      validateLab(db,req.section,{...values,id:old?.id});
    }
    if(old&&graded(kind)&&(values.maximum!==old.maximum||values.starts!==old.starts))
      check(!one('SELECT 1 FROM teaching_entries WHERE item_id=?',old.id),'Time and scale are locked after recording results.');
    return values;
  }
  router.post('/:section/:kind/:id?',(req,res)=>{
    const s=req.section,k=req.params.kind,body=req.body??{},action=body.action;
    check(kinds.includes(k),'Unknown class tool.',404);
    db.exec('BEGIN IMMEDIATE');
    try{
      const old=req.params.id?item(req):null;
      let id=old?.id,summary=k;
      if(old)check(body.version===old.version,'Record changed. Refresh before continuing.');
      if(!old||action==='edit'){
        check(old?!old.archived&&(!old.published||!graded(k)):action==='create','Invalid draft action.',400);
        const data=validated(req,old,body),keys=Object.keys(data),args=Object.values(data);
        if(old){
          protectStudent(db,'teaching',old,action,data);
          const changes=keys.filter(key=>data[key]!==old[key]);
          check(changes.length,'No changes to save.',400);
          run('UPDATE teaching SET '+keys.map(key=>key+'=?').join(',')+',version=version+1 WHERE id=?',...args,id);
          summary+=' · '+changes.join(', ');
        }else{
          id=run('INSERT INTO teaching(section_id,kind,author,'+keys.join(',')+') VALUES(?,?,?,'+keys.map(()=>'?').join(',')+')',
            s.id,k,req.account.id,...args).lastInsertRowid;
        }
      }else if(action==='save'){
        summary+=' · '+saveEntries(req,old,body);
      }else if(action==='publish'){
        check(!old.published&&!old.archived,'This record is no longer a draft.');
        validated(req,old,old);
        if(graded(k)){
          const missing=one('SELECT count(*) n'+roster+' AND NOT EXISTS(SELECT 1 FROM teaching_entries v WHERE v.item_id=? AND v.enrollment_id=e.id)',s.id,id);
          check(s.size>0&&!missing.n,'Record a value for every enrolled student before publishing.');
        }
        run('UPDATE teaching SET published=1,version=version+1 WHERE id=?',id);
      }else if(action==='delete'){
        check(old.archived&&!old.published&&!one('SELECT 1 FROM teaching_entries WHERE item_id=?',id),'Only unused archived drafts can be deleted.');
        run('DELETE FROM teaching WHERE id=?',id);
      }else{
        check(action===(old.archived?'restore':'archive'),'Invalid status change.',400);
        if(old.archived&&old.published&&k==='labs')validated(req,old,old);
        protectStudent(db,'teaching',old,action);
        run('UPDATE teaching SET archived=1-archived,version=version+1 WHERE id=?',id);
      }
      logAdmin(db,req,'teaching',id,action,summary+' · section #'+s.id);
      db.exec('COMMIT');
      res.status(old?200:201).json({id,version:old?old.version+1:1});
    }catch(err){
      db.exec('ROLLBACK');
      if(err.message.includes('UNIQUE constraint failed'))return res.status(409).json({error:'A register at this time or assessment of this name already exists.'});
      throw err;
    }
  });
  return router;
}
