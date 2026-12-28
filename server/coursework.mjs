import express from 'express';
import {positive} from './services.mjs';
import {requireRule as check} from './teachingRules.mjs';
import {input,write,list} from './studentRules.mjs';
import {logAdmin} from './admin.mjs';
import {hasStudent} from './phase3.mjs';

const maxBytes=2*1024*1024;
function attachment(file){
  if(file==null)return [null,null,null];
  const name=input(file.name,5,120);
  check(/^[\p{L}\p{N}_ -][\p{L}\p{N}_. ()-]*\.(pdf|txt|png|jpe?g)$/iu.test(name),'Use a PDF, TXT, PNG or JPEG filename.',400);
  check(typeof file.data==='string'&&file.data.length<=4*Math.ceil(maxBytes/3),'File exceeds 2 MiB.',413);
  const bytes=Buffer.from(file.data,'base64');
  check(bytes.length<=maxBytes,'File exceeds 2 MiB.',413);
  check(bytes.length&&bytes.toString('base64')===file.data,'Invalid attachment.',400);
  const ext=name.split('.').pop().toLowerCase();
  const valid=ext==='pdf'?bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-1024).toString().trimEnd().endsWith('%%EOF'):
    ext==='png'?bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&bytes.subarray(-8,-4).toString()==='IEND':
    ext==='txt'?!bytes.includes(0)&&Buffer.from(bytes.toString('utf8')).equals(bytes):
    bytes.subarray(0,3).toString('hex')==='ffd8ff'&&bytes.subarray(-2).toString('hex')==='ffd9';
  check(valid,'File contents do not match the selected format.',400);
  return [name,bytes.length,bytes];
}
const permitted=` FROM submissions x JOIN student_items i ON i.id=x.item_id AND i.kind='assignments'
  AND i.enrollment_id=x.enrollment_id AND i.account_id=x.account_id
  JOIN sections s ON s.id=i.section_id JOIN profiles f ON f.id=s.faculty_id
  JOIN enrollments e ON e.id=x.enrollment_id JOIN profiles p ON p.id=e.student_id
  LEFT JOIN submission_feedback g ON g.submission_id=x.id `;
const columns=`x.id,x.revision,x.submitted,x.answer,x.filename,x.bytes,g.message feedback,
  coalesce(g.version,0) feedbackVersion,g.reviewed`;
const instructor="f.account_id=? AND f.kind='faculty' AND f.archived=0";
const assignment=(db,req)=>{
  const task=db.prepare("SELECT * FROM student_items WHERE account_id=? AND id=? AND kind='assignments'").get(req.account.id,positive(req.params.id));
  check(task,'Assignment unavailable.',404);
  return task;
};
export function coursework(db){
  const router=express.Router();
  router.use((req,res,next)=>{
    check(hasStudent(db),'Student services unavailable.',503);
    check(['student','faculty'].includes(req.account.role),'Access denied.',403);
    next();
  });
  router.get('/files/:id',(req,res)=>{
    const owner=req.account.role==='student'?'x.account_id=?':instructor;
    const file=db.prepare('SELECT x.filename,x.attachment'+permitted+' WHERE x.id=? AND '+owner).get(positive(req.params.id),req.account.id);
    check(file?.attachment,'Attachment unavailable.',404);
    res.set({'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'});
    res.attachment(file.filename).type('application/octet-stream').send(Buffer.from(file.attachment));
  });
  router.get('/:id',(req,res)=>{
    const id=positive(req.params.id),uid=req.account.id;
    if(req.account.role==='faculty'){
      check(db.prepare(`SELECT 1 FROM teaching t JOIN sections s ON s.id=t.section_id JOIN profiles f ON f.id=s.faculty_id
        WHERE t.id=? AND t.kind='assignments' AND t.published=1 AND t.archived=0 AND s.archived=0 AND ${instructor}`).get(id,uid),
        'Assignment unavailable.',404);
      return res.json(list(db,req,'SELECT '+columns+',p.code,p.name'+permitted+' WHERE x.item_id=? AND '+instructor,
        [id,uid],"code||' '||name",'submitted DESC,id DESC'));
    }
    const task=assignment(db,req);
    const history=list(db,req,'SELECT '+columns+permitted+' WHERE x.item_id=? AND x.account_id=?',[id,uid],"coalesce(filename,'')",'revision DESC');
    res.json({...history,version:task.version,deadline:task.starts});
  });
  router.post('/:id',(req,res)=>{
    check(req.account.role==='student','Students only.',403);
    const body=req.body??{},uid=req.account.id;
    const result=write(db,()=>{
      const task=assignment(db,req);
      check(task.starts>Date.now(),'The submission deadline has passed.');
      check(task.version===body.version,'The task changed. Reopen the assignment.');
      const previous=db.prepare('SELECT max(revision) n FROM submissions WHERE item_id=? AND enrollment_id=? AND account_id=?')
        .get(task.id,task.enrollment_id,uid).n??0;
      check(previous===body.previous,'A newer revision exists. Refresh before submitting.');
      const answer=input(body.answer??'',0,6000),file=attachment(body.file);
      check(answer||file[0],'Include a written answer or a file.',400);
      const id=db.prepare(`INSERT INTO submissions(item_id,enrollment_id,account_id,revision,answer,filename,bytes,attachment)
        VALUES(?,?,?,?,?,?,?,?)`).run(task.id,task.enrollment_id,uid,previous+1,answer,...file).lastInsertRowid;
      logAdmin(db,req,'submissions',id,'submit','Assignment #'+task.id+' · revision '+(previous+1));
      return {id,revision:previous+1};
    });
    res.status(201).json(result);
  });
  router.post('/:id/feedback',(req,res)=>{
    check(req.account.role==='faculty','Faculty only.',403);
    const id=positive(req.params.id);
    write(db,()=>{
      const row=db.prepare('SELECT coalesce(g.version,0) version'+permitted+' WHERE x.id=? AND '+instructor).get(id,req.account.id);
      check(row,'Submission unavailable.',404);
      check(req.body?.version===row.version,'Feedback changed. Refresh and try again.');
      db.prepare(`INSERT INTO submission_feedback(submission_id,actor,message) VALUES(?,?,?)
        ON CONFLICT(submission_id) DO UPDATE SET actor=excluded.actor,message=excluded.message,reviewed=unixepoch(),version=version+1`)
        .run(id,req.account.id,input(req.body.message,2,1600));
      logAdmin(db,req,'submissions',id,'review','Feedback updated');
    });
    res.json({ok:true});
  });
  return router;
}
