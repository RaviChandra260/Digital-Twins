import { DatabaseSync } from 'node:sqlite';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runtime=join(homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','python','python.exe');
export const python=process.env.CAMPUS_PYTHON || (existsSync(runtime)?runtime:'python');
export const limit=16*1024*1024;
export function check(condition,message='Check document details.',status=400){
  if(!condition)throw Object.assign(new Error(message),{status});
}
export function metadata({category,audience,authority}){
  check(typeof category==='string' && /^[\p{L}\p{N} &/.,()_-]{2,64}$/u.test(category.trim()),'Enter a category of 2–64 characters.');
  check(['Members','Student','Faculty','Admin'].includes(audience));
  check(['Primary','External','Summary'].includes(authority));
  check(authority!=='External'||audience==='Admin','Outside references require admin access.');
  return [category.trim(),audience,authority];
}
export function openStore(directory){
  const file=join(directory,'knowledge.sqlite');
  const db=new DatabaseSync(file);
  db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'));
  const get=(q,...p)=>db.prepare(q).get(...p);
  const all=(q,...p)=>db.prepare(q).all(...p);
  const run=(q,...p)=>db.prepare(q).run(...p);
  // A single server owns the queue. An interrupted extraction restarts on launch.
  run("UPDATE editions SET status='Queued',progress=0 WHERE status='Processing'");
  let child,closed=false;
  function pump(){
    if(child||closed)return;
    const job=get("SELECT id FROM editions WHERE status='Queued' ORDER BY id LIMIT 1");
    if(!job)return;
    run("UPDATE editions SET status='Processing' WHERE id=?",job.id);
    child=spawn(python,['-I','-B','-X','utf8',fileURLToPath(new URL('./extract.py',import.meta.url)),file,String(job.id)],
      {windowsHide:true,stdio:'ignore',timeout:15*60*1000});
    let reason='Extraction interrupted. Check Python, NumPy, Pillow and pypdfium2, then retry.';
    child.once('error',()=>{reason='Cannot start Python. Check CAMPUS_PYTHON.'});
    child.once('close',()=>{
      child=null;
      if(closed)return;
      run("UPDATE editions SET status='Error',error=? WHERE id=? AND status='Processing'",reason,job.id);
      pump();
    });
  }
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE');
    try{
      const result=fn();
      run('UPDATE settings SET generation=generation+1');
      db.exec('COMMIT');
      pump();
      return result;
    }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
  }
  function current(id,version){
    const item=get('SELECT * FROM documents WHERE id=?',id);
    check(item,'Document no longer available.',404);
    check(version===item.version,'Document changed. Refresh and try again.',409);
    return item;
  }
  function enqueue({id,version,name,bytes,...options},actor=null){
    return transaction(()=>{
      check(get("SELECT count(*) n FROM editions WHERE status IN ('Queued','Processing')").n<30,'Processing queue full. Retry later.',429);
      let doc;
      if(id!=null){
        check(Number.isSafeInteger(id));
        doc=current(id,version);
        const previous=get('SELECT id,name,status FROM editions WHERE document=? ORDER BY id DESC LIMIT 1',id);
        check(!['Processing','Queued'].includes(previous.status),'Wait for processing to finish.',409);
        if(bytes&&!doc.active)run("UPDATE documents SET audience='Admin' WHERE id=?",id);
        if(!bytes){
          name=previous.name;
          bytes=Buffer.from(get('SELECT pdf FROM editions WHERE id=?',previous.id).pdf);
        }
      }
      check(typeof name==='string'&&name.length<=200&&/^[^/\\:\x00-\x1f]+\.pdf$/i.test(name),'Choose a PDF file with a valid name.');
      check(Buffer.isBuffer(bytes)&&bytes.length<=limit&&bytes.subarray(0,5).toString()==='%PDF-','Choose a valid PDF up to 16 MB.');
      const digest=createHash('sha256').update(bytes).digest('hex');
      check(!get('SELECT 1 FROM editions WHERE digest=? AND document<>?',digest,id||0),'This PDF is already in the library.',409);
      if(!doc){
        id=run('INSERT INTO documents(category,audience,authority) VALUES(?,?,?)',...metadata(options)).lastInsertRowid;
      }else{
        run("DELETE FROM editions WHERE document=? AND status='Error'",id);
        run('UPDATE documents SET version=version+1 WHERE id=?',id);
      }
      run("INSERT INTO editions(document,name,digest,pdf,actor,created,status) VALUES(?,?,?,?,?,?,'Queued')",id,name,digest,bytes,actor,Date.now());
      return id;
    });
  }
  pump();
  return {file,get,all,run,enqueue,current,transaction,close(){closed=true;child?.kill();db.close()}};
}
