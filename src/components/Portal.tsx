import type {Target} from './CatalogFields';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {BookOpen,GraduationCap,LayoutDashboard,MessagesSquare,CalendarDays,BriefcaseBusiness,LogOut,ShieldCheck,Users,X} from 'lucide-react';
import './portal.css';

type Role='admin'|'faculty'|'student';
export type Account={id:number; name:string; email:string; role:Role; enabled?:number};
type Slot={id:number;owner:number;host:string;starts:number;ends:number;title:string;location:string;capacity:number;booked:number;mine:number;cancelled:number};
type Identity={user:Account|null;setup:boolean};
const Directory=React.lazy(()=>import('./AdminDirectory'));
const Services=React.lazy(()=>import('./Operations'));
type Access={tabs:string[];locations:{id:number;name:string;site:string;floor:string;room:string;capacity:number}[];mine:{label:string;info:string;state:string}[]};
const Faculty=React.lazy(()=>import('./Faculty'));
const Updates=React.lazy(()=>import('./Faculty').then(m=>({default:m.Updates})));
const Student=React.lazy(()=>import('./Student'));
const Complaints=React.lazy(()=>import('./Complaints'));
type Page='student'|'complaints'|'classes'|'services'|'directory'|'login'|'register'|'setup'|'sessions'|'accounts';

