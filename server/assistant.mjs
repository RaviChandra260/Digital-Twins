import {CAMPUS_BUILDINGS} from '../src/data/campusData.ts';
import {input} from './studentRules.mjs';
import {snapshot} from './smart.mjs';
import {forecasts} from './forecast.mjs';

const when=n=>new Date(n).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+' IST';
const skip=new Set('how would could should who what which when was were is are it the this that and please show for in on where can i we my me our your you about find tell with there to do have of a an pbr vits campus'.split(' '));
const tokens=s=>[...new Set(s.toLowerCase().replace(/south[ -]?east/g,'southeast').replace(/north[ -]?west/g,'northwest')
  .replace(/north[ -]?east/g,'northeast').replace(/south[ -]?west/g,'southwest').replace(/(cr)[ -](\d)/g,'$1$2')
  .split(/[^a-z0-9]+/).filter(w=>w&&!skip.has(w)).map(w=>w.length>3?w.replace(/s$/,''):w))];

// A local TF-IDF nearest-neighbour classifier. Only the winning read function is executed.
// No SQL, instructions or external links are constructed from the user's question.
function match(question,docs){
  const query=tokens(question),terms=docs.map(d=>tokens(d.keywords)),weights=new Map();
  for(const words of terms)for(const w of words)weights.set(w,(weights.get(w)??0)+1);
  const weight=w=>1+Math.log((1+docs.length)/(1+(weights.get(w)??0)));
  const norm=words=>Math.sqrt(words.reduce((sum,w)=>sum+weight(w)**2,0));
  let winner,high=.105;
  for(const [i,words] of terms.entries()){
    const common=query.filter(w=>words.includes(w));
    if(!common.length)continue;
    const score=norm(common)**2/(norm(query)*norm(words));
    if(score>high){high=score;winner=docs[i]}
  }
  return winner;
}

