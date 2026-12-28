import {localModel} from './ollama.mjs';
import {createWriter} from './answers.mjs';
import express from 'express';
import { Worker } from 'node:worker_threads';
import { logAdmin } from '../admin.mjs';
import { openStore,check,metadata,limit } from './storage.mjs';

// Keep vector scoring off the HTTP event loop and cap pending work.
function retrieval(file){
  let worker,seq=0;
  const jobs=new Map();
  function stop(){
    const active=worker;
    worker=null;
    active?.terminate();
    for(const job of jobs.values())job.reject(Error('Search unavailable'));
    jobs.clear();
  }
  function ask(input){
    check(jobs.size<32,'Search is busy. Please retry.',429);
    if(!worker){
      const w=worker=new Worker(new URL('./worker.mjs',import.meta.url),{workerData:file,execArgv:[]});
      w.on('message',({n,result})=>{
        const job=jobs.get(n);
        if(!job)return;
        jobs.delete(n);
        if(result)job.resolve(result);
        else job.reject(Error('Index unavailable'));
      });
      w.on('error',()=>{if(w===worker)stop()});
      w.on('exit',()=>{if(w===worker)stop()});
    }
    return new Promise((resolve,reject)=>{
      const n=++seq;
      jobs.set(n,{resolve,reject});
      worker.postMessage({n,...input});
    });
  }
  return {ask,stop};
}
export function knowledge(directory,campus){
  const store=openStore(directory);
  const {get,all,run,transaction,current,enqueue}=store;
  const writer=createWriter(localModel(directory));
  const search=retrieval(store.file);
  const router=express.Router();
  const admin=req=>req.account.role==='admin';
  const idOf=s=>{
    check(/^\d{1,12}$/.test(s)&&Number(s)>0,'Invalid document number.');
    return Number(s);
  };
  const logged=(req,id,action,summary)=>logAdmin(campus,req,'knowledge',id,action,summary);
  const text=q=>typeof q==='string'&&q.trim().length>=2&&q.length<=360;
  router.post('/ask',async(req,res,next)=>{
    try{
      const {question,history=[]}=req.body;
      check(text(question)&&Array.isArray(history)&&history.length<=4&&history.every(text),'Ask a question of 2–360 characters.');
      const {role,id}=req.account;
      const result=await search.ask({role,question:question.trim(),history});
      const verify=()=>{
        check(campus.prepare('SELECT 1 FROM accounts a JOIN logins l ON a.id=l.account_id WHERE a.id=? AND a.role=? AND a.enabled=1 AND l.token_hash=? AND l.expires>unixepoch()').get(id,role,req.key),'Sign in again.',401);
        check(result.generation===get('SELECT generation FROM settings').generation,'Documents changed during the search. Ask again.',409);
      };
      verify();
      if(res.destroyed)return;
      const cancel=new AbortController();
      const stop=()=>cancel.abort();
      res.once('close',stop);
      const reply=await writer.write({role,question:question.trim(),history,result,signal:cancel.signal});
      res.off('close',stop);
      if(res.destroyed)return;
      verify();
      res.json({...reply,message:reply.mode==='local'&&/\bprincipal\b/i.test(question)?result.message:'',sources:reply.mode==='refused'?[]:result.sources});
    }catch(err){next(err)}
  });
  router.get('/pages/:edition/:page',(req,res)=>{
    const row=get(`SELECT e.name,e.total,p.method,p.content,p.label,p.page,d.authority FROM documents d
      JOIN editions e ON d.active=e.id JOIN pages p ON p.edition=e.id
      WHERE e.id=? AND p.page=? AND (? OR (d.authority!='External' AND (audience='Members' OR lower(audience)=?)))`,
      idOf(req.params.edition),idOf(req.params.page),Number(admin(req)),req.account.role);
    check(row,'This page is unavailable. The source may have changed.',404);
    res.json(row);
  });
  router.use((req,res,next)=>admin(req)?next():res.status(403).json({error:'Administrator access required.'}));
  router.get('/documents',(req,res)=>res.json({documents:all(`
    SELECT d.*,e.name,e.title,e.created,e.status,e.progress,e.total,e.error,e.ocr,e.empty,
           a.name activeName,a.total activeTotal,length(e.pdf) bytes
    FROM documents d JOIN editions e ON e.id=(SELECT max(id) FROM editions WHERE document=d.id)
    LEFT JOIN editions a ON d.active=a.id ORDER BY e.id DESC`)}));
  router.post('/upload',(req,res)=>{
    const {name,data,id,category,authority,audience,version}=req.body;
    check(typeof data==='string'&&data.length<=Math.ceil(limit/3)*4&&data.length%4===0,'Select a PDF up to 16 MB.');
    const bytes=Buffer.from(data,'base64');
    const key=enqueue({id,version,category,audience,authority,name,bytes},req.account.id);
    logged(req,key,id?'replace':'upload','PDF queued for processing');
    res.status(202).json({id:key});
  });
  router.post('/:id/reprocess',(req,res)=>{
    const id=idOf(req.params.id);
    enqueue({id,version:req.body.version},req.account.id);
    logged(req,id,'reprocess','Re-index requested');
    res.status(202).json({id});
  });
  router.post('/:id/settings',(req,res)=>{
    const id=idOf(req.params.id);
    transaction(()=>{
      const old=current(id,req.body.version);
      const [category,audience,authority]=metadata(req.body);
      check(old.active||audience==='Admin','Wait for text extraction before sharing.',409);
      run('UPDATE documents SET category=?,audience=?,authority=?,version=version+1 WHERE id=?',category,audience,authority,id);
      logged(req,id,'edit',old.audience+' → '+audience+' · '+authority+' · '+category);
    });
    res.json({id});
  });
  router.post('/:id/remove',(req,res)=>{
    const id=idOf(req.params.id);
    transaction(()=>{
      current(id,req.body.version);
      run('DELETE FROM documents WHERE id=?',id);
      logged(req,id,'remove','Removed PDF, text and index');
    });
    res.json({id});
  });
  return {router,close:()=>{writer.close();search.stop();store.close()}};
}
