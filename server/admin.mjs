import {midnight,DAY} from './dates.mjs';
import {protectSite} from './smartRules.mjs';
import {protectTeaching} from './teachingRules.mjs';
import {serviceNames,guardLinks,guardRoom} from './services.mjs';
import {hasServices} from './phase1c.mjs';
import {catalog,hasCatalog,listings,picker,summary,catalogValues,validateDependencies} from './catalog.mjs';
import express from 'express';
import {randomUUID} from 'node:crypto';
import {enabled} from './phase1a.mjs';

function check(ok,message,status=400){
  if(!ok)throw Object.assign(new Error(message),{status});
}
function field(value,min,max){
  check(typeof value==='string' && !/[\u0000-\u001f\u007f]/.test(value),'Check text fields for invalid characters.');
  const text=value.trim();
  check(text.length>=min&&text.length<=max,'Required field missing or too long.');
  return text;
}
function integer(value){
  check(/^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value)),'Invalid record number.');
  return Number(value);
}
const kinds={students:'student',faculty:'faculty'};
const resources=['students','faculty','departments','audit'];
function csvCell(value){
  const text=String(value??'');
  const safe=/^\s*[=+@-]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
}
export function csv(rows){
  const columns=Object.keys(rows[0]);
  return '\uFEFF'+[columns,...rows.map(row=>columns.map(key=>row[key]))]
    .map(row=>row.map(csvCell).join(',')).join('\r\n');
}

export function logAdmin(db,req,resource,id,action,summary){
  req.auditId??=randomUUID();
  const events=['teaching','student_profile','submissions','lab_reservations','complaints','site_events','sensor_samples','inspection_reviews','inbox_preferences','historical_reports','knowledge','amenities'].includes(resource)||serviceNames.includes(resource)?'service_events':catalog.includes(resource)?'campus_events':'admin_events';
  db.prepare('INSERT INTO '+events+'(actor_id,resource,record_id,action,summary,request_id) VALUES(?,?,?,?,?,?)')
    .run(req.account.id,resource,id,action,summary,req.auditId);
}

export function recordAccessChange(db,req,previous,role,active){
  if(!enabled(db))return;
  const detail=[];
  if(hasServices(db)&&(!active||role!==previous.role)){
    for(const grant of db.prepare('SELECT * FROM permissions WHERE account_id=?').all(previous.id)){
      db.prepare('DELETE FROM permissions WHERE id=?').run(grant.id);
      logAdmin(db,req,'permissions',grant.id,'revoke',grant.scope+' · account #'+previous.id);
    }
  }
  if(previous.role!==role){
    detail.push(previous.role+' → '+role);
    const profile=db.prepare('SELECT id,kind FROM profiles WHERE account_id=?').get(previous.id);
    if(profile){
      db.prepare('UPDATE profiles SET account_id=NULL, version=version+1 WHERE id=?').run(profile.id);
      logAdmin(db,req,profile.kind==='student'?'students':'faculty',profile.id,'unlink','Account role changed');
    }
  }
  if(!!previous.enabled!==active)detail.push(active?'enabled':'disabled');
  logAdmin(db,req,'accounts',previous.id,'edit',detail.join(', ')||'Access reapplied');
}

