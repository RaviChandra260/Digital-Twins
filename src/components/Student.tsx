import {useState} from 'react';
import {BookOpen,Box,CalendarDays,ChartColumn,ChevronRight,ClipboardList,GraduationCap,House,MessagesSquare,UserRound} from 'lucide-react';
import {request,displayTime,useData} from './TeachingTools';
import {useList,useWrite} from './StudentTools';
import {Assignments} from './Submissions';
import Complaints from './Complaints';
import type {Target} from './CatalogFields';

type Props={open:(target:Target)=>void};
type Personal={preferred_name:string;phone:string;contact_email:string;bio:string;version:number};
type Scores={classes:number|null;present:number|null;earned:number|null;possible:number|null};
type Course=Scores&{course:string;course_name:string;term:string;section:string};
type Booking=Target&{id:number;kind:'Library'|'Lab';title:string;location:string;course?:string;capacity:number;booked:number;starts:number;ends:number;mine:number;cancelled:number;version:number};
type Home={personal:Personal;profile:null|{name:string;code:string;detail:string;department:string};login:string;
  courses:Course[];stats:Scores;plans:Booking[];pendingCount:number;bookingCount:number;pending:{id:number;title:string;course:string;starts:number}[];news:{id:number;title:string;course:string;details:string}[]};
type Result={id:number;kind:'marks'|'attendance';course:string;course_name:string;title:string;term:string;section:string;maximum:number;starts:number;value:string};
const tabs={home:'Overview',results:'Results',assignments:'Assignments',bookings:'Bookings',complaints:'Complaints',profile:'Profile'};
type Tab=keyof typeof tabs;
const icons={home:House,results:ChartColumn,assignments:ClipboardList,bookings:CalendarDays,complaints:MessagesSquare,profile:UserRound};
const percent=(n:number|null,d:number|null)=>d?Math.round(100*(n??0)/d)+'%':'—';
const time=(v:number)=>new Date(v).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});

