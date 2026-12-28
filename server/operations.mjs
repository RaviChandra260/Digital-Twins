import {protectTeaching} from './teachingRules.mjs';
import express from 'express';
import {ensure,positive,permissionList,serviceValues,guardLinks,libraryOptions,metrics,sources,scopes} from './services.mjs';
import {hasServices} from './phase1c.mjs';
import {csv,logAdmin} from './admin.mjs';

const reports=[
  ['Academics','Departments','departments'],['Academics','Students','profiles',"kind='student'"],
  ['Academics','Faculty','profiles',"kind='faculty'"],['Academics','Courses','courses'],
  ['Academics','Terms','terms'],['Academics','Sections','sections'],['Academics','Enrollments','enrollments'],
  ['Facilities','Buildings and sites','buildings'],['Facilities','Floors','floors'],
  ['Facilities','Rooms','rooms'],['Facilities','Laboratories','laboratories'],
  ['Library','Libraries','libraries'],['Library','Titles','books'],['Library','Copies','copies'],
  ['Library','Copies on loan','loans','returned IS NULL',true],
  ['Library','Overdue copies','loans',"returned IS NULL AND due<date('now','+330 minutes')",true],
  ['Library','Upcoming sessions','library_sessions','cancelled=0 AND starts>unixepoch()*1000',true],
  ['Sensors','Simulation','sensors',"source='Simulation'"],
  ['Sensors','Unconnected devices','sensors',"source='Unconnected device'"],
  ['Access','Faculty grants','permissions','1',true]
];
const totals=reports.map(([area,name,table,where='1',all],i)=>
  `SELECT ${i+1} id,'${area}' category,'${name}' label,count(*) total,'Current' state FROM ${table} WHERE ${all?'':'archived=0 AND '}${where}`).join(' UNION ALL ');