export function adminRouter(db){
  const router=express.Router();
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  router.use((req,res,next)=>{
    if(!enabled(db))return res.status(503).json({error:'Phase 1A is pending database approval. Your existing portal is still available.'});
    next();
  });
  const extended=hasCatalog(db);
  const allowed=extended?[...resources,...catalog]:resources;
  router.get('/picker',(req,res)=>{
    check(extended,'Campus directory is unavailable.',503);
    res.json(picker(db));
  });
  router.get('/summary',(req,res)=>{
    const count=kind=>one('SELECT count(*) n FROM profiles WHERE archived=0 AND kind=?',kind).n;
    res.json({...summary(db),students:count('student'),faculty:count('faculty'),
      departments:one('SELECT count(*) n FROM departments WHERE archived=0').n,
      options:all('SELECT id,code,name FROM departments WHERE archived=0 ORDER BY code')});
  });
  router.get('/links',(req,res)=>{
    const kind=req.query.kind;
    check(['student','faculty'].includes(kind),'Unknown account type.');
    const q=field(req.query.q??'',0,100);
    res.json(all(`SELECT a.id,a.name,a.email FROM accounts a LEFT JOIN profiles p ON p.account_id=a.id
      WHERE a.role=? AND a.enabled=1 AND p.id IS NULL
      AND instr(lower(a.name||' '||a.email),lower(?))>0 ORDER BY a.email LIMIT 20`,kind,q));
  });

  router.get('/:resource',(req,res)=>{
    const resource=req.params.resource;
    check(allowed.includes(resource),'Unknown directory.',404);
    const audit=resource==='audit', dept=resource==='departments';
    const q=field(req.query.q??'',0,100);
    const page=integer(req.query.page??1);
    check(page<=1000000,'Page out of range.');
    const args=[], conditions=[];
    function where(sql,arg){conditions.push(sql);args.push(arg);}
    let select,from,order,search;
    if(audit){
      select='t.id,t.occurred_at,a.name actor,t.actor_id,t.resource,t.record_id,t.action,t.summary,t.request_id';
      from=(hasServices(db)?'all_directory_events':extended?'directory_events':'admin_events')+' t JOIN accounts a ON a.id=t.actor_id';
      order='t.occurred_at DESC,abs(t.id) DESC,t.id DESC';
      search="a.name||' '||t.action||' '||t.resource||' '||coalesce(t.record_id,'')||' '||t.summary||' '||t.request_id";
      if(req.query.from)where('t.occurred_at>=?',midnight(req.query.from)/1000);
      if(req.query.to)where('t.occurred_at<?',(midnight(req.query.to)+DAY)/1000);
      if(req.query.from&&req.query.to)check(req.query.from<=req.query.to,'Invalid date range.');
      if(req.query.resource){
        check([...allowed,...serviceNames,'teaching','student_profile','submissions','lab_reservations','complaints','site_events','sensor_samples','inspection_reviews','inbox_preferences','historical_reports','knowledge','amenities','accounts','library_sessions'].includes(req.query.resource),'Unknown filter.');
        where('t.resource=?',req.query.resource);
      }
    }else{
      const state=req.query.state??'active';
      check(['active','archived'].includes(state),'Unknown status.');
      where('t.archived=?',Number(state==='archived'));
      order='t.name COLLATE NOCASE,t.id';
      if(catalog.includes(resource)){
        const [columns,tables]=listings[resource];
        select='t.*';
        from='(SELECT '+columns+' FROM '+tables+') t';
        search="t.code||' '||t.name";
        if(resource!=='buildings')search+="||' '||coalesce(t.building,'')";
        if(resource==='courses'||resource==='laboratories')search+="||' '||coalesce(t.room,'')";
        if(resource==='courses')search+="||' '||t.department";
        if(req.query.building)where('t.building_id=?',integer(req.query.building));
        if(resource==='courses'&&req.query.department)where('t.department_id=?',integer(req.query.department));
      }else if(dept){
        select='t.*,(SELECT count(*) FROM profiles WHERE department_id=t.id) members';
        from='departments t';
        search="t.code||' '||t.name";
      }else{
        where('t.kind=?',kinds[resource]);
        if(req.query.department)where('t.department_id=?',integer(req.query.department));
        select='t.*,d.code department,a.email linked_email,a.enabled account_enabled';
        from='profiles t JOIN departments d ON d.id=t.department_id LEFT JOIN accounts a ON a.id=t.account_id';
        search="t.code||' '||t.name||' '||coalesce(t.email,'')||' '||d.code||' '||t.detail";
      }
    }
    if(q)where('instr(lower('+search+'),lower(?))>0',q);
    const suffix=' FROM '+from+(conditions.length?' WHERE '+conditions.join(' AND '):'');
    const total=one('SELECT count(*) n'+suffix,...args).n;
    const sql='SELECT '+select+suffix+' ORDER BY '+order;
    if(req.query.export==='csv'){
      check(total>0&&total<=5000,'Export requires 1–5,000 results. Narrow your filters.',422);
      const rows=all(sql,...args);
      if(audit)for(const row of rows)row.occurred_at=new Date(row.occurred_at*1000).toISOString();
      logAdmin(db,req,resource,null,'export',resource+' · '+total+' rows');
      return res.attachment(resource+'.csv').type('text/csv').send(csv(rows));
    }
    const perPage=10;
    res.json({total,perPage,rows:all(sql+' LIMIT ? OFFSET ?',...args,perPage,(page-1)*perPage)});
  });

  router.post('/:resource/:id?',(req,res)=>{
    const resource=req.params.resource;
    check(allowed.includes(resource)&&resource!=='audit','Unknown directory.',404);
    const asset=catalog.includes(resource);
    const dept=resource==='departments',table=asset?resource:dept?'departments':'profiles';
    const body=req.body??{};
    const action=body.action;
    const id=req.params.id?integer(req.params.id):null;
    check(id?['edit','archive','restore','delete'].includes(action):action==='create','Invalid action.');
    db.exec('BEGIN IMMEDIATE');
    try{
      const row=id?one('SELECT * FROM '+table+' WHERE id=?',id):null;
      if(id){
        check(row&&(asset||dept||row.kind===kinds[resource]),'Record not found.',404);
        check(row.version===body.version,'This record changed. Refresh and try again.',409);
        check(!!row.archived===['restore','delete'].includes(action),'Record status changed.',409);
      }
      protectSite(db,table,row,action);
      if(id&&['archive','delete'].includes(action))protectTeaching(db,table,row,action);
      if(['archive','delete'].includes(action))guardLinks(db,table,id,action);
      let record=id,summary='';
      if(action==='create'||action==='edit'){
        const code=field(body.code,asset?1:2,dept?24:32).toUpperCase();
        check(/^[A-Z0-9][A-Z0-9._/-]*$/.test(code),'Use letters, digits, dots, dashes, slashes or underscores for the ID.');
        const values={code,name:field(body.name,2,100)};
        if(asset)Object.assign(values,catalogValues(db,table,body,id));
        else if(!dept){
          const kind=kinds[resource];
          const department=integer(body.department_id);
          check(one('SELECT 1 FROM departments WHERE id=? AND archived=0',department),'Choose an active department.',409);
          const email=body.email?field(body.email,5,254).toLowerCase():null;
          check(!email||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),'Enter a valid contact email.');
          const link=body.account_id===undefined?(row?.account_id??null):body.account_id===null?null:integer(body.account_id);
          if(link && link!==row?.account_id){
            check(body.verified===true,'Confirm identity before linking.');
            check(one('SELECT 1 FROM accounts WHERE id=? AND enabled=1 AND role=?',link,kind),'Choose an active account with the matching role.',409);
          }
          Object.assign(values,{kind,department_id:department,email,detail:field(body.detail,1,80),account_id:link});
        }
        if(id)protectTeaching(db,table,row,action,values);
        if(id&&resource==='rooms')guardRoom(db,id,values,row);
        const keys=Object.keys(values);
        if(id){
          const changed=keys.filter(key=>row[key]!==values[key]);
          check(changed.length,'No changes to save.');
          run('UPDATE '+table+' SET '+keys.map(k=>k+'=?').join(',')+',version=version+1 WHERE id=?',...Object.values(values),id);
          summary=changed.join(', ');
        }else{
          record=run('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')',...Object.values(values)).lastInsertRowid;
          summary=values.account_id?'Created and linked':'Created';
        }
      }else if(action==='delete'){
        if(extended)validateDependencies(db,table,id,action);
        check(dept?!one('SELECT 1 FROM profiles WHERE department_id=?',id):!row.account_id,
          'Referenced records cannot be deleted. Unlink or reassign first.',409);
        run('DELETE FROM '+table+' WHERE id=?',id);
        summary='Archived record removed';
      }else{
        if(extended&&action==='archive')validateDependencies(db,table,id,action);
        if(dept&&action==='archive')check(!one('SELECT 1 FROM profiles WHERE department_id=? AND archived=0',id),
          'Move or archive active members first.',409);
        if(asset&&action==='restore')catalogValues(db,table,row,id);
        if(!asset&&!dept&&action==='restore')check(one('SELECT 1 FROM departments WHERE id=? AND archived=0',row.department_id),
          'Restore the department first.',409);
        run('UPDATE '+table+' SET archived=?,version=version+1 WHERE id=?',Number(action==='archive'),id);
        summary='Status changed';
      }
      logAdmin(db,req,resource,record,action,summary);
      db.exec('COMMIT');
      res.status(id?200:201).json({id:record});
    }catch(error){
      db.exec('ROLLBACK');
      if(error.message.includes('UNIQUE constraint failed'))return res.status(409).json({error:asset?'Code, level, lab room or 3D link already used. Check archived records too.':'This ID, department name or account link already exists.'});
      throw error;
    }
  });
  return router;
}