function HomePanel({home,visit}:{home:Home;visit:(tab:Tab,id?:number)=>void}){
  const {personal,profile,stats,plans,pending,news}=home;
  return <>
    <div className="student-banner">
      <div><small><GraduationCap size={18}/> PBR VITS · STUDENT</small>
        <h3>{personal.preferred_name}</h3>
        <span>{profile?[profile.code,profile.department,profile.detail].join(' · '):'Academic profile awaiting verification'}</span>
      </div>
      <button onClick={()=>visit('profile')}><UserRound/>My profile</button>
    </div>
    <div className="student-stats">
      <button onClick={()=>visit('results')}><span>Attendance</span><strong>{percent(stats.present,stats.classes)}</strong><small>{stats.classes?stats.present+' of '+stats.classes+(stats.classes===1?' class':' classes'):'No published classes'}</small></button>
      <button onClick={()=>visit('results')}><span>Marks</span><strong>{percent(stats.earned,stats.possible)}</strong><small>{stats.possible?stats.earned+' of '+stats.possible+' points':'No published marks'}</small></button>
      <button onClick={()=>visit('assignments')}><span>Pending work</span><strong>{home.pendingCount}</strong><small>{home.pendingCount===1?'Assignment due':'Assignments due'}</small></button>
      <button onClick={()=>visit('bookings')}><span>Reservations</span><strong>{home.bookingCount}</strong><small>Library and labs</small></button>
    </div>
    {!profile&&<p className="student-note">An administrator needs to link your verified student record to this login for class results, assignments and labs. You can already reserve library seats and contact administration.</p>}
    <div className="student-grid">
      <section>
        <div className="student-bar"><h4><CalendarDays size={17}/> My schedule</h4><button onClick={()=>visit('bookings')}>Book a seat</button></div>
        {plans.map(p=><button className="student-line" key={p.kind+p.id} onClick={()=>visit('bookings')}>
          <span>{p.title}<small>{p.kind} · {displayTime(p.starts)} IST</small></span><ChevronRight/></button>)}
        {!plans.length&&<p>No upcoming reservations.</p>}
      </section>
      <section>
        <div className="student-bar"><h4><BookOpen size={17}/> Due next</h4><button onClick={()=>visit('assignments')}>View work</button></div>
        {pending.map(p=><button key={p.id} className="student-line" onClick={()=>visit('assignments',p.id)}>
          <span>{p.title}<small>{p.course} · {displayTime(p.starts)} IST</small></span><ChevronRight/></button>)}
        {!pending.length&&<p>No pending assignments.</p>}
      </section>
    </div>
    <section className="student-news"><h4>Latest announcements</h4>
      {news.length?news.map(n=><article key={n.id} className="student-record"><b>{n.course} · {n.title}</b><p className="student-copy">{n.details}</p></article>):<p>No class announcements yet.</p>}
    </section>
  </>
}
function Profile({home,reload}:{home:Home;reload:()=>void}){
  const {personal:p,profile}=home;
  const {busy,send,status}=useWrite();
  return <>
    <h3>Personal profile</h3>
    <p>Sign-in email · {home.login}</p>
    <p className="student-note">{profile?[profile.name,profile.code,profile.department,profile.detail].join(' · '):'Student profile not linked.'} Academic records are managed by administration.</p>
    <form key={p.version} className="student-form" onSubmit={e=>{
      e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
      send(async()=>{await request('student/profile',{...body,version:p.version});reload()},'Profile saved.');
    }}>
      <label>Preferred name<input name="preferred_name" required defaultValue={p.preferred_name} maxLength={80}/></label>
      <div><label>Contact email<input type="email" name="contact_email" defaultValue={p.contact_email} maxLength={254}/></label>
        <label>Phone<input type="tel" name="phone" defaultValue={p.phone} maxLength={20}/></label></div>
      <label>About me<textarea name="bio" rows={3} maxLength={400} defaultValue={p.bio}/></label>
      <p>These details are personal to your dashboard. Your login and official name stay unchanged.</p>
      {status}<button className="solid" disabled={busy}>{busy?'Saving…':'Save profile'}</button>
    </form>
  </>
}
function Results({courses}:{courses:Course[]}){
  const [kind,setKind]=useState('');
  const list=useList<Result>('student/results',{kind},'Find a course or assessment',true);
  return <>
    <h3>Attendance and marks</h3>
    <p>Published entries only. Excused classes are excluded. Marks use total points earned out of total points available.</p>
    {!!courses.length&&<div className="student-courses">
      {courses.map(c=><section key={c.term+'/'+c.course+'/'+c.section}>
        <small>{c.term} · {c.course} / {c.section}</small><h4>{c.course_name}</h4>
        <span>Attendance <b>{percent(c.present,c.classes)}</b></span><span>Marks <b>{percent(c.earned,c.possible)}</b></span>
      </section>)}
    </div>}
    <div className="admin-tools">
      <select aria-label="Result type" value={kind} onChange={e=>{setKind(e.target.value);list.reset()}}>
        <option value="">All results</option><option value="attendance">Attendance</option><option value="marks">Marks</option>
      </select>{list.tools}
    </div>{list.feedback}
    {list.data?.rows.map(r=><article key={r.id} className="student-record">
      <small>{r.term} · {r.course} / {r.section} · {r.kind==='marks'?'Marks':displayTime(r.starts)+' IST'}</small>
      <div className="student-bar"><h4>{r.title}</h4><b>{r.value}{r.maximum?' / '+r.maximum:''}</b></div>
    </article>)}{list.pages}
  </>
}
function Bookings({open,refresh}:{refresh:()=>void}&Props){
  const [state,filter]=useState('upcoming');
  const [kind,select]=useState('');
  const list=useList<Booking>('student/bookings',{kind,state},'Search session or location');
  const {send,status,busy}=useWrite();
  function book(b:Booking){
    const path=(b.kind==='Lab'?'student/labs/':'sessions/')+b.id+'/'+(b.mine?'release':'reserve');
    send(async()=>{await request(path,{version:b.version});list.retry();refresh()},b.mine?'Seat released.':'Seat reserved.');
  }
  return <>
    <h3>Library and lab bookings</h3><p>Available labs are published by your instructor. Reserve or release seats before the session starts. All times are IST.</p>
    <div className="student-switch">{[['upcoming','Upcoming'],['mine','My reservations'],['past','Past bookings']].map(([key,title])=>
      <button key={key} aria-pressed={state===key} onClick={()=>{filter(key);list.reset()}}>{title}</button>)}</div>
    <div className="admin-tools">
      <select value={kind} aria-label="Session type" onChange={e=>{select(e.target.value);list.reset()}}>
        <option value="">Library and labs</option><option>Library</option><option>Lab</option>
      </select>{list.tools}
    </div>{status}{list.feedback}
    {list.data?.rows.map(b=><article className="student-record" key={b.kind+b.id}>
      <small>{b.kind} · {displayTime(b.starts)} – {time(b.ends)} IST</small>
      <h4>{b.title}</h4>
      <p>{b.location}{b.model_key==='wing_se'&&b.level===1?' · Proposed interior':''}</p>
      <div className="student-bar"><b>{b.cancelled?'Cancelled':b.ends<=Date.now()?'Finished':b.starts<=Date.now()?'In progress':b.mine?'Reserved':(b.capacity-b.booked)+' of '+b.capacity+' seats available'}</b>
        <div>{b.model_key&&<button onClick={()=>open(b)}><Box/>3D</button>}
        {!b.cancelled&&b.starts>Date.now()&&<button className={b.mine?'':'solid'} disabled={busy||(!b.mine&&b.booked>=b.capacity)}
          onClick={()=>book(b)}>{b.mine?'Release seat':b.booked>=b.capacity?'Full':'Reserve a seat'}</button>}</div>
      </div>
    </article>)}{list.pages}
  </>
}
export default function Student({open}:Props){
  const [tab,setTab]=useState<Tab>('home');
  const [taskId,pick]=useState<number>();
  function visit(next:Tab,id?:number){pick(id);setTab(next)}
  const {data:home,loading,retry}=useData<Home>('student/home');
  const [saved,setSaved]=useState(false);
  return <section className="admin-board student-area">
    <div className="student-tabs">{(Object.keys(tabs) as Tab[]).map(t=>{
      const Icon=icons[t];return <button key={t} aria-pressed={t===tab} onClick={()=>{visit(t);setSaved(false);if(t==='home'||t==='results')retry()}}><Icon/>{tabs[t]}</button>
    })}</div>
    {tab==='bookings'?<Bookings open={open} refresh={retry}/>:tab==='complaints'?<Complaints/>:tab==='assignments'?<Assignments initialId={taskId}/>:home?
      tab==='results'?<Results courses={home.courses}/>:tab==='profile'?<>
        {saved&&<p role="status">Profile saved.</p>}<Profile home={home} reload={()=>{setSaved(true);retry()}}/></>:
        <HomePanel home={home} visit={visit}/>:loading}
  </section>
}
