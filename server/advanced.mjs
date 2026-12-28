import express from 'express';
import {hasAdvanced} from './phase5.mjs';
import {ensure} from './services.mjs';
import {answer} from './assistant.mjs';
import {inbox,updateInbox} from './inbox.mjs';
import {reportRoutes} from './history.mjs';
import {forecasts,review} from './forecast.mjs';

export function advancedRouter(db){
  const router=express.Router();
  router.use((req,res,next)=>{
    ensure(hasAdvanced(db),'Phase 5 requires the upgraded database.',503);
    next();
  });
  router.post('/ask',(req,res)=>res.json(answer(db,req.account,req.body?.question)));
  router.use((req,res,next)=>{
    ensure(req.account,'Sign in to continue.',401);
    next();
  });
  router.get('/inbox',(req,res)=>{
    const data=inbox(db,req.account);
    res.json(req.query.count==='1'?{unread:data.unread}:data);
  });
  router.post('/inbox',(req,res)=>res.json(updateInbox(db,req)));
  reportRoutes(router,db);
  router.use((req,res,next)=>{
    ensure(req.account.role==='admin','Admin access required.',403);
    next();
  });
  router.get('/maintenance',(req,res)=>{
    const history=db.prepare(`SELECT id,decision,event_id,reviewed,evidence FROM inspection_reviews ORDER BY id DESC LIMIT 30`).all()
      .map(row=>({...row,evidence:JSON.parse(row.evidence)}));
    res.json({items:forecasts(db),history});
  });
  router.post('/maintenance',(req,res)=>res.json(review(db,req)));
  return router;
}