async function api<T>(path:string,body?:object): Promise<T>{
  const response=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  if(!response.headers.get('content-type')?.includes('application/json')) throw new Error('Campus database unavailable. Start the project with npm start.');
  const result=await response.json();
  if(!response.ok) throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
const date=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
const time=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'});
const label={admin:'Admin',student:'Student',faculty:'Faculty'};

export function Portal({user,setUser,close,open}:{open:(target:Target)=>void;user:Account|null;setUser:(value:Account|null)=>void;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [page,setPage]=useState<Page>(user?.role==='faculty'?'classes':user?.role==='student'?'student':user?'sessions':'login');
  const [access,setAccess]=useState<Access|null>(null);
  const [locationId,setLocationId]=useState('');
  const selected=access?.locations.find(l=>String(l.id)===locationId);
  const [setup,setSetup]=useState(false);
  const [slots,setSlots]=useState<Slot[]>([]);
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [filter,setFilter]=useState('Upcoming');
  const [now,setNow]=useState(Date.now());
  const staff=user?.role==='admin'||user?.role==='faculty';
  const currentPage=useRef(page);
  currentPage.current=page;
  const refresh=useCallback(async()=>{
    const me=await api<Identity>('me');
    setUser(me.user);setSetup(me.setup);
    if(me.user){
      const data=await api<Access>('operations/access');
      setAccess(data);
      if(currentPage.current==='student'&&me.user.role==='student'||currentPage.current==='complaints'&&me.user.role==='admin')return;
      if(currentPage.current==='classes'&&me.user.role!=='admin')return;
      if(me.user.role==='admin'&&currentPage.current==='directory'||currentPage.current==='services'&&data.tabs.length)return;
      setSlots(await api<Slot[]>('sessions'));
      if(me.user.role==='admin')setAccounts(await api<Account[]>('accounts'));
      setPage(current=>me.user?.role==='student'&&['login','register','student'].includes(current)?'student':me.user?.role==='faculty'&&['login','classes'].includes(current)?'classes':(current==='accounts'||current==='directory')&&me.user?.role==='admin'?current:'sessions');
    }else{
      setAccess(null);setAccounts([]);setSlots([]);
      setPage(current=>current==='accounts'||current==='sessions'||current==='directory'||current==='services'||current==='classes'||current==='student'||current==='complaints'?'login':current);
    }
    setNow(Date.now());
  },[setUser]);
  useEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    refresh().catch(e=>setError(e.message));
    const timer=setInterval(()=>{if(!document.hidden)refresh().catch(e=>setError(e.message));},30000);
    return ()=>{clearInterval(timer);panel.close();};
  },[refresh]);
  function navigate(next:Page){
    const reload=page==='directory'||page==='services'||page==='classes'||page==='student'||page==='complaints';
    currentPage.current=next;
    setPage(next);setError('');setNotice('');
    if(reload)refresh().catch(e=>setError(e.message));
  }
  async function submit(path:string,body:object,message:string,form?:HTMLFormElement){
    if(busy)return;
    setBusy(true);setError('');setNotice('');
    try{
      await api(path,body);
      form?.reset();
      if(path==='logout'){setUser(null);setPage('login');setFilter('Upcoming');}
      await refresh();
      setNotice(message);
    }catch(e:any){
      setError(e.message);
      if([401,403,409].includes(e.status))await refresh().catch(()=>{});
    }finally{setBusy(false);}
  }
  const visible=slots.filter(s=>filter==='My reservations'?!!s.mine:filter==='Past'?s.ends<=now:s.ends>now&&(!s.cancelled||s.mine||staff));
  return <dialog className={page==='directory'||page==='services'||page==='classes'||page==='student'||page==='complaints'?'portal directory-portal':'portal'} ref={dialog} aria-labelledby="portal-title" onCancel={close}>
    <header><div><small>PBR VITS · {user?label[user.role]+' portal':'Campus account'}</small>
      <h2 id="portal-title">{user?user.name:'Welcome to campus'}</h2></div>
      <button aria-label="Close portal" onClick={close}><X size={20}/></button></header>
    <div className="portal-content">
      <nav>{user?<>
        {user.role==='student'&&<button aria-pressed={page==='student'} onClick={()=>navigate('student')}><LayoutDashboard/> Student dashboard</button>}
        <button aria-pressed={page==='sessions'} onClick={()=>navigate('sessions')}><BookOpen/> Library sessions</button>
        {user.role!=='admin'&&<button aria-pressed={page==='classes'} onClick={()=>navigate('classes')}><GraduationCap/>{user.role==='faculty'?'My classes':'Class updates'}</button>}
        {user.role==='admin'&&<button aria-pressed={page==='directory'} onClick={()=>navigate('directory')}><ShieldCheck/> Administration</button>}
        {!!access?.tabs.length&&<button aria-pressed={page==='services'} onClick={()=>navigate('services')}><BriefcaseBusiness/> Operations</button>}
        {user.role==='admin'&&<button aria-pressed={page==='complaints'} onClick={()=>navigate('complaints')}><MessagesSquare/> Complaints</button>}
        {user.role==='admin'&&<button aria-pressed={page==='accounts'} onClick={()=>navigate('accounts')}><Users/> Accounts</button>}
        <button disabled={busy} onClick={()=>submit('logout',{},'Signed out.')}><LogOut/> Sign out</button></>:
        <>{(['login','register',...(setup?['setup']:[])] as Page[]).map((p,i)=><button key={p} aria-pressed={page===p} onClick={()=>navigate(p)}>{['Sign in','Join as student','First admin'][i]}</button>)}</>}</nav>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      {!user?<form key={page} onSubmit={e=>{
        e.preventDefault();const form=e.currentTarget;
        submit(page,Object.fromEntries(new FormData(form)),page==='login'?'Signed in.':'Account created.',form);
      }}>
        <p>{page==='setup'?'Enter the one-time code from .campus-private/first-admin.txt on the server.':page==='register'?'Create a local student account. Faculty access requires administrator approval.':'Students, faculty and admins sign in here. Your account determines your access.'}</p>
        {page==='setup'&&<label>Setup code<input name="code" autoComplete="off" required/></label>}
        {page!=='login'&&<label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={80} required/></label>}
        <label>Email address<input name="email" type="email" autoComplete="username" required/></label>
        <label>Password<input name="password" type="password" autoComplete={page==='login'?'current-password':'new-password'} required minLength={12} maxLength={128} placeholder="At least 12 characters"/></label>
        <button className="solid" disabled={busy}><ShieldCheck/>{busy?'Please wait…':page==='login'?'Sign in':page==='setup'?'Create administrator':'Create student account'}</button>
      </form>:page==='student'&&user.role==='student'?<React.Suspense fallback={<p role="status">Opening student dashboard…</p>}>
        <Student key={user.id} open={open}/>
      </React.Suspense>:page==='complaints'&&user.role==='admin'?<React.Suspense fallback={<p role="status">Opening complaint inbox…</p>}>
        <Complaints key={user.id} admin/>
      </React.Suspense>:page==='classes'&&user.role!=='admin'?<React.Suspense fallback={<p role="status">Loading classes…</p>}>
        {user.role==='faculty'?<Faculty key={user.id} open={open}/>:<Updates key={user.id} open={open}/>}
      </React.Suspense>:page==='services'&&access?<React.Suspense fallback={<p role="status">Opening campus operations…</p>}>
        <Services tabs={access.tabs} admin={user.role==='admin'} open={open}/>
      </React.Suspense>:page==='directory'&&user.role==='admin'?<React.Suspense fallback={<p role="status">Opening administration…</p>}>
        <Directory open={open}/>
      </React.Suspense>:page==='accounts'&&user.role==='admin'?<>
        <h3>Campus accounts · {accounts.length}</h3>
        <p>Verify identity before assigning faculty access. Changing access signs the user out. A role change removes any verified profile link. Disabling or promoting a student releases future seats.</p>
        {accounts.map(a=><article key={a.id}><b>{a.name} · {label[a.role]}</b><p>{a.email} · {a.enabled?'Active':'Disabled'}</p>
          {a.role!=='admin'&&<div><button disabled={busy} onClick={()=>submit('accounts/'+a.id,{role:a.role==='student'?'faculty':'student',enabled:!!a.enabled},'Role updated.')}>Make {a.role==='student'?'faculty':'student'}</button>
          <button disabled={busy} onClick={()=>submit('accounts/'+a.id,{role:a.role,enabled:!a.enabled},'Account updated.')}>{a.enabled?'Disable':'Enable'}</button></div>}
        </article>)}</>:<>
        {user.role==='student'&&!!access?.mine.length&&<section><h3>My borrowed books</h3>
          {access.mine.map(l=><article key={l.label}><b>{l.label}</b><p>{l.state} · Due {l.info} (IST)</p></article>)}
        </section>}
        <h3>Library sessions</h3><p>All times are in Kavali, India (IST).</p>
        {staff&&<details><summary>+ Schedule a library session</summary>
          <form onSubmit={e=>{
            e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));
            const starts=Date.parse(data.starts+':00+05:30');
            submit('sessions',{...data,starts,ends:starts+Number(data.duration)*60000,capacity:Number(data.capacity)},'Session published.',form);
          }}>
            <label>Session title<input required name="title" minLength={2} maxLength={100}/></label>
            {!!access?.locations.length&&<label>Library room<select className="schedule-location" name="library_id" value={selected?locationId:''} onChange={e=>setLocationId(e.target.value)}>
              <option value="">Enter location manually</option>
              {access.locations.map(l=><option key={l.id} value={l.id}>{l.name} · {l.site} / {l.floor} / {l.room} · {l.capacity} seats</option>)}
            </select></label>}
            {!selected&&<label>Location<input required name="location" defaultValue="Digital library · North-West wing" minLength={2} maxLength={100}/></label>}
            <label>Start time (IST)<input required name="starts" type="datetime-local"/></label>
            <div><label>Minutes<input type="number" required min={1} max={1440} name="duration" defaultValue="60"/></label>
              <label>Seats<input required type="number" min={1} max={Math.min(selected?.capacity??500,500)} key={locationId} name="capacity" defaultValue={Math.min(selected?.capacity??20,20)}/></label></div>
            <button className="solid" disabled={busy}><CalendarDays/> Publish session</button>
          </form></details>}
        <nav>{['Upcoming',...(staff?[]:['My reservations']),'Past'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</nav>
        {visible.length===0&&<p className="empty">{filter==='Upcoming'?'No library sessions scheduled yet.':filter==='Past'?'No past sessions.':'You have no reservations yet.'}</p>}
        {visible.map(s=><article key={s.id}><small>{date.format(s.starts)} · {time.format(s.starts)} – {time.format(s.ends)}</small>
          <h3>{s.title}</h3><p>{s.location} · {s.host}</p>
          <p>{s.cancelled?'Cancelled':s.ends<=now?'Finished':s.starts<=now?'In progress':(s.capacity-s.booked)+' of '+s.capacity+' seats available'}{s.mine&&!s.cancelled?' · Reserved':''}</p>
          {!s.cancelled&&s.starts>now&&(staff?(s.owner===user.id||user.role==='admin')&&
            <button disabled={busy} onClick={()=>submit('sessions/'+s.id+'/cancel',{},'Session cancelled.')}>Cancel session</button>:
            <button className={s.mine?'':'solid'} disabled={busy||(!s.mine&&s.booked>=s.capacity)}
              onClick={()=>submit('sessions/'+s.id+(s.mine?'/release':'/reserve'),{},s.mine?'Seat released.':'Your seat is reserved.')}>
              {s.mine?'Release seat':s.booked>=s.capacity?'Full':'Reserve a seat'}</button>)}
        </article>)}
      </>}
    </div>
  </dialog>;
}

export async function currentUser(){return (await api<Identity>('me')).user;}
