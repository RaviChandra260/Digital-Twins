import express from 'express';
import {positive} from './services.mjs';
import {requireRule as check} from './teachingRules.mjs';
import {input,write,list} from './studentRules.mjs';
import {logAdmin} from './admin.mjs';
import {hasStudent} from './phase3.mjs';

export function complaints(db){
  const router=express.Router();
  router.use((req,res,next)=>{
    check(hasStudent(db),'Student services unavailable.',503);
    check(['admin','student'].includes(req.account.role),'Access denied.',403);
    const admin=req.account.role==='admin';
    req.tickets={admin,params:admin?[]:[req.account.id],source:`SELECT c.id,c.subject,c.category,c.created,
      v.id version,v.status,v.changed ${admin?',a.name,a.email':''}
      FROM complaints c JOIN accounts a ON a.id=c.owner JOIN complaint_events v
      ON v.id=(SELECT max(id) FROM complaint_events WHERE ticket=c.id) WHERE ${admin?'1':'c.owner=?'}`};
    next();
  });
  function ticket(req){
    const {source,params}=req.tickets;
    const t=db.prepare(source+' AND c.id=?').get(...params,positive(req.params.id));
    check(t,'Complaint unavailable.',404);
    return t;
  }
  router.get('/',(req,res)=>{
    const {source,params,admin}=req.tickets;
    const status=req.query.status;
    if(status)check(['Open','In progress','Resolved','Withdrawn'].includes(status),'Unknown status.',400);
    res.json(list(db,req,source+(status?' AND v.status=?':''),status?[...params,status]:params,
      "subject||' '||category||' '||id"+(admin?"||' '||name":''),'version DESC'));
  });
  router.get('/:id',(req,res)=>{
    const current=ticket(req);
    const history=db.prepare(`SELECT v.id,v.changed,v.message,v.status,CASE WHEN v.actor=c.owner THEN 'Student' ELSE 'Administration' END sender
      FROM complaint_events v JOIN complaints c ON c.id=v.ticket WHERE v.ticket=? ORDER BY v.id`).all(current.id);
    res.json({...current,history});
  });
  router.post('/:id?',(req,res)=>{
    const admin=req.tickets.admin,body=req.body??{};
    const id=write(db,()=>{
      let id,status;
      if(!req.params.id){
        check(!admin,'Students file complaints.',403);
        check(['Academics','Library','Laboratories','Facilities','Other'].includes(body.category),'Select a category.',400);
        id=db.prepare('INSERT INTO complaints(owner,category,subject) VALUES(?,?,?)')
          .run(req.account.id,body.category,input(body.subject,3,120)).lastInsertRowid;
        status='Open';
      }else{
        const current=ticket(req);
        id=current.id;
        check(current.version===body.version,'The conversation changed. Refresh before replying.');
        const closed=['Resolved','Withdrawn'].includes(current.status);
        const allowed=admin?(closed?[]:['In progress','Resolved']):closed?['Open']:[current.status,'Withdrawn'];
        check(allowed.includes(body.status),'Choose a valid status for this conversation.',400);
        status=body.status;
      }
      db.prepare('INSERT INTO complaint_events(ticket,actor,status,message) VALUES(?,?,?,?)')
        .run(id,req.account.id,status,input(body.message,2,2000));
      logAdmin(db,req,'complaints',id,req.params.id?'update':'create',status);
      return id;
    });
    res.status(req.params.id?200:201).json({id});
  });
  return router;
}
