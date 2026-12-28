import {stageTwin} from './phase6.mjs';
import {stageAdvanced} from './phase5.mjs';
import {evaluate} from './forecast.mjs';
import {midnight,day,DAY} from './dates.mjs';
import {stageSmart} from './phase4.mjs';
import {stageStudent} from './phase3.mjs';
import {stageTeaching} from './phase2.mjs';
import {stageServices} from './phase1c.mjs';
import {stageCampus} from './phase1b.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import express from 'express';
import {createApi} from './api.mjs';

import {stageMigration} from './phase1a.mjs';
import {DatabaseSync} from 'node:sqlite';

test('Phase 6 all campus links, protected facilities, assets, missing geometry, versioning and audit',async t=>{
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
      const json=res.headers.get('content-type')?.includes('json')?await res.json():await res.text();
      assert.equal(res.status,status,path+' '+JSON.stringify(json));
      if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
      return json;
    };
  };
  const admin=client(),faculty=client(),student=client(),second=client();
  const profile=name=>({name,email:name+'@example.test',password:'only temporary test data',role:'admin'});
  const code=readFileSync(join(dir,'first-admin.txt'),'utf8');
  await admin('/setup',{...profile('admin'),code});
  await admin('/admin/summary',undefined,503);
  await faculty('/register',profile('teacher'));
  const teacher=(await faculty('/me')).user.id;
  await admin('/accounts/'+teacher,{role:'faculty',enabled:true});
  await faculty('/login',profile('teacher'));
  await student('/register',profile('student'));
  const sid=(await student('/me')).user.id;
  const slot={title:'Reading',location:'Library',starts:Date.now()+3600000,ends:Date.now()+7200000,capacity:3};
  await admin('/sessions',slot,201);
  await student('/sessions/1/reserve',{});
  const dest=join(dir,'candidate');
  db.close();
  await stageMigration(dir,dest);
  await assert.rejects(()=>stageMigration(dir,dest),/EEXIST/);
  const live=join(dir,'phase1b');
  await stageCampus(dest,live);
  await assert.rejects(()=>stageCampus(dest,live),/EEXIST/);
  await assert.rejects(()=>stageCampus(live,join(dir,'again')),/Already/);

  const target=join(dir,'services');
  await stageServices(live,target);
  await assert.rejects(()=>stageServices(live,target),/EEXIST/);
  await assert.rejects(()=>stageServices(target,join(dir,'again')),/Already/);

  const data=join(dir,'teaching');
  await stageTeaching(target,data);
  await assert.rejects(()=>stageTeaching(target,data),/EEXIST/);
  await assert.rejects(()=>stageTeaching(data,join(dir,'again')),/Already/);
  const campus=join(dir,'student');
  await stageStudent(data,campus);
  await assert.rejects(()=>stageStudent(data,campus),/EEXIST/);
  await assert.rejects(()=>stageStudent(campus,join(dir,'again')),/Already/);
  const live4=join(dir,'smart');
  await stageSmart(campus,live4);
  await assert.rejects(()=>stageSmart(live4,join(dir,'again')),/Already/);
  const live5=join(dir,'phase5');
  await stageAdvanced(live4,live5);
  await assert.rejects(()=>stageAdvanced(live5,join(dir,'again')),/Already/);
  const live6=join(dir,'phase6');
  await stageTwin(live5,live6);
  await assert.rejects(()=>stageTwin(live6,join(dir,'again')),/Already/);
  db=createApi(live6);
  const guest=client();
  const api='/twin',manage='/twin/amenities';
  const pub=await guest(api),member=await student(api),directory=await admin(api);
  assert.equal(pub.member,false);
  assert.equal(member.admin,false);
  assert.equal(directory.admin,true);
  for(const x of [pub,member,directory]){
    assert.equal(new Set(x.rows.map(r=>r.model_key)).size,11);
    assert.equal(new Set(x.rows.filter(r=>r.level!=null).map(r=>r.model_key+'/'+r.level)).size,21);
    assert.equal(new Set(x.rows.filter(r=>r.room_key).map(r=>r.room_key)).size,9);
    assert.equal(x.features.length,11);
    for(const site of x.features)assert.ok(x.rows.some(r=>r.model_key===site.model_key));
    assert.equal(x.assets.length,2);
    assert.equal(x.assets.filter(a=>a.kind==='Photo').length,1);
    for(const ref of x.assets){
      assert.equal(ref.model_key,'wing_se');assert.equal(ref.level,0);
      assert.ok(readFileSync(new URL('../public'+ref.url,import.meta.url)).length>1000);
      if(ref.room_key)assert.ok(x.rows.some(r=>r.room_key===ref.room_key&&r.level===ref.level));
    }
  }
  assert.ok(pub.rows.every(r=>!r.building_id&&!r.registry&&!r.course));
  const se=directory.rows.find(r=>r.room_key==='computer_b');
  const cmd={action:'create',scope:'room',parent:se.room_id,name:'Test workstation',state:'Available'};
  await guest(manage,cmd,401);
  await faculty(manage,cmd,403);
  await student(manage,cmd,403);
  await admin(manage,{...cmd,scope:'x'},400);
  await admin(manage,{...cmd,state:'Invalid'},400);
  await admin(manage,{...cmd,parent:99999},409);
  const {id}=await admin(manage,cmd,201);
  await admin(manage,cmd,409);
  await admin(manage,{...cmd,scope:'building',parent:se.building_id,name:'Shared facility'},201);
  await admin(manage,{...cmd,scope:'floor',parent:se.floor_id,name:'Floor facility'},201);
  const rows=(await student(api)).amenities;
  assert.equal(rows.length,3);
  assert.equal(rows.find(r=>r.id===id).room_key,'computer_b');
  assert.equal(rows.find(r=>r.id===id).level,1);
  assert.equal((await guest(api)).amenities.length,0);
  await admin(manage,{...cmd,id,action:'edit',version:1,state:'Restricted'});
  assert.equal((await faculty(api)).amenities.find(r=>r.id===id).state,'Restricted');
  await admin(manage,{id,action:'delete',version:1},409);
  await admin(manage,{id,action:'delete',version:2});
  assert.equal((await admin('/admin/audit?resource=amenities')).total,5);
  const node=(resource,data)=>admin('/admin/'+resource,{...data,action:'create'},201);
  const {id:building_id}=await node('buildings',{name:'Separate test building',code:'DEMO'});
  const {id:floor_id}=await node('floors',{building_id,name:'Test floor',code:'ZZ',level:2});
  await node('rooms',{floor_id,name:'Unmapped test classroom',code:'ZZ1',capacity:5});
  assert.ok((await student(api)).rows.find(r=>!r.model_key&&r.room==='Unmapped test classroom'));
  assert.ok(!(await guest(api)).rows.some(r=>r.room==='Unmapped test classroom'));
  assert.ok(!(await student('/campus')).some(r=>!r.model_key));
});