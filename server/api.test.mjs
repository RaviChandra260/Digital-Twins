import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import express from 'express';
import {createApi} from './api.mjs';

test('Persistent accounts, role checks and seat allocation',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'pbr-test-'));
  const app=express();
  let db=createApi(dir);
  app.use('/api',(req,res,next)=>db.api(req,res,next));
  const server=await new Promise(resolve=>{
    const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));
  });
  t.after(()=>{server.close();db.close();rmSync(dir,{recursive:true,force:true});});
  const base='http://127.0.0.1:'+server.address().port+'/api';
  const client=()=>{
    let cookie='';
    return async(path,data,status=200)=>{
      const res=await fetch(base+path,{method:data?'POST':'GET',body:JSON.stringify(data),
        headers:{cookie,'Content-Type':'application/json',origin:base.slice(0,-4)}});
      const json=await res.json();
      assert.equal(res.status,status,path+' '+JSON.stringify(json));
      if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
      return json;
    };
  };
  const admin=client(),faculty=client(),student=client(),second=client();
  const profile=name=>({name,email:name+'@example.test',password:'only temporary test data',role:'admin'});
  const code=readFileSync(join(dir,'first-admin.txt'),'utf8');
  await admin('/setup',{...profile('admin'),code:'invalid'},403);
  await admin('/setup',{...profile('admin'),code});
  await second('/setup',{...profile('duplicate'),code},403);
  await student('/sessions',undefined,401);
  await student('/register',profile('student'));
  assert.equal((await student('/me')).user.role,'student');
  await student('/accounts',undefined,403);
  await student('/sessions',{},403);
  await faculty('/register',profile('teacher'));
  const id=(await faculty('/me')).user.id;
  await admin('/accounts/'+id,{role:'faculty',enabled:true});
  await faculty('/sessions',undefined,401);
  await faculty('/login',{...profile('teacher'),password:'wrong password'},401);
  await faculty('/login',profile('teacher'));
  assert.equal((await faculty('/me')).user.role,'faculty');
  await faculty('/accounts',undefined,403);
  const slot={title:'Reading circle',location:'Library',starts:Date.now()+3600000,ends:Date.now()+7200000,capacity:1};
  await faculty('/sessions',slot,201);
  await admin('/sessions',slot,201);
  await student('/sessions/1/reserve',{});
  await student('/sessions/2/reserve',{},409);
  await second('/register',profile('another'));
  await second('/sessions/1/reserve',{},409);
  await second('/sessions/1/release',{},409);
  await faculty('/sessions/2/cancel',{},403);
  db.close();db=createApi(dir);
  assert.equal((await student('/sessions'))[0].mine,1);
  assert.equal((await second('/sessions'))[0].mine,0);
  await student('/sessions/1/release',{});
  await second('/sessions/1/reserve',{});
  await faculty('/sessions/1/cancel',{});
  assert.equal((await second('/sessions'))[0].cancelled,1);
  await admin('/accounts/'+id,{role:'faculty',enabled:false});
  await faculty('/login',profile('teacher'),401);
  await student('/logout',{});
  await student('/sessions',undefined,401);
});
