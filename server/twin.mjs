import express from 'express';
import {hasTwin} from './phase6.mjs';
import {ensure,positive} from './services.mjs';
import {input,write} from './studentRules.mjs';
import {logAdmin} from './admin.mjs';
import {campusDirectory} from './catalog.mjs';
import {buildings,spaces} from './model.mjs';

// Only pre-existing public model facts are exposed outside an authenticated session.
const publicRows=buildings.flatMap(b=>Array.from({length:b.levels||1},(_,n)=>{
  const level=b.levels?n:null;
  const rooms=b.id==='wing_se'?spaces.filter(r=>r.level===level):[];
  const floor={model_key:b.id,building:b.name,site:b.code,level,floor:level===null?null:level?'Floor '+level:'Ground floor',
    floor_code:level===null?null:level?'F'+level:'GF'};
  return rooms.length?rooms.map(r=>({...floor,room_key:r.id,room_code:r.code,room:r.name,capacity:r.capacity})):[floor];
}).flat());
export function twinRouter(db){
  const router=express.Router();
  router.use((req,res,next)=>{
    ensure(hasTwin(db),'Digital twin links require the Phase 6 database.',503);
    next();
  });
  router.get('/',(req,res)=>{
    const user=req.account;
    const features=db.prepare('SELECT * FROM twin_features').all();
    const assets=db.prepare("SELECT * FROM twin_assets WHERE access='Public project asset' ORDER BY id").all()
      .map(({file,...r})=>({...r,url:'/assets/aistudio/'+encodeURIComponent(file)}));
    const amenities=user?db.prepare('SELECT * FROM active_amenities ORDER BY name').all():[];
    const rows=user?campusDirectory(db,true):publicRows;
    res.json({member:!!user,admin:user?.role==='admin',rows,features,assets,amenities});
  });
  router.post('/amenities',(req,res)=>{
    ensure(req.account,'Sign in to continue.',401);
    ensure(req.account.role==='admin','Administrator required.',403);
    const body=req.body??{};
    const {action,scope,state}=body;
    ensure(['create','edit','delete'].includes(action),'Unknown action.',400);
    const id=write(db,()=>{
      const previous=action==='create'?null:db.prepare('SELECT * FROM active_amenities WHERE id=?').get(positive(body.id));
      if(action!=='create')ensure(previous&&previous.version===body.version,'Facility changed or unavailable. Refresh and retry.');
      let key=previous?.id;
      if(action==='delete'){
        db.prepare('DELETE FROM amenities WHERE id=?').run(key);
      }else{
        const name=input(body.name,2,90);
        ensure(!/[\r\n\t]/.test(name)&&['Available','Restricted','Out of service','Unknown'].includes(state),'Check name and status.',400);
        try{
          if(previous)db.prepare('UPDATE amenities SET name=?,state=?,version=version+1 WHERE id=?').run(name,state,key);
          else{
            ensure(['building','floor','room'].includes(scope),'Choose a location type.',400);
            const parent=positive(body.parent);
            ensure(db.prepare('SELECT 1 FROM twin_locations WHERE '+scope+'_id=?').get(parent),'Select an active location.');
            key=db.prepare('INSERT INTO amenities('+scope+'_id,name,state) VALUES(?,?,?)').run(parent,name,state).lastInsertRowid;
          }
        }catch(e){
          if(e.message.includes('UNIQUE'))ensure(false,'A facility with this name already exists here.');
          throw e;
        }
      }
      logAdmin(db,req,'amenities',key,action,'Digital twin facility');
      return key;
    });
    res.status(action==='create'?201:200).json({id});
  });
  return router;
}
