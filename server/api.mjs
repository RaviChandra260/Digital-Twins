import {knowledge} from './knowledge/routes.mjs';
import {hasTwin} from './phase6.mjs';
import {twinRouter} from './twin.mjs';
import {advancedRouter} from './advanced.mjs';
import {smartRouter} from './smart.mjs';
import {studentRouter} from './student.mjs';
import {coursework} from './coursework.mjs';
import {complaints} from './complaints.mjs';
import {reserveLibrary,releaseStudentLabs} from './studentRules.mjs';
import {facultyRouter,studentFeed} from './teaching.mjs';
import {operations} from './operations.mjs';
import {scheduledLibrary} from './services.mjs';
import {campusDirectory} from './catalog.mjs';
import express from 'express';
import { adminRouter,recordAccessChange,logAdmin } from './admin.mjs';
import { enabled as hasDirectory } from './phase1a.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const token = () => randomBytes(32).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const derive = (password, salt) => promisify(scrypt)(password, salt, 64, {
  N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024
});
const lifetime = 8 * 3600;
const cookie = 'pbr_campus';
function requireValue(condition, status, message) {
  if (!condition) throw Object.assign(new Error(message), {status});
}
function field(value, max=100) {
  requireValue(typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= max, 400, 'Check the length of the fields.');
  return value.trim();
}