const location=' JOIN floors f ON f.id=r.floor_id JOIN buildings b ON b.id=f.building_id';
const listings={
  libraries:`SELECT t.*,t.name label,t.code detail,b.code||' / '||f.code||' / '||r.code info,b.model_key,f.level,r.room_key,r.code roomCode
    FROM libraries t JOIN rooms r ON r.id=t.room_id`+location,
  books:`SELECT t.*,t.name label,t.author detail,t.code info FROM books t`,
  copies:`SELECT t.*,t.barcode label,b.name detail,l.name info,
    CASE WHEN EXISTS(SELECT 1 FROM loans WHERE copy_id=t.id AND returned IS NULL) THEN 'On loan' ELSE 'Available' END availability
    FROM copies t JOIN books b ON b.id=t.book_id JOIN libraries l ON l.id=t.library_id`,
  sensors:`SELECT t.*,t.code||' · '||t.name label,t.metric detail,b.code info,b.model_key FROM sensors t JOIN buildings b ON b.id=t.building_id`,
  permissions:`SELECT t.*,a.name label,a.email detail,t.scope info,'Granted' state FROM permissions t JOIN accounts a ON a.id=t.account_id`,
  loans:`SELECT t.*,c.barcode||' · '||b.name label,a.name||' (#'||a.id||')' detail,t.due info,
    CASE WHEN t.returned IS NOT NULL THEN 'Returned' WHEN t.due<date('now','+330 minutes') THEN 'Overdue' ELSE 'On loan' END state
    FROM loans t JOIN copies c ON c.id=t.copy_id JOIN books b ON b.id=c.book_id JOIN accounts a ON a.id=t.borrower_id`,
  terms:`SELECT t.*,t.code||' · '||t.name label,t.starts detail,t.ends info FROM terms t`,
  sections:`SELECT t.*,t.code||' · '||c.name label,m.code detail,p.code||' · '||p.name info FROM sections t JOIN courses c ON c.id=t.course_id
    JOIN terms m ON m.id=t.term_id JOIN profiles p ON p.id=t.faculty_id`,
  enrollments:`SELECT t.*,p.code||' · '||p.name label,m.code||' / '||s.code detail,c.code info FROM enrollments t
    JOIN profiles p ON p.id=t.student_id JOIN sections s ON s.id=t.section_id JOIN terms m ON m.id=s.term_id JOIN courses c ON c.id=s.course_id`,
  reports:`SELECT id,label,category detail,total info,state FROM (${totals})`
};
const permanent=['permissions','loans','reports'];
const selectors={
  libraries:{room_id:`SELECT r.id,b.code||' / '||f.code||' / '||r.code||' · '||r.name label FROM rooms r`+location+' WHERE r.archived=0'},
  copies:{book_id:"SELECT id,code||' · '||name label FROM books WHERE archived=0",
    library_id:"SELECT id,code||' · '||name label FROM libraries WHERE archived=0"},
  loans:{copy_id:`SELECT c.id,c.barcode||' · '||b.name||' / '||l.name label FROM copies c JOIN books b ON b.id=c.book_id
    JOIN libraries l ON l.id=c.library_id WHERE c.archived=0 AND NOT EXISTS(SELECT 1 FROM loans WHERE copy_id=c.id AND returned IS NULL)`,
    borrower_id:`SELECT a.id,a.name||' (#'||a.id||')'||coalesce(' · '||p.code,'') label FROM accounts a
      LEFT JOIN profiles p ON p.account_id=a.id AND p.archived=0 WHERE a.enabled=1 AND a.role='student'`},
  sensors:{building_id:"SELECT id,code||' · '||name label FROM buildings WHERE archived=0",metric:metrics,source:sources},
  permissions:{account_id:"SELECT id,name||' · '||email label FROM accounts WHERE enabled=1 AND role='faculty'",scope:scopes},
  sections:{course_id:"SELECT id,code||' · '||name label FROM courses WHERE archived=0",term_id:"SELECT id,code||' · '||name label FROM terms WHERE archived=0",
    faculty_id:"SELECT id,code||' · '||name label FROM profiles WHERE kind='faculty' AND archived=0"},
  enrollments:{student_id:"SELECT id,code||' · '||name label FROM profiles WHERE kind='student' AND archived=0",
    section_id:"SELECT s.id,m.code||' / '||c.code||' / '||s.code label FROM sections s JOIN terms m ON m.id=s.term_id JOIN courses c ON c.id=s.course_id WHERE s.archived=0"}
};
export function operations(db){
  const router=express.Router();
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  router.get('/access',(req,res)=>{
    const ready=hasServices(db);
    const student=req.account.role==='student';
    const mine=ready&&student?all('SELECT label,info,state FROM ('+listings.loans+') WHERE borrower_id=? AND returned IS NULL ORDER BY due',req.account.id):[];
    res.json({tabs:permissionList(db,req.account),locations:ready&&!student?libraryOptions(db):[],mine});
  });
  router.use('/:resource',(req,res,next)=>{
    ensure(permissionList(db,req.account).includes(req.params.resource),'Permission denied.',403);
    next();
  });
  router.get('/:resource/options',(req,res)=>{
    const fields=selectors[req.params.resource]??{};
    res.json(Object.fromEntries(Object.entries(fields).map(([key,query])=>[key,
      Array.isArray(query)?query.map(label=>({id:label,label})):all(query+' ORDER BY label')])));
  });
  router.get('/:resource',(req,res)=>{
    const k=req.params.resource;
    const page=positive(req.query.page??1),q=req.query.q??'',filter=req.query.state??'';
    ensure(page<=1000000&&typeof q==='string'&&q.length<=100&&typeof filter==='string'&&filter.length<=30,'Invalid filters.',400);
    const active=k==='copies'?'availability':k==='sensors'?'source':"'Active'";
    const base=permanent.includes(k)?listings[k]:`SELECT *,CASE WHEN archived THEN 'Archived' ELSE ${active} END state FROM (${listings[k]})`;
    const parts=[],args=[];
    if(q){parts.push("instr(lower(label||' '||detail||' '||info||' '||state),lower(?))>0");args.push(q.trim())}
    if(filter==='active'&&!permanent.includes(k))parts.push('archived=0');
    else if(filter){parts.push('state=?');args.push(filter)}
    const from=' FROM ('+base+')'+(parts.length?' WHERE '+parts.join(' AND '):'');
    const total=one('SELECT count(*) n'+from,...args).n;
    const sql='SELECT *'+from+' ORDER BY '+(k==='reports'?'id':k==='loans'?'id DESC':'label COLLATE NOCASE,id');
    if(req.query.export==='csv'){
      ensure(req.account.role==='admin','Only administrators can export.',403);
      ensure(total>0&&total<=5000,'Filter the results to 1–5,000 rows.',422);
      const data=all(sql,...args);
      if(k==='loans')for(const x of data)for(const col of ['issued','returned'])if(x[col])x[col]=new Date(x[col]*1000).toISOString();
      logAdmin(db,req,k,null,'export',total+' rows');
      return res.attachment(k+'.csv').type('text/csv').send(csv(data));
    }
    res.json({total,rows:all(sql+' LIMIT 10 OFFSET ?',...args,10*(page-1))});
  });
  router.post('/:resource/:id?',(req,res)=>{
    const key=req.params.resource,body=req.body??{},action=body.action;
    const id=req.params.id?positive(req.params.id):null;
    const actions=key==='permissions'?['revoke']:key==='loans'?['return']:['edit','archive','restore','delete'];
    ensure(key!=='reports'&&(id?actions.includes(action):action==='create'),'Invalid action.',400);
    ensure(action!=='delete'||req.account.role==='admin','Admin required.',403);
    db.exec('BEGIN IMMEDIATE');
    try{
      const row=id?one('SELECT * FROM '+key+' WHERE id=?',id):null;
      if(id){
        ensure(row,'Record unavailable.',404);
        ensure(body.version===row.version,'Record changed. Refresh the list.');
        if(!permanent.includes(key))ensure(!!row.archived===['restore','delete'].includes(action),'Status changed.');
      }
      if(id&&!['edit','return','revoke'].includes(action))protectTeaching(db,key,row,action);
      let record=id,summary=action;
      if(action==='return'){
        ensure(row.returned===null,'Already returned.');
        run('UPDATE loans SET returned=unixepoch(),version=version+1 WHERE id=?',id);
      }else if(action==='delete'||action==='revoke'){
        guardLinks(db,key,id,action);
        run('DELETE FROM '+key+' WHERE id=?',id);
      }else if(action==='archive'||action==='restore'){
        if(action==='archive')guardLinks(db,key,id,action);
        else serviceValues(db,key,row,row);
        run('UPDATE '+key+' SET archived=?,version=version+1 WHERE id=?',Number(action==='archive'),id);
      }else{
        const values=serviceValues(db,key,body,row);
        protectTeaching(db,key,row,action,values);
        const keys=Object.keys(values),args=Object.values(values);
        if(id){
          const changed=keys.filter(k=>values[k]!==row[k]);
          ensure(changed.length,'No changes to save.',400);
          run('UPDATE '+key+' SET '+keys.map(k=>k+'=?').join(',')+',version=version+1 WHERE id=?',...args,id);
          summary=changed.join(', ');
        }else{
          record=run('INSERT INTO '+key+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')',...args).lastInsertRowid;
        }
      }
      if(key==='permissions')summary=(row?.scope??body.scope)+' · account #'+(row?.account_id??body.account_id);
      logAdmin(db,req,key,record,action,summary);
      db.exec('COMMIT');
      res.status(id?200:201).json({id:record});
    }catch(err){
      db.exec('ROLLBACK');
      if(err.message.includes('UNIQUE constraint failed'))return res.status(409).json({error:'Duplicate entry or link. Check archived records too.'});
      if(err.message.includes('FOREIGN KEY constraint failed'))return res.status(409).json({error:'This record is still referenced.'});
      throw err;
    }
  });
  return router;
}
