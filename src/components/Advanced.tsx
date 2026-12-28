import React,{useState,useRef,useEffect} from 'react';
import {Documents,Knowledge} from './Knowledge';
import {Library,Bell,ChartColumn,ClipboardList,Sparkles,Send,Wrench,X,ArrowUpRight} from 'lucide-react';
import {jump,localTime,useCampus} from './SmartCampus';
import type {Account} from './Portal';
import type {Target} from './CatalogFields';
import Reports from './HistoryReports';
import './advanced.css';

export type Page='documents'|'assistant'|'inbox'|'reports'|'maintenance'|'audit';
export type Follow=(link:string,target?:Target)=>void;
type Props={user:Account|null;page:Page;close:()=>void;portal:()=>void;locate:(t:Target)=>void;monitor:()=>void};
const tabs=[['assistant','AI assistant',Sparkles],['documents','Documents',Library],['inbox','Notifications',Bell],['reports','Reports',ChartColumn],['maintenance','Maintenance',Wrench],['audit','Audit log',ClipboardList]] as const;

export async function api<T>(path:string,body?:object,signal?:AbortSignal):Promise<T>{
  const res=await fetch('/api/'+path,{signal,cache:'no-store',...body&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Request failed.');
  return data;
}
export function useData<T>(url:string){
  const [revision,tick]=useState(0),[data,set]=useState<{url:string;value:T}>(),[error,fail]=useState(''),[busy,pending]=useState(false);
  const refresh=()=>tick(v=>v+1);
  useEffect(()=>{
    if(!url)return;
    const c=new AbortController();
    fail('');
    api<T>(url,undefined,c.signal).then(value=>{if(!c.signal.aborted)set({url,value})})
      .catch(e=>{if(!c.signal.aborted){set(undefined);fail(e.message)}});
    return ()=>c.abort();
  },[url,revision]);
  async function post(path:string,body:object,done?:(v:any)=>void){
    pending(true);fail('');
    try{const result=await api(path,body);done?.(result);refresh()}
    catch(e){fail((e as Error).message)}
    finally{pending(false)}
  }
  const value=data?.url===url?data.value:undefined;
  const status=error?<div role="alert">{error} <button onClick={refresh}>Retry</button></div>:!value&&url?<p role="status">Loading records…</p>:null;
  return {value,status,refresh,busy,post};
}

function CampusLookup({user,follow}:{user:Account|null;follow:Follow}){
  type Answer={text:string;source:string;link?:string;target?:Target;question:string};
  const [history,set]=useState<Answer[]>([]),[busy,wait]=useState(false),[error,fail]=useState('');
  const [q,change]=useState('');
  const suggestions=['Where are the computer labs?','Where is the library?','Any closures?',...(user?.role==='student'?['My attendance','Assignments due']:user?.role==='admin'?['Predictive maintenance','Registered students']:user?['My assigned classes']:['Sanctioned seats'])];
  async function ask(question:string){
    if(busy||question.trim().length<2)return;
    wait(true);fail('');
    try{
      const answer=await api<Answer>('advanced/ask',{question});
      set(prev=>[{...answer,question},...prev].slice(0,8));change('');
    }catch(e){fail((e as Error).message)}finally{wait(false)}
  }
  return <div className="ask-campus">
    <div className="adv-intro"><Sparkles size={26}/><h2>Ask about PBR VITS</h2>
      <p>Local AI search · Read-only · Questions stay on this device</p></div>
    <form onSubmit={e=>{e.preventDefault();ask(q)}}><input aria-label="Campus question" placeholder="Ask about rooms, classes or services…" value={q} onChange={e=>change(e.target.value)} maxLength={240} required/>
      <button className="accent5" aria-label="Ask" disabled={busy||q.trim().length<2}><Send size={17}/></button></form>
    <div className="flex5">{suggestions.map(x=><button key={x} disabled={busy} onClick={()=>ask(x)}>{x}</button>)}</div>
    <div aria-live="polite">{busy&&<p>Searching campus records…</p>}{error&&<p role="alert">{error}</p>}
      {history.map((h,i)=><article key={i}><small>{h.question}</small><div className="answer5">{h.text}</div>
        <div className="flex5"><small>Source · {h.source}</small>{h.link&&<button onClick={()=>follow(h.link!,h.target)}>{h.link==='map'?'Open in 3D':'Open '+h.link}<ArrowUpRight size={14}/></button>}</div></article>)}
    </div>
    {!history.length&&<p className="quiet5">Answers use the campus model, the published institute profile and records your role can access. Each question is searched independently.</p>}
  </div>
}

type Message={item:string;group:string;title:string;detail:string;time:number;read:boolean;link:string};
function Inbox({follow,role}:{follow:Follow;role:string}){
  const {value:d,status,post,busy,refresh}=useData<{unread:number;prefs:{academic:number;services:number};rows:Message[]}>('advanced/inbox');
  const [group,set]=useState('All'),[n,more]=useState(10);
  const rows=d?.rows.filter(r=>group==='All'||(group==='Unread'?!r.read:r.group===group))??[];
  const mark=(items:string[])=>post('advanced/inbox',{items});
  return <>{status}{d&&<>
    <div className="line5"><h2>{d.unread} unread</h2><button onClick={refresh}>Refresh</button></div>
    <p>In-app updates · Recent activity and active notices. Reading an alert leaves emergency acknowledgement separate.</p>
    <div className="flex5">{(['academic','services'] as const).map(k=>k==='academic'&&role==='admin'?null:<label key={k}>
      <input type="checkbox" disabled={busy} checked={!!d.prefs[k]} onChange={e=>post('advanced/inbox',{academic:!!d.prefs.academic,services:!!d.prefs.services,[k]:e.target.checked})}/> {k==='services'?'Services':'Academic'}</label>)}<small>Safety alerts always on</small></div>
    <div className="line5"><select aria-label="Filter notifications" value={group} onChange={e=>{set(e.target.value);more(10)}}>{['All','Unread','Safety','Services','Academic'].map(k=><option key={k}>{k}</option>)}</select>
      <button disabled={busy||!rows.slice(0,n).some(r=>!r.read)} onClick={()=>mark(rows.slice(0,n).filter(r=>!r.read).map(r=>r.item).slice(0,100))}>Mark visible read</button></div>
    {!rows.length&&<div className="none5">No notifications here.</div>}
    {rows.slice(0,n).map(r=><article key={r.item} className={!r.read?'new5':''}><small>{r.group}{r.time?' · '+localTime(r.time):''}</small>
      <h3>{r.title}</h3><p>{r.detail}</p><div className="flex5">{!r.read&&<button disabled={busy} onClick={()=>mark([r.item])}>Mark read</button>}
        <button onClick={()=>follow(r.link)}>Open {r.link} ↗</button></div></article>)}
    {n<rows.length&&<button onClick={()=>more(n+10)}>Show more</button>}
  </>}</>
}

type Model={id:number;name:string;building:string;model_key:string;metric:string;unit:string;confidence:string;days:number;from:string;to:string;
  predicted?:number;date:string;model:string;baseline:number;tests:number;error:number;eligible:boolean;decision?:string;reason:string;fingerprint:string;latest:number;mean:number};
function Evidence({row:r}:{row:Model}){
  return <><small>{r.building} · {r.metric}</small><h3>{r.name}</h3>
    <p>{r.days} consecutive days {r.from&&' · '+r.from+' to '+r.to} · Confidence: {r.confidence}</p>
    {r.predicted!=null&&<div className="numbers5">{[['Latest mean',r.latest+' '+r.unit],['Forecast · '+r.date,r.predicted+' '+r.unit],['Model error',r.error+' '+r.unit],['Baseline error',r.baseline+' '+r.unit]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>}
    <div>{r.reason}</div><small>{r.model}{r.tests?' · '+r.tests+' daily backtests · Mean absolute error vs last value':''}</small></>
}
function Maintenance({follow}:{follow:Follow}){
  const {refresh:refreshCampus}=useCampus();
  const {value:d,status,post,busy,refresh}=useData<{items:Model[];history:{id:number;reviewed:number;event_id:number;decision:string;evidence:Model}[]}>('advanced/maintenance');
  const [confirm,set]=useState('');
  return <><div className="line5"><h2>Predictive maintenance</h2><button onClick={refresh}>Refresh</button></div>
    <p>Verified manual temperature, humidity and air quality readings only. Forecasts flag unusual trends for human review. They don’t diagnose equipment failures.</p>
    {status}
    {d&&!d.items.length&&<div className="none5"><Wrench/><h3>No environmental devices registered</h3><p>Register an unconnected device under Admin portal → Operations. Record verified readings for 14 consecutive completed days to evaluate a trend.</p><button onClick={()=>follow('portal')}>Admin portal ↗</button></div>}
    {d?.items.map(r=><article key={r.id}><Evidence row={r}/><div className="flex5">
      {r.model_key&&<button onClick={()=>follow('map',{model_key:r.model_key})}>Inspect in 3D</button>}
      {r.decision?<b>Reviewed · {r.decision}</b>:r.eligible&&['Inspect','Dismiss'].map(decision=>{
        const key=r.id+decision;
        return <button className={decision==='Inspect'?'accent5':''} disabled={busy} key={key} onClick={()=>confirm===key?post('advanced/maintenance',{id:r.id,decision,fingerprint:r.fingerprint},()=>{set('');refreshCampus()}):set(key)}>
          {confirm===key?'Confirm ':''}{decision==='Inspect'?'Create work order':'Dismiss'}</button>})}</div></article>)}
    {!!d?.history.length&&<details><summary>Recent reviews · {d.history.length}</summary>{d.history.map(h=><article key={h.id}><b>{h.decision} · {localTime(h.reviewed)} {h.event_id&&' · Work order #'+h.event_id}</b><Evidence row={h.evidence}/></article>)}</details>}
    <details><summary>How recommendations work</summary><p>A seven-day linear trend must beat the last-value baseline by more than 15% on rolling tests. Three recent days must diverge in the same direction and the daily forecast must exceed the reference mean by more than two standard deviations, three model errors and one measurement unit. Confidence is a data coverage label, not a probability.</p></details>
  </>;
}
export default function Advanced({user,page,close,portal,locate,monitor}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [tab,set]=useState(page);
  const admin=user?.role==='admin';
  useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[]);
  const follow:Follow=(link,target)=>{
    if(['reports','maintenance','audit'].includes(link)){set(link as Page);return}
    close();
    if(link==='map'&&target)locate(target);
    else if(link==='portal')portal();
    else requestAnimationFrame(()=>jump(link));
  };
  return <dialog className="advanced5" ref={dialog} aria-label="Campus tools" onCancel={close}>
    <header><div><b>PBR VITS</b><span>Campus tools</span></div><button aria-label="Close campus tools" onClick={close}><X size={20}/></button></header>
    <nav>{tabs.map(([id,label,Icon])=>(admin||id==='assistant'||id==='inbox'||id==='reports')&&<button aria-pressed={id===tab} key={id} onClick={()=>set(id)}><Icon size={16}/>{label}</button>)}</nav>
    <div className="body5" key={tab}>
      {tab==='assistant'?<Knowledge key={user?.id} signed={!!user} login={()=>follow('portal')}><CampusLookup user={user} follow={follow}/></Knowledge>:!user?<div className="none5"><h2>Sign in to view your {tab==='inbox'?'notifications':'reports'}</h2><button className="accent5" onClick={()=>follow('portal')}>Sign in</button></div>:
        tab==='documents'&&admin?<Documents/>:tab==='inbox'?<Inbox role={user.role} follow={follow}/>:tab==='maintenance'&&admin?<Maintenance follow={follow}/>:<Reports role={user.role} audit={admin&&tab==='audit'}/>}
    </div>
    <footer><span>{user?user.role+' workspace':'Public workspace'}</span><button onClick={()=>{close();monitor()}}>Simulated alerts ↗</button></footer>
  </dialog>;
}
