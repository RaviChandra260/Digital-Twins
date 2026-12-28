import {useEffect,useState} from 'react';
import {ArrowLeft,CheckCheck} from 'lucide-react';
import type {Target} from './CatalogFields';

export const types={attendance:'Attendance',marks:'Marks',assignments:'Assignments',announcements:'Announcements',labs:'Lab schedule'};
export type Kind=keyof typeof types;
export const actionLabels={create:'Create',edit:'Edit',archive:'Archive',restore:'Restore',publish:'Publish',delete:'Delete'};
export type Action=keyof typeof actionLabels;
export const singular={attendance:'register',marks:'assessment',assignments:'assignment',announcements:'announcement',labs:'lab session'};
export type Section={id:number;course:string;courseCode:string;term:string;code:string;size:number;starts:string;ends:string};
export type Item=Target & {id:number;kind:Kind;title:string;details:string;version:number;published:number;archived:number;
  maximum:number|null;starts:number|null;ends:number|null;lab_id:number;lab:string;site:string;recorded:number;value?:string;course?:string;section?:string;term?:string};
export type Lab={id:number;name:string;site:string;level:number;model_key:string;floor:string;room:string;capacity:number};
type Entry={id:number;code:string;name:string;value:string|null};
type Sheet={rows:Entry[];item:Item;history:{value:string;code:string;reason:string;recorded:number}[]};
export async function request(path:string,body?:object,signal?:AbortSignal){
  const response=await fetch('/api/'+path,{cache:'no-store',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!response.ok)throw Error((await response.json().catch(()=>null))?.error||'Campus service unavailable.');
  return response;
}
export function useData<T>(path:string,delay=0){
  const [attempt,setAttempt]=useState(0);
  const [state,setState]=useState<{path:string;data?:T;error?:string}>({path:''});
  useEffect(()=>{
    const ctrl=new AbortController();
    setState({path});
    const timer=setTimeout(async()=>{
      try{
        const data=await (await request(path,undefined,ctrl.signal)).json();
        if(!ctrl.signal.aborted)setState({path,data});
      }catch(e:any){if(!ctrl.signal.aborted)setState({path,error:e.message})}
    },delay);
    return ()=>{clearTimeout(timer);ctrl.abort()};
  },[attempt,path,delay]);
  const retry=()=>setAttempt(n=>n+1);
  const data=state.path===path?state.data:undefined;
  const loading=data?null:state.error&&state.path===path?<p role="alert">{state.error} <button onClick={retry}>Retry</button></p>:<p role="status">Loading class records…</p>;
  return {data,loading,retry};
}
const inputTime=(ms:number|null|undefined)=>ms?new Date(ms+19800000).toISOString().slice(0,16):'';
export const displayTime=(ms:number)=>new Date(ms).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
export const isSheet=(k:string)=>k==='marks'||k==='attendance';
export function Pages({page,total,change}:{page:number;total:number;change:(n:number)=>void}){
  const end=Math.max(1,Math.ceil(total/10));
  return <footer><span>{total} {total===1?'record':'records'} · {page} / {end}</span>
    <button disabled={page===1} onClick={()=>change(page-1)}>Previous</button>
    <button disabled={page>=end} onClick={()=>change(page+1)}>Next</button></footer>
}
type Done=(message?:string,id?:number)=>void;
export function EditTeaching({base,kind,row,action,labs,close}:{base:string;kind:Kind;row?:Item;action:Action;labs:Lab[];close:Done}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const edit=action==='create'||action==='edit';
  const lab=kind==='labs',due=kind==='assignments',timed=lab||due||kind==='attendance';
  const label=actionLabels[action];
  return <form className="directory-editor class-edit" onSubmit={async e=>{
    e.preventDefault();
    if(busy)return;
    const data=Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);setError('');
    try{
      const payload={...data,action,version:row?.version,starts:data.starts?Date.parse(data.starts+':00+05:30'):null,ends:data.ends?Date.parse(data.ends+':00+05:30'):null};
      const response=await (await request(base+(row?'/'+row.id:''),payload)).json();
      close(edit?(row?.published?'Published record updated.':'Draft saved.'):action==='publish'?'Published to enrolled students.':'Class records updated.',
        action==='create'&&isSheet(kind)?response.id:undefined);
    }catch(e:any){setError(e.message);setBusy(false)}
  }}>
    <h3>{label} {singular[kind]}</h3>
    {edit?<><div className="directory-fields">
      <label>Title<input autoFocus required name="title" minLength={2} maxLength={120} defaultValue={row?.title}/></label>
      {kind==='marks'&&<label>Maximum marks<input required type="number" name="maximum" min={1} max={10000} readOnly={!!row?.recorded} defaultValue={row?.maximum??100}/></label>}
      {lab&&<label>Laboratory<select required name="lab_id" defaultValue={row?.lab_id??''}>
        <option value="">Choose a laboratory</option>
        {labs.map(l=><option key={l.id} value={l.id}>{l.site} / {l.floor} · {l.name} · {l.capacity} seats{l.model_key==='wing_se'&&l.level===1?' · Proposed':''}</option>)}
      </select></label>}
      {timed&&<label>{due?'Due':'Start'} time (IST)<input required type="datetime-local" name="starts" readOnly={!!row?.recorded} defaultValue={inputTime(row?.starts)}/></label>}
      {lab&&<label>End time (IST)<input required type="datetime-local" name="ends" defaultValue={inputTime(row?.ends)}/></label>}
    </div>
    {!isSheet(kind)&&<label>{due?'Instructions':lab?'Session notes · optional':'Message'}<textarea name="details" required={!lab} minLength={lab?0:2} maxLength={2000} rows={4} defaultValue={row?.details}/></label>}
    <p>{row?.published?'Students will see saved changes immediately.':'Drafts are private until you publish.'} {lab&&'Only published sessions reserve a room. Confirm the physical space before scheduling.'}</p></>:<>
      <p><b>{row?.title}</b></p>
      <p>{action==='publish'?'Enrolled students will see this item. Individual results are visible only to their owner.':
        action==='archive'?'Hide this item from class updates and reports.'+(lab?' The room reservation will be released.':''):
        action==='restore'?'Restore this item to its previous publication status.':'Permanently remove this unused draft. Its audit log will remain.'}</p>
    </>}
    {error&&<p role="alert">{error}</p>}
    <div className="directory-actions"><button type="button" disabled={busy} onClick={()=>close()}>Cancel</button>
      <button disabled={busy} className={action==='delete'?'danger':'solid'}>{busy?'Saving…':edit?row?.published?'Update published item':'Save draft':label}</button></div>
  </form>
}
export function Register({path,close}:{path:string;close:Done}){
  const {data,loading,retry}=useData<Sheet>(path);
  const [changes,change]=useState<Record<number,string>>({});
  const [q,search]=useState('');
  const [page,go]=useState(1);
  const [busy,setBusy]=useState(false);
  const [reason,setReason]=useState('');
  const [error,setError]=useState('');
  const [message,notice]=useState('');
  const item=data?.item;
  const attendance=item?.kind==='attendance';
  const rows=data?.rows.filter(r=>(r.name+' '+r.code).toLowerCase().includes(q.toLowerCase()))??[];
  const shown=rows.slice((page-1)*10,page*10);
  const entries=Object.entries(changes).map(([id,value])=>({id:Number(id),value}));
  function update(list:Entry[],value:string){
    const next={...changes};
    for(const r of list){
      if(value===(r.value??''))delete next[r.id];else next[r.id]=value;
    }
    change(next);notice('');setError('');
  }
  async function save(){
    if(!item||busy)return;
    setBusy(true);setError('');
    try{
      await request(path,{version:item.version,action:'save',entries,reason});
      change({});setReason('');notice('Saved '+entries.length+' entries.');retry();
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  return <section className="class-sheet">
    <div className="sheet-top"><button disabled={busy} onClick={()=>close()}><ArrowLeft/>{entries.length?'Discard edits and go back':'Back to list'}</button>
      <strong>{item?.title}</strong></div>
    {loading}
    {item&&data&&<>
      <p>{attendance?'Excused absences are excluded from attendance percentages.':'Enter whole marks from 0 to '+item.maximum+'.'} {item.published?'Published corrections require a reason.':'Save your entries, then publish from the list.'}</p>
      <div className="admin-tools">
        <input type="search" aria-label="Find student" placeholder="Roll number or name" value={q} onChange={e=>{search(e.target.value);go(1)}}/>
        {attendance&&<button disabled={busy} onClick={()=>update(shown,'Present')}><CheckCheck/>Present on this page</button>}
      </div>
      {!rows.length?<p className="empty">No matching students.</p>:<div className="register-list">{shown.map(r=>
        <label key={r.id}><span>{r.name}<small>{r.code}</small></span>
          {attendance?<select disabled={busy} value={changes[r.id]??r.value??''} onChange={e=>update([r],e.target.value)}>
            <option value="" disabled={r.value!==null}>Unmarked</option><option>Present</option><option>Absent</option><option>Excused</option>
          </select>:<input disabled={busy} type="number" min={0} max={item.maximum!} placeholder={'/ '+item.maximum} value={changes[r.id]??r.value??''} onChange={e=>update([r],e.target.value)}/>}
        </label>)}</div>}
      <Pages page={page} change={go} total={rows.length}/>
      {!!item.published&&<label>Correction reason<input maxLength={250} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
      {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
      {entries.length>100&&<p role="alert">Save up to 100 changes at a time.</p>}
      <div className="sheet-save"><span>{data.rows.filter(r=>r.value!==null).length} / {data.rows.length} saved</span>
        <button className="solid" disabled={busy||!entries.length||entries.length>100||!!item.published&&reason.trim().length<3} onClick={save}>{busy?'Saving…':item.published?'Save correction':'Save entries'} ({entries.length})</button></div>
      {!!data.history.length&&<details><summary>Recent corrections</summary>{data.history.map((h,i)=><p key={i}>{displayTime(h.recorded*1000)} · {h.code} · {h.value} · {h.reason}</p>)}</details>}
    </>}
  </section>
}