export function answer(db,user,question){
  const q=input(question,2,240);
  const fallback={text:'I could not verify that from the available campus records. Try a building name, a booking, attendance, maintenance or an alert.',source:'Local campus search'};
  if(/\b(delete|modify|remove|publish|insert|password|token|secret|credentials|email|phone)\b/i.test(q))
    return {...fallback,text:'I can only look up permitted information. Account changes and private contact details are outside this assistant.'};
  const docs=[];
  const add=(keywords,source,link,read,target)=>docs.push({keywords,source,link,read,target});
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const official='PBR VITS · Published institute profile';
  add('sanctioned seats intake btech mba mtech admissions undergraduate capacity',official,'institute',()=> 'The institute lists 1,710 sanctioned seats across 1,560 undergraduate, 120 MBA and 30 M.Tech places. These figures describe intake capacity.');
  add('faculty teachers teaching staff professors strength',official,'institute',()=> 'The institute lists 326 teaching staff, including 34 professors, 22 associate professors and 270 assistant professors.');
  add('established founded address location college kavali history university',official,'institute',()=> 'PBR Visvodaya Institute of Technology & Science was established in 1998 on Udayagiri Road in Kavali, Andhra Pradesh.');
  add('library books volumes collection',official,'institute',()=> 'The college lists access to over 140,000 digital and print volumes. The portal tracks locally registered books and sessions separately.');
  add('computer labs first floor 1st proposed computer lab a b','Campus model · Proposed first floor','map',
    ()=> 'The proposed first floor of the South-East wing has Computer Labs A and B, each with 16 modelled workstations. Confirm physical availability with the college.',{model_key:'wing_se',level:1});
  add('library location digital library directions','Campus model · North-West wing','map',()=> 'The campus model places the digital library in the North-West wing.',{model_key:'wing_nw'});
  add('energy power solar battery temperature occupancy humidity aqi co2 environment demand simulation','Overview · Simulation','insights',
    ()=> 'Open Analytics to inspect the simulated occupancy, demand, solar and climate readings. Change the scenario or compare individual sites. Manual measurements are kept in Operations.');
  add('emergency alerts closures safety closed outages warning','Campus operations · Active public notices','operations',()=>{
    const events=all("SELECT e.kind,e.message,b.name FROM site_events e JOIN buildings b ON b.id=e.building_id WHERE e.closed IS NULL AND e.kind!='Maintenance' ORDER BY e.kind='Emergency' DESC,e.id DESC LIMIT 5");
    return events.map(e=>e.kind+' · '+e.name+' — '+e.message).join('\n')||'There are no active emergency or closure notices on this dashboard.';
  });
  for(const b of CAMPUS_BUILDINGS)add(b.name+' '+b.code+' '+b.orientation,'Campus model · '+b.code,'map',
    ()=>b.name+' · '+b.orientation+'. '+b.description,{model_key:b.id});
  if(user){
    const {id,role}=user;
    const data=snapshot(db,user);
    for(const r of data.rooms){
      const proposed=r.model_key==='wing_se'&&r.level===1;
      add([r.name,r.code,r.library,r.laboratory].join(' '),'Room directory · '+r.code,r.model_key?'map':'operations',
        ()=>[r.name,r.building,'Floor '+r.level,r.capacity+' places',proposed?'Proposed space':null,r.status,r.starts&&r.status!=='Closed'?'Session '+when(r.starts):null].filter(Boolean).join(' · '),
        {model_key:r.model_key,room_key:r.room_key,roomCode:r.code,level:r.level});
    }
    add('available rooms facilities free laboratories lab availability open spaces','Room directory · Linked schedules','operations',()=>{
      const rows=data.rooms.filter(r=>r.status==='Unscheduled'&&!(r.model_key==='wing_se'&&r.level===1)&&
        (!/lab/i.test(q)||r.laboratory));
      return rows.length?rows.length+' spaces have no current linked session. Confirm access locally.\n'+rows.slice(0,4).map(r=>r.code+' · '+r.name).join('\n'):'No matching unscheduled rooms are registered.';
    });
    add('library sessions booking reserve book seat upcoming reading schedule','Library · Upcoming sessions','portal',()=>{
      const slots=all(`SELECT s.*,(SELECT count(*) FROM reservations r WHERE r.session_id=s.id) booked FROM library_sessions s
        WHERE s.starts>? AND s.cancelled=0 ORDER BY s.starts LIMIT 4`,Date.now());
      return slots.map(s=>s.title+' · '+when(s.starts)+' · '+s.location+' · '+(s.capacity-s.booked)+' seats left').join('\n')||'No upcoming library sessions are scheduled.';
    });
    add('maintenance work orders repairs tickets','Operations · Maintenance','operations',()=>
      data.events.filter(e=>e.kind==='Maintenance').slice(0,5).map(e=>e.building+' · '+e.message).join('\n')||'No open maintenance orders.');
    add('historical reports analytics comparison export csv trends','Historical reports · '+role,'reports',()=> 'Choose a date range of up to 90 days. The report compares daily counts against the preceding period and supports CSV export.');
    if(role==='admin'){
      add('predictive maintenance predictions inspections forecast sensors device risk','Verified manual readings · Daily trend v1','maintenance',()=>{
        const rows=forecasts(db);
        return rows.length?rows.filter(r=>r.eligible&&!r.decision).length+' pending recommendations across '+rows.length+' registered environmental devices. Open the evidence for coverage and baseline error.':'No eligible environmental devices are registered. A forecast requires 14 consecutive completed days of verified readings.';
      });
      add('audit logs activity trace changes','Administration · Audit log','audit',()=> 'Use the audit log to find changes by resource, actor, action or request ID and filter by day.');
      add('registered students departments courses count enrolment local profiles','Administration · Active directory','operations',()=>data.counts.students+' student profiles, '+data.counts.faculty+' faculty profiles, '+data.counts.departments+' departments and '+data.counts.courses+' courses are active in this installation.');
    }
    if(role==='student'){
      add('homework assignment due deadlines pending coursework submit','My published assignments','portal',()=>{
        const work=all(`SELECT i.title,i.course,i.starts FROM student_items i WHERE i.account_id=? AND i.kind='assignments' AND i.starts>?
          AND NOT EXISTS(SELECT 1 FROM submissions x WHERE x.item_id=i.id AND x.account_id=i.account_id AND x.enrollment_id=i.enrollment_id)
          ORDER BY i.starts LIMIT 5`,id,Date.now());
        return work.map(w=>w.course+' · '+w.title+' · '+when(w.starts)).join('\n')||'No upcoming unsubmitted assignments in your active courses.';
      });
      add('marks grade scores results percentage attendance classes present absent','My results · Published class records','portal',()=>{
        const s=db.prepare(`SELECT sum(v.value='Present') p,sum(v.value IN ('Present','Absent')) n,
          sum(CASE WHEN i.kind='marks' THEN CAST(v.value AS INTEGER) END) score,sum(i.maximum) possible
          FROM student_items i JOIN current_entries v ON v.item_id=i.id AND v.enrollment_id=i.enrollment_id WHERE i.account_id=?`).get(id);
        return (s.n?'Attendance '+s.p+'/'+s.n+' ('+Math.round(100*s.p/s.n)+'%).':'No counted attendance records.')+' '+(s.possible?'Marks '+s.score+'/'+s.possible+'.':'No published marks.');
      });
    }
    if(role==='faculty')add('my classes sections students assigned teaching courses','Faculty · Assigned sections','portal',()=>{
      const rows=all(`SELECT s.code,c.name FROM sections s JOIN profiles p ON s.faculty_id=p.id JOIN courses c ON s.course_id=c.id JOIN terms m ON m.id=s.term_id
        WHERE p.account_id=? AND p.kind='faculty' AND p.archived=0 AND s.archived=0 AND c.archived=0 AND m.archived=0 ORDER BY c.name LIMIT 10`,id);
      return rows.map(s=>s.name+' · '+s.code).join('\n')||'No active assigned sections.';
    });
  }else add('my attendance classes grades marks assignments coursework lab availability booking sessions book reserve reports maintenance sign login','Campus portal','portal',()=> 'Sign in to access your permitted campus and academic records.');
  const terms=q.replace(/where (?:is|are)/i,'location');
  const best=match(terms,docs);
  if(!best)return fallback;
  return {text:best.read(),link:best.link,source:best.source,target:best.target};
}
