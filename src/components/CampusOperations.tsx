import React,{useEffect,useState} from 'react';
import {ArrowUpRight,RefreshCw,Radio,CalendarDays,Bell,Plus,ShieldCheck} from 'lucide-react';
import {localTime,request,useCampus,type Reading,type Snapshot} from './SmartCampus';
import type {Target} from './CatalogFields';

type Props={locate:(t:Target)=>void;portal:()=>void};
const stateLabel=(n:number,word:string)=>n+' '+word+(n===1?'':'s');
const proposed=(room:Snapshot['rooms'][number])=>room.model_key==='wing_se'&&room.level===1;

function Notices({data,locate}:{data:Snapshot;locate:Props['locate']}){
  const {submit,busy}=useCampus();
  const [form,show]=useState(false),[kind,set]=useState('Maintenance');
  const admin=data.role==='admin';
  const [confirm,ask]=useState(0);
  const emergencies=data.events.filter(e=>e.kind==='Emergency').length;
  return <article className="sheet notices">
    <div className="section-line"><h3><Bell size={17}/> Alerts &amp; maintenance</h3>
      {admin&&<button className="ink" onClick={()=>show(!form)}>{!form&&<Plus size={15}/>}{form?'Close':'New'}</button>}</div>
    <small>{emergencies} emergency alerts · {stateLabel(data.events.filter(e=>e.kind==='Closure').length,'closure')}{!!data.role&&' · '+stateLabel(data.events.filter(e=>e.kind==='Maintenance').length,'work order')}</small>
    {form&&admin&&<form className="op-form" onSubmit={e=>{
      e.preventDefault();
      const values=Object.fromEntries(new FormData(e.currentTarget));
      submit('open',values).then(()=>show(false)).catch(()=>{});
    }}>
      <label>Type<select name="kind" value={kind} onChange={e=>set(e.target.value)}>{['Maintenance','Closure','Emergency'].map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Building<select name="building_id" required defaultValue=""><option value="" disabled>Select building</option>{data.sites.map(b=><option value={b.id} key={b.id}>{b.name}</option>)}</select></label>
      <label>Message<textarea name="message" minLength={4} maxLength={240} required/></label>
      {kind==='Maintenance'?<small>Visible to signed-in campus members.</small>:<label key={kind} className="check"><input type="checkbox" required/> Publish to everyone on the local dashboard. {kind==='Closure'?'Blocks new bookings in linked rooms.':'This does not contact emergency services.'}</label>}
      <button className="ink" disabled={busy}>{kind==='Maintenance'?'Create work order':'Publish '+kind.toLowerCase()}</button>
    </form>}
    <div className="rows">
      {!data.events.length&&<div className="empty"><ShieldCheck size={24}/>No active {data.role?'alerts or work orders':'public notices'}</div>}
      {data.events.map(e=><div className="op-row" key={e.id}>
        <div className="op-meta"><b data-status={e.kind}>{e.kind}</b><small>{localTime(e.opened)}</small></div>
        <button disabled={!e.model_key} onClick={()=>locate({model_key:e.model_key})}>{e.building}{e.model_key&&<ArrowUpRight size={14}/>}</button>
        <div>{e.message}</div>
        <div className="op-meta">
          {e.kind==='Emergency'&&!!data.role&&<button className="outline" disabled={busy||!!e.acknowledged} onClick={()=>submit('acknowledge',{id:e.id}).catch(()=>{})}>
            {e.acknowledged?'Acknowledged':'Acknowledge'}{admin?' · '+e.receipts:''}</button>}
          {admin&&<button className="outline" disabled={busy} onClick={()=>confirm===e.id?submit('resolve',{id:e.id}).then(()=>ask(0)).catch(()=>{}):ask(e.id)}>{confirm===e.id?'Confirm resolution':'Resolve'}</button>}
        </div>
      </div>)}
    </div>
    {admin&&!!data.history.length&&<details><summary>Recently resolved ({data.history.length})</summary><div className="rows">{data.history.map(e=><div className="op-row" key={e.id}>
      <b>{e.kind} · {e.building}</b><div>{e.message}</div><small>Resolved {localTime(e.closed!)}{e.kind==='Emergency'?' · '+stateLabel(e.receipts,'receipt'):''}</small>
    </div>)}</div></details>}
  </article>;
}
function RoomList({data,locate,portal}:Props&{data:Snapshot}){
  const [q,search]=useState(''),[group,set]=useState('All rooms'),[page,go]=useState(1);
  const list=data.rooms.filter(r=>[r.building,r.name,r.code,r.laboratory,r.library].join(' ').toLowerCase().includes(q.trim().toLowerCase())&&
    (group==='All rooms'||group===r.status||group==='Labs'&&r.laboratory||group==='Library'&&r.library||group==='Scheduled'&&r.starts));
  const pages=Math.max(1,Math.ceil(list.length/5)),p=Math.min(page,pages);
  return <article className="sheet rooms-sheet">
    <h3><CalendarDays size={17}/> Facility availability<button onClick={portal} className="link-btn">Portal ↗</button></h3>
    <small>Linked lab and library schedules · {localTime(data.now)}</small>
    {data.role?<><div className="room-filter"><input type="search" placeholder="Find rooms or labs" aria-label="Find rooms" value={q} onChange={e=>{search(e.target.value);go(1)}}/>
      <select aria-label="Filter rooms" value={group} onChange={e=>{set(e.target.value);go(1)}}>{['All rooms','Library','Labs','Scheduled','Unscheduled','In session','Closed'].map(v=><option key={v}>{v}</option>)}</select></div>
      {list.slice((p-1)*5,p*5).map(r=><button className="room-item" key={r.id} onClick={()=>locate({...r,roomCode:r.code})} disabled={!r.model_key}>
        <div>{r.laboratory||r.library||r.name}{proposed(r)&&' · Proposed'}
          <small>{r.building} · {r.code} · {r.capacity} capacity</small>
          {!!r.starts&&r.status!=='Closed'&&<small>{r.starts>data.now?'Next ':'Started '}{localTime(r.starts)} · {r.seats-r.booked}/{r.seats} seats left</small>}
        </div>
        <b data-status={r.status}>{r.status}</b>{r.model_key&&<ArrowUpRight size={15}/>}
      </button>)}
      {!list.length&&<div className="empty">No linked rooms match this filter.</div>}
      {pages>1&&<div className="op-meta"><button className="outline" disabled={p===1} onClick={()=>go(p-1)}>Previous</button>{p} / {pages}<button className="outline" disabled={p===pages} onClick={()=>go(p+1)}>Next</button></div>}
      <small>Unscheduled rooms have no current linked session. Access depends on campus policy.</small></>:
      <div className="empty"><CalendarDays size={24}/>Sign in to see schedules, seats and room status.<button className="outline" onClick={portal}>Sign in</button></div>}
  </article>;
}

function ManualTrend({rows}:{rows:Reading[]}){
  if(rows.length<2)return null;
  const values=rows.map(r=>r.value),lo=Math.min(...values),hi=Math.max(...values);
  const from=rows.at(-1)!.measured,span=rows[0].measured-from;
  const points=rows.map(r=>[100*(r.measured-from)/span,hi===lo?45:5+80*(hi-r.value)/(hi-lo)]);
  return <>
    <div className="meter-chart">
      <svg viewBox="0 0 100 90" preserveAspectRatio="none" width="100%" height="100%" role="img" aria-label={'Manual readings, range '+lo+' to '+hi+' '+rows[0].unit}>
        <polyline points={points.map(p=>p.join(',')).join(' ')} stroke="#215dc4" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/>
        {points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="1.6" vectorEffect="non-scaling-stroke"><title>{localTime(rows[i].measured)} · {rows[i].value} {rows[i].unit} · {rows[i].quality}</title></circle>)}
      </svg>
    </div>
    <small>Oldest to newest · Range {lo}–{hi} {rows[0].unit} · All quality flags</small>
  </>;
}

