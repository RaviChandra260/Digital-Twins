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

test('Phase 1B migration, CRUD, integrity, access, audit and model projection',async t=>{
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
      const json=res.headers.get('content-type')?.includes('text/csv')?await res.text():await res.json();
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
  db=createApi(live);
  const read=path=>admin('/admin/'+path);

  const post=(path,data,status=200)=>admin('/admin/'+path,data,status);
  const create=(key,values,status=201)=>post(key,{action:'create',...values},status);
  const snap=await read('summary');
  assert.deepEqual([snap.buildings,snap.floors,snap.rooms,snap.laboratories,snap.courses],[11,21,9,3,0]);
  assert.equal((await student('/sessions'))[0].mine,1);
  await second('/campus',undefined,401);
  await student('/admin/picker',undefined,403);
  for(const resource of ['buildings','floors','rooms','laboratories','courses']){
    await second('/admin/'+resource,undefined,401);
    await student('/admin/'+resource+'?export=csv',undefined,403);
    await faculty('/admin/'+resource,{action:'create'},403);
  }
  const rows=await student('/campus');
  assert.equal(new Set(rows.map(i=>i.model_key)).size,11);
  assert.equal(rows.filter(i=>i.room_key).length,9);
  assert.equal(rows.find(i=>i.room_key==='computer_a').stations,16);
  const se=snap.sites.find(b=>b.model_key==='wing_se');
  await post('buildings/'+se.id,{...se,model_key:'',version:1,action:'edit'},409);
  const old=(await read('rooms?q=LAB-A')).rows[0];
  await post('rooms/'+old.id,{...old,capacity:10,action:'edit'},409);
  const dept=await create('departments',{code:'CS',name:'Computing'});
  const values={};
  const ids={};
  async function add(key,fields){
    const data=values[key]={name:'Testing '+key,code:'TEST',...fields};
    const {id}=await create(key,data);
    ids[key]=id;
    await create(key,data,409);
    const edit={...data,name:'Edited '+key,action:'edit',version:1};
    await post(key+'/'+id,edit);
    await post(key+'/'+id,edit,409);
    assert.equal((await read(key+'?q=Edited')).rows[0].id,id);
    assert.match(await read(key+'?q=Edited&export=csv'),/Edited/);
    return id;
  }
  await create('buildings',{name:'Other',code:'XX',model_key:'unknown'},400);
  const site=await add('buildings',{model_key:''});
  const floor=await add('floors',{building_id:site,level:0});
  await create('floors',{...values.floors,code:'G'},409);
  const room=await add('rooms',{floor_id:floor,capacity:23});
  await create('rooms',{...values.rooms,code:'CD',room_key:'computer_b'},409);
  await create('rooms',{...values.rooms,capacity:'2.1'},400);
  await create('laboratories',{room_id:room,stations:24,name:'Too many',code:'TM'},400);
  await add('laboratories',{room_id:room,stations:20});
  await add('courses',{department_id:dept.id,credits:3,room_id:room});
  await post('departments/'+dept.id,{action:'archive',version:1},409);
  await post('rooms/'+room,{action:'archive',version:2},409);
  const raw=new DatabaseSync(join(live,'campus.sqlite'));
  raw.exec("CREATE TRIGGER fail_insert BEFORE INSERT ON campus_events BEGIN SELECT RAISE(ABORT,'test'); END;");
  await post('courses/'+ids.courses,{action:'archive',version:2},500);
  raw.exec("DROP TRIGGER fail_insert");
  assert.throws(()=>raw.exec('UPDATE campus_events SET summary=summary'),/cannot be edited/);
  assert.throws(()=>raw.exec('DELETE FROM campus_events'),/cannot be deleted/);
  raw.close();
  for(const key of Object.keys(ids).reverse()){
    for(const [i,action] of ['archive','restore','archive','delete'].entries())
      await post(key+'/'+ids[key],{action,version:2+i});
    assert.equal((await read('audit?resource='+key)).total,7);
    assert.equal((await read(key+'?q=Edited')).total,0);
  }
  const linked=await create('courses',{...values.courses,room_id:old.id});
  const projection=(await faculty('/campus')).find(r=>r.course_code==='TEST');
  assert.equal(projection.model_key,'wing_se');
  assert.equal(projection.room_key,'computer_a');
  assert.equal(projection.level,1);
  assert.equal(projection.department,'CS');
  assert.ok(!JSON.stringify(projection).includes('account'));
  assert.equal((await read('courses?building='+se.id)).total,1);
  assert.equal((await read('buildings?page=2')).rows.length,1);
  await post('courses/'+linked.id,{action:'archive',version:1});
  assert.equal((await student('/campus')).some(r=>r.course_code==='TEST'),false);
  assert.ok((await read('audit?resource=departments')).total);
  db.close();db=createApi(dest);
  assert.equal((await read('summary')).departments,0);
  assert.deepEqual(await student('/campus'),[]);
});
