import {ensure} from './services.mjs';
import {write} from './studentRules.mjs';
import {logAdmin} from './admin.mjs';

export function inbox(db,account){
  const {id,role}=account;
  const prefs=db.prepare('SELECT academic,services FROM inbox_preferences WHERE account_id=?').get(id)??{academic:1,services:1};
  const notices=new Map();
  const add=(group,key,title,detail,time,link='portal')=>{
    const item=role+'/'+key;
    notices.set(item,{group,item,title,detail,time,link});
  };
  const all=(sql,...p)=>db.prepare(sql).all(...p);
  const since=Date.now()-30*86400000;
  for(const e of all(`SELECT e.*,b.name FROM site_events e JOIN buildings b ON b.id=e.building_id
    WHERE e.closed IS NULL OR e.closed>? ORDER BY e.id DESC`,since)){
    if(e.kind==='Maintenance'&&!prefs.services)continue;
    add(e.kind==='Maintenance'?'Services':'Safety','site/'+e.id+'/'+(e.closed?'closed':'open'),
      (e.closed?'Resolved · ':'')+e.kind+' · '+e.name,e.message,e.closed||e.opened,'operations');
  }
  if(prefs.services){
    if(role==='student'){
      for(const s of all(`SELECT l.*,r.booked_at FROM reservations r JOIN library_sessions l ON l.id=r.session_id
        WHERE student_id=? AND l.ends>? ORDER BY l.starts LIMIT 60`,id,since)){
        add('Services','library/'+s.id+'/'+s.cancelled+'/'+s.booked_at,s.cancelled?'Library session cancelled':'Library seat reserved',
          s.title+' · '+s.location,s.booked_at*1000);
      }
    }
    if(role!=='faculty'){
      for(const c of all(`SELECT c.id,c.subject,e.id revision,e.status,e.changed FROM complaints c JOIN complaint_events e ON e.ticket=c.id
        WHERE (?='admin' OR c.owner=?) AND e.changed>=? AND e.id=(SELECT max(id) FROM complaint_events WHERE ticket=c.id)
        ORDER BY e.id DESC LIMIT 100`,role,id,Math.floor(since/1000)))
        add('Services','ticket/'+c.id+'/'+c.revision,'Complaint #'+c.id+' · '+c.status,c.subject,c.changed*1000);
    }
  }
  if(prefs.academic&&role==='student'){
    for(const t of all(`SELECT i.*,v.id revision,coalesce(v.recorded,(SELECT max(occurred_at) FROM service_events
      WHERE resource='teaching' AND record_id=i.id AND action='publish')) stamp
      FROM student_items i LEFT JOIN current_entries v ON v.item_id=i.id AND v.enrollment_id=i.enrollment_id
      WHERE i.account_id=? AND (stamp>=? OR i.starts>?) ORDER BY stamp DESC,i.id DESC LIMIT 100`,id,Math.floor(since/1000),Date.now())){
      add('Academic','class/'+t.enrollment_id+'/'+t.id+'/'+t.version+'/'+(t.revision??0),t.course+' · '+t.kind,t.title,t.stamp*1000||null);
    }
    for(const f of all(`SELECT f.*,i.title FROM submissions s JOIN submission_feedback f ON f.submission_id=s.id
      JOIN student_items i ON i.id=s.item_id AND s.enrollment_id=i.enrollment_id AND s.account_id=i.account_id
      WHERE s.account_id=? AND f.reviewed>=? ORDER BY f.reviewed DESC LIMIT 60`,id,Math.floor(since/1000)))
      add('Academic','feedback/'+f.submission_id+'/'+f.version,'Feedback available',f.title,f.reviewed*1000);
  }
  if(prefs.academic&&role==='faculty'){
    for(const s of all(`SELECT x.id,x.submitted,i.title,i.course FROM submissions x JOIN student_items i
      ON i.id=x.item_id AND i.account_id=x.account_id AND i.enrollment_id=x.enrollment_id
      JOIN sections s ON s.id=i.section_id JOIN profiles p ON p.id=s.faculty_id
      WHERE p.account_id=? AND p.kind='faculty' AND p.archived=0 AND x.submitted>=?
      ORDER BY x.id DESC LIMIT 100`,id,Math.floor(since/1000)))
      add('Academic','submission/'+s.id,s.course+' · New submission',s.title,s.submitted*1000);
  }
  const seen=new Set(all('SELECT item FROM inbox_reads WHERE account_id=?',id).map(r=>r.item));
  const rows=Array.from(notices.values()).map(n=>({...n,read:seen.has(n.item)})).sort((a,b)=>Number(a.read)-Number(b.read)||b.time-a.time);
  return {prefs,rows,unread:rows.filter(n=>!n.read).length};
}

export function updateInbox(db,req){
  return write(db,()=>{
    const {academic,services,items}=req.body??{};
    const uid=req.account.id;
    if(items!==undefined){
      ensure(Array.isArray(items)&&items.length>0&&items.length<=100,'Choose 1–100 notifications.',400);
      const allowed=new Set(inbox(db,req.account).rows.map(n=>n.item));
      const mark=db.prepare('INSERT OR IGNORE INTO inbox_reads(account_id,item,seen) VALUES(?,?,?)');
      for(const item of items){
        ensure(allowed.has(item),'Notification no longer available.',404);
        mark.run(uid,item,Date.now());
      }
    }else{
      ensure(typeof academic==='boolean'&&typeof services==='boolean','Invalid preferences.',400);
      db.prepare(`INSERT INTO inbox_preferences VALUES(?,?,?) ON CONFLICT(account_id)
        DO UPDATE SET academic=excluded.academic,services=excluded.services`).run(uid,+academic,+services);
      logAdmin(db,req,'inbox_preferences',uid,'edit','In-app notification settings');
    }
    return {ok:true};
  });
}
