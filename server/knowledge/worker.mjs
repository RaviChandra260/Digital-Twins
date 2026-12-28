import {parentPort,workerData} from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
import {createSearch} from './search.mjs';

const db=new DatabaseSync(workerData,{readOnly:true});
db.exec('PRAGMA busy_timeout=5000');
const search=createSearch(db);
parentPort.on('message',({n,role,question,history})=>{
  db.exec('BEGIN');
  try{
    const result=search(role,question,history);
    db.exec('COMMIT');
    parentPort.postMessage({n,result});
  }catch{
    if(db.isTransaction)db.exec('ROLLBACK');
    parentPort.postMessage({n});
  }
});
