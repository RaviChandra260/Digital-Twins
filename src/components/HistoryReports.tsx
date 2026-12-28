import React,{useState} from 'react';
import {useData} from './Advanced';
import {useCampus,localTime} from './SmartCampus';
type Report={scope:string;from:string;to:string;previousFrom:string;generated:number;source:string;columns:string[];rows:({date:string}&Record<string,any>)[];previous:Record<string,number>;totals:Record<string,number>};
type Audit={total:number;rows:{id:number;actor:string;action:string;resource:string;record_id:number;summary:string;request_id:string;occurred_at:number}[]};
type Snap={id:number;start:string;end:string;scope:string;saved:number};
const date=(days:number)=>new Date(Date.now()+19800000-days*86400000).toISOString().slice(0,10);
function Analysis({r}:{r:Report}){
  const [metric,set]=useState('');
  const t=r.totals,m=metric||r.columns.find(k=>t[k])||r.columns[0];
  const max=Math.max(1,...r.rows.map(row=>row[m]));
  const percent=(part:number,total:number)=>total?Math.round(part*100/total)+'%':'—';
  return <><h3>{r.scope} · {r.from} to {r.to}</h3><small>Generated {localTime(r.generated)} · Comparison starts {r.previousFrom}</small>
    {'Present' in t&&<p>Attendance {percent(t.Present,t.Present+t.Absent)} · Marks {percent(t['Points earned'],t['Points possible'])}</p>}
    <div className="numbers5">{r.columns.map(k=><button aria-pressed={m===k} key={k} onClick={()=>set(k)}><small>{k}</small><strong>{t[k]}</strong><small>Prior {r.previous[k]}</small></button>)}</div>
    <article><div className="line5"><b>{m}</b><small>Daily total · IST</small></div>
      {t[m]?<><div className="bars5">{r.rows.map(row=><div title={row.date+' · '+row[m]} key={row.date} style={{height:100*row[m]/max+'%'}}/>)}</div>
      <div className="line5"><small>{r.from}</small><small>Peak {max}</small><small>{r.to}</small></div></>:<p>No {m.toLowerCase()} recorded in this period.</p>}
      <details><summary>Daily values</summary>{r.rows.map(row=><div className="line5" key={row.date}>{row.date}<b>{row[m]}</b></div>)}</details></article>
    <small>{r.source}</small></>
}
export default function Reports({role,audit}:{role:string;audit:boolean}){
  const {data}=useCampus();
  const admin=role==='admin'&&!audit;
  const [from,start]=useState(date(13)),[to,end]=useState(date(0)),[building,site]=useState(''),[saved,choose]=useState('');
  const [q,search]=useState(''),[draft,type]=useState(''),[page,go]=useState(1);
  const opts={from,to,building};
  const path=audit?'admin/audit?'+new URLSearchParams({from,to,q,page:String(page)}):'advanced/report?'+(saved?'saved='+saved:new URLSearchParams(opts));
  const {value,status,post,busy}=useData<Report|Audit>(path);
  const shots=useData<Snap[]>(admin?'advanced/snapshots':'');
  return <><div className="line5"><h2>{audit?'Audit log':'Historical reports'}</h2>
    {value&&(!('rows' in value)||value.rows.length>0)&&<a href={'/api/'+path+'&export=csv'} download>Export CSV ↓</a>}</div>
    {admin&&<><label>Report version<select value={saved} onChange={e=>choose(e.target.value)}><option value="">Current records</option>{shots.value?.map(s=><option key={s.id} value={s.id}>#{s.id} · {s.scope} · {s.start} – {s.end} · {localTime(s.saved)}</option>)}</select></label>{shots.status}</>}
    {!saved&&<div className="flex5"><label>From<input type="date" max={date(0)} value={from} onChange={e=>{start(e.target.value);go(1)}}/></label>
      <label>Through<input type="date" value={to} max={date(0)} onChange={e=>{end(e.target.value);go(1)}}/></label>
      {admin&&<label>Building<select value={building} onChange={e=>site(e.target.value)}><option value="">All buildings</option>{data?.sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {[7,30,90].map(n=><button key={n} onClick={()=>{start(date(n-1));end(date(0));go(1)}}>{n}d</button>)}
      {admin&&<button className="accent5" disabled={busy||!value} onClick={()=>post('advanced/snapshots',opts,res=>{shots.refresh();choose(String(res.id))})}>Save snapshot</button>}</div>}
    {audit&&<form className="flex5" onSubmit={e=>{e.preventDefault();search(draft);go(1)}}><input type="search" aria-label="Search audit log" placeholder="Actor, action, resource or request ID" value={draft} maxLength={100} onChange={e=>type(e.target.value)}/><button>Search</button></form>}
    {status}
    {value&&('total' in value?<><div className="line5"><b>{value.total} changes</b><small>Page {page} · Exports up to 5,000 rows</small></div>
      {value.rows.map(r=><article key={r.id}><small>{localTime(r.occurred_at*1000)} · {r.actor}</small><h3>{r.action} · {r.resource} {r.record_id&&'#'+r.record_id}</h3><div>{r.summary}</div><small>Request {r.request_id}</small></article>)}
      <div className="flex5"><button disabled={page===1} onClick={()=>go(page-1)}>Previous</button><button disabled={page*10>=value.total} onClick={()=>go(page+1)}>Next</button></div></>:<Analysis key={path} r={value}/>)}
  </>
}