function Meter({sensor:s,admin,locate}:{sensor:Snapshot['sensors'][number];admin:boolean;locate:Props['locate']}){
  const {submit,busy}=useCampus();
  const [open,show]=useState(false),[history,load]=useState<Reading[]>(),[error,fail]=useState('');
  useEffect(()=>{
    if(!open)return;
    const c=new AbortController();
    fail('');load(undefined);
    request<{rows:Reading[]}>('/sensors/'+s.id,undefined,c.signal).then(d=>load(d.rows)).catch(e=>{if(!c.signal.aborted)fail(e.message)});
    return ()=>c.abort();
  },[s.id,s.received,open]);
  const simulated=s.source==='Simulation';
  return <div className="op-row">
    <button disabled={!s.model_key} onClick={()=>locate({model_key:s.model_key})}>{s.name} · {s.building}{s.model_key&&<ArrowUpRight size={14}/>}</button>
    <small>{s.metric} · {s.source}</small>
    {s.measured?<div>Manual · {s.value} {s.unit} · {s.quality} · {localTime(s.measured)}</div>:!simulated&&<div>No manual readings</div>}
    {!simulated&&<button className="outline" aria-expanded={open} onClick={()=>show(!open)}>{open?'Close':admin?'History & new reading':'History'}</button>}
    {open&&<>
      {admin&&<form className="op-form" onSubmit={e=>{
        e.preventDefault();
        const form=e.currentTarget,v=Object.fromEntries(new FormData(form));
        submit('samples',{sensor_id:s.id,version:s.version,value:Number(v.value),quality:v.quality,measured:Date.parse(String(v.measured)+':00+05:30')})
          .then(()=>{form.reset();show(false)}).catch(()=>{});
      }}>
        <label>Manual reading ({s.unit})<input type="number" name="value" step={s.metric==='Occupancy'?1:'any'} required/></label>
        <label>Measured in Kavali (IST)<input type="datetime-local" name="measured" required/></label>
        <label>Quality<select name="quality"><option>Unchecked</option><option>Verified</option><option>Suspect</option></select></label>
        <button disabled={busy} className="ink">Record reading</button>
      </form>}
      <small>{error||(!history?'Loading history…':history.length?'Latest '+history.length+' manual readings':'No readings recorded.')}</small>
      {history&&<ManualTrend rows={history}/>}
      {history?.map(row=><div key={row.measured}>{row.value} {row.unit} · {row.quality}<small>{localTime(row.measured)} · Received {localTime(row.received)}</small></div>)}
    </>}
  </div>
}
export default function CampusOperations({locate,portal}:Props){
  const {data,error,refresh,result,busy}=useCampus();
  return <section className="campus-operations" id="operations" tabIndex={-1}>
    <div className="section-line"><div><small>Local records · Refreshes every 30 s</small><h2>Campus operations</h2></div>
      <button className="outline" onClick={refresh} disabled={busy}><RefreshCw size={15}/>Refresh</button></div>
    <div role="status">{error||result||(!data?'Loading campus records…':'')}</div>
    {data&&<>
      <div className="record-grid">{Object.entries(data.counts).map(([title,count])=><div key={title}><strong>{count}</strong><small>{title}</small></div>)}</div>
      <div className="ops-grid"><Notices data={data} locate={locate}/><RoomList data={data} locate={locate} portal={portal}/>
        <article className="sheet"><h3><Radio size={18}/> Sensor registry</h3><small>Manual readings · No hardware feed</small>
          <div className="rows">{!data.sensors.length?<div className="empty"><Radio size={24}/>{data.role?'No active devices registered.':'Sign in to view devices and readings.'}
            <button className="outline" onClick={portal}>{data.role?'Open portal':'Sign in'}</button></div>:
            data.sensors.map(s=><Meter key={s.id} sensor={s} admin={data.role==='admin'} locate={locate}/>)}</div>
        </article>
      </div></>}
  </section>
}