export function createApi(directory) {
  mkdirSync(directory, {recursive:true,mode:0o700});
  const db = new DatabaseSync(join(directory,'campus.sqlite'));
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const one = (sql,...args) => db.prepare(sql).get(...args);
  const run = (sql,...args) => db.prepare(sql).run(...args);
  const all = (sql,...args) => db.prepare(sql).all(...args);
  const needsAdmin = () => !one("SELECT 1 FROM accounts WHERE role='admin'");
  const setupFile = join(directory,'first-admin.txt');
  if (needsAdmin() && !existsSync(setupFile)) writeFileSync(setupFile, token(), {flag:'wx',mode:0o600});
  const api = express.Router();
  api.use((req,res,next) => {
    res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') ||
        (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
        (req.method !== 'GET' && !req.is('application/json'))) {
      return res.status(403).json({error:'Use the local campus site.'});
    }
    const raw = req.headers.cookie?.split('; ').find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
    req.key = hash(raw || '');
    req.account = one(`SELECT a.id,a.name,a.email,a.role FROM logins l JOIN accounts a ON a.id=l.account_id
      WHERE l.token_hash=? AND l.expires>unixepoch() AND a.enabled=1`,req.key);
    next();
  });
  const pdf=express.json({limit:'22mb',inflate:false});
  const normal=express.json({limit:'8kb'}),upload=express.json({limit:'3mb',inflate:false});
  api.use((req,res,next)=>{
    if(req.method==='POST'&&req.path==='/knowledge/upload'&&req.account?.role==='admin')return pdf(req,res,next);
    const submission=req.method==='POST'&&req.account?.role==='student'&&/^\/coursework\/\d+$/.test(req.path);
    return (submission?upload:normal)(req,res,next);
  });
  api.get('/me',(req,res)=>res.json({user:req.account || null, setup:needsAdmin()}));

  let windowStart = Date.now(), count = 0, busy = 0;
  const cookieOptions = {httpOnly:true,sameSite:'strict',path:'/api'};
  async function authenticate(req,res) {
    if (Date.now()-windowStart>60000) { count=0; windowStart=Date.now(); }
    requireValue(++count<=30 && busy<2,429,'Too many attempts. Try again in a minute.');
    const {name,password,code}=req.body;
    const email=field(req.body.email,254).toLowerCase();
    requireValue(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),400,'Enter a valid email address.');
    requireValue(typeof password==='string' && password.length>=12 && password.length<=128,400,'Use 12 to 128 characters for your password.');
    const login=req.path==='/login', setup=req.path==='/setup';
    if (setup) requireValue(needsAdmin() && typeof code==='string' && code.trim()===readFileSync(setupFile,'utf8').trim(),403,'Check the first-admin code.');
    const found=one('SELECT * FROM accounts WHERE email=?',email);
    const salt=login && found ? found.salt : token();
    busy++;
    let digest;
    try { digest=await derive(password,salt); } finally { busy--; }
    let id;
    if (login) {
      requireValue(found && timingSafeEqual(digest,Buffer.from(found.digest,'hex')) &&
        one('SELECT 1 FROM accounts WHERE id=? AND enabled=1',found.id),401,'Email or password incorrect, or account disabled.');
      id=found.id;
    } else {
      requireValue(!setup || needsAdmin(),409,'Administrator already configured.');
      requireValue(!one('SELECT 1 FROM accounts WHERE email=?',email),409,'That email is already registered.');
      id=run('INSERT INTO accounts(name,email,role,salt,digest) VALUES(?,?,?,?,?)',
        field(name,80),email,setup?'admin':'student',salt,digest.toString('hex')).lastInsertRowid;
      if (setup) unlinkSync(setupFile);
    }
    const value=token();
    run('DELETE FROM logins WHERE expires<=unixepoch() OR token_hash=?',req.key);
    run('INSERT INTO logins VALUES(?,?,unixepoch()+?)',hash(value),id,lifetime);
    res.cookie(cookie,value,{...cookieOptions,maxAge:lifetime*1000}).json({ok:true});
  }
  api.post(['/login','/register','/setup'],(req,res,next)=>authenticate(req,res).catch(next));
  api.post('/logout',(req,res)=>{
    run('DELETE FROM logins WHERE token_hash=?',req.key);
    res.clearCookie(cookie,cookieOptions).json({ok:true});
  });
  api.use('/smart',smartRouter(db));
  api.use('/advanced',advancedRouter(db));
  api.use('/twin',twinRouter(db));
  api.use((req,res,next)=>req.account ? next() : res.status(401).json({error:'Sign in to continue.'}));
  const roles=(...list)=>(req,res,next)=>list.includes(req.account.role) ? next() : res.status(403).json({error:'Permission denied.'});
  api.get('/campus',(req,res)=>res.json(campusDirectory(db)));
  const library=hasTwin(db)?knowledge(directory,db):null;
  if(library)api.use('/knowledge',library.router);
  api.use('/student',roles('student'),studentRouter(db));
  api.use('/coursework',coursework(db));
  api.use('/complaints',complaints(db));
  api.use('/faculty',roles('faculty'),facultyRouter(db));
  api.get('/class-updates',roles('student'),(req,res)=>studentFeed(db,req,res));
  api.use('/operations',operations(db));
  api.use('/admin',roles('admin'),adminRouter(db));
  api.get('/accounts',roles('admin'),(req,res)=>{
    res.json(all('SELECT id,name,email,role,enabled FROM accounts ORDER BY name'));
  });
  api.post('/accounts/:id',roles('admin'),(req,res)=>{
    const {role,enabled}=req.body;
    requireValue(['student','faculty'].includes(role) && typeof enabled==='boolean',400,'Invalid account settings.');
    const target=one("SELECT * FROM accounts WHERE id=? AND role!='admin'",req.params.id);
    requireValue(target,404,'Account unavailable.');
    db.exec('BEGIN IMMEDIATE');
    try {
      if(!enabled||role!=='student')releaseStudentLabs(db,target.id);
      recordAccessChange(db,req,target,role,enabled);
      run('UPDATE accounts SET role=?,enabled=? WHERE id=?',role,Number(enabled),target.id);
      run('DELETE FROM logins WHERE account_id=?',target.id);
      if (!enabled || role!=='student') run(`DELETE FROM reservations WHERE student_id=?
        AND session_id IN (SELECT id FROM library_sessions WHERE starts>?)`,target.id,Date.now());
      db.exec('COMMIT');
    } catch(e) { db.exec('ROLLBACK'); throw e; }
    res.json({ok:true});
  });
  api.get('/sessions',(req,res)=>{
    res.json(all(`SELECT s.*,a.name host,count(r.student_id) booked,
      count(CASE WHEN r.student_id=? THEN 1 END) mine
      FROM library_sessions s JOIN accounts a ON a.id=s.owner
      LEFT JOIN reservations r ON r.session_id=s.id GROUP BY s.id ORDER BY s.starts`,req.account.id));
  });
  function scheduleWrite(req,action,mutate){
    db.exec('BEGIN IMMEDIATE');
    try {
      const id=mutate();
      if(hasDirectory(db))logAdmin(db,req,'library_sessions',id,action,'Library schedule');
      db.exec('COMMIT');
    } catch(error) { db.exec('ROLLBACK'); throw error; }
  }
  api.post('/sessions',roles('admin','faculty'),(req,res)=>{
    const {title,location,starts,ends,capacity}=req.body;
    requireValue(Number.isSafeInteger(starts) && Number.isSafeInteger(ends) && starts>Date.now() &&
      ends>starts && ends-starts<=86400000 && ends<8640000000000000,400,'Choose a future session lasting at most 24 hours.');
    requireValue(Number.isInteger(capacity) && capacity>=1 && capacity<=500,400,'Choose 1 to 500 seats.');
    scheduleWrite(req,'create',()=>{
      const place=scheduledLibrary(db,req.body.library_id,starts,ends,capacity);
      const label=place?place.name.slice(0,45)+' · '+place.site+' / '+place.floor+' / '+place.room:field(location);
      const id=run('INSERT INTO library_sessions(title,location,starts,ends,capacity,owner) VALUES(?,?,?,?,?,?)',
        field(title),label.slice(0,100),starts,ends,capacity,req.account.id).lastInsertRowid;
      if(place)run('INSERT INTO session_locations(session_id,library_id) VALUES(?,?)',id,place.id);
      return id;
    });
    res.status(201).json({ok:true});
  });
  api.post('/sessions/:id/cancel',roles('admin','faculty'),(req,res)=>{
    scheduleWrite(req,'cancel',()=>{
      const result=run(`UPDATE library_sessions SET cancelled=1 WHERE id=? AND starts>? AND cancelled=0
      AND (owner=? OR ?='admin')`,req.params.id,Date.now(),req.account.id,req.account.role);
      requireValue(result.changes,403,'Only the organizer or admin can cancel a future session.');
      return Number(req.params.id);
    });
    res.json({ok:true});
  });
  api.post('/sessions/:id/reserve',roles('student'),(req,res)=>{
    try {
      reserveLibrary(db,req.account.id,req.params.id);
    } catch(e) {
      if (['overlap','unavailable','student_required'].includes(e.message))
        requireValue(false,409,e.message==='overlap'?'You already have a reservation at this time.':'Session full or unavailable.');
      throw e;
    }
    res.json({ok:true});
  });
  api.post('/sessions/:id/release',roles('student'),(req,res)=>{
    const result=run(`DELETE FROM reservations WHERE student_id=? AND session_id=?
      AND session_id IN (SELECT id FROM library_sessions WHERE starts>?)`,req.account.id,req.params.id,Date.now());
    requireValue(result.changes,409,'Reservation unavailable.');
    res.json({ok:true});
  });
  api.use((req,res)=>res.status(404).json({error:'Unknown request.'}));
  api.use((err,req,res,next)=>{
    const status=err.status || 500;
    res.status(status).json({error:status===500?'Database request failed. Please retry.':err.type?'Invalid request body.':err.message});
  });
  return {api, close:()=>{library?.close();db.close()}};
}
