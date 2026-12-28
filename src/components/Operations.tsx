import {useEffect,useState} from 'react';
import {Library,BookOpen,Barcode,BookMarked,Radio,ShieldCheck,BarChart3,CalendarDays,GraduationCap,Users,RefreshCw,Download,Plus,Box} from 'lucide-react';
import type {Target} from './CatalogFields';
import './admin.css';
import './operations.css';

const modules={
  libraries:['Libraries',Library,'Add library','Link each library to a room to check capacity and scheduling conflicts.',['Library','Code','Location'],{code:'Code',name:'Library name',room_id:'Room'}],
  books:['Books',BookOpen,'Add book','Create the title first, then register its physical copies.',['Title','Author','Catalog ID'],{code:'Catalog ID or ISBN',name:'Title',author:'Author'}],
  copies:['Copies',Barcode,'Add copy','Each copy needs a unique barcode and a library location.',['Barcode','Book','Library'],{barcode:'Barcode',book_id:'Book',library_id:'Library'}],
  loans:['Loans',BookMarked,'Issue book','Check the borrower’s campus identity before issue. Due dates use India Standard Time.',['Copy','Borrower','Due date'],{copy_id:'Available copy',borrower_id:'Student account',due:'Due date'}],
  sensors:['Sensors',Radio,'Add sensor','This registry records simulated sources and unconnected devices. No device readings are being collected.',['Sensor','Metric','Building'],{code:'Sensor ID',name:'Display name',building_id:'Building',metric:'Metric',source:'Source'}],
  permissions:['Permissions',ShieldCheck,'Grant access','Faculty grants apply campus-wide. Library desk allows viewing borrowers, issuing books and recording returns. Sensor registry allows viewing, creating, editing and archiving sensors. Only admins can export or permanently delete.',['Faculty','Account','Permission'],{account_id:'Faculty login',scope:'Grant'}],
  terms:['Terms',CalendarDays,'Add term','Choose the start and end dates of the teaching period.',['Term','Start','End'],{code:'Term code',name:'Name',starts:'Start date',ends:'End date'}],
  sections:['Sections',GraduationCap,'Add section','Assign a course and faculty profile to a term. Manage courses and profiles in Administration.',['Section and course','Term','Faculty'],{code:'Section code',term_id:'Term',course_id:'Course',faculty_id:'Faculty profile'}],
  enrollments:['Enrollments',Users,'Enroll student','Enroll an active student profile in a teaching section.',['Student','Term and section','Course'],{section_id:'Section',student_id:'Student profile'}],
  reports:['Reports',BarChart3,'','Current totals from active campus records. Archived records are excluded from inventory.',['Measure','Area','Count'],{}]
} as const;
type Key=keyof typeof modules;
type Row=Record<string,string|number|null> & {id:number;version:number;label:string;detail:string;info:string;state:string};
type Options=Record<string,{id:number|string;label:string}[]>;
type Job={action:string;row?:Row};
type Props={tabs:string[];admin:boolean;open:(t:Target)=>void};
const options:Partial<Record<Key,string[]>>={copies:['Available','On loan'],loans:['On loan','Overdue','Returned'],sensors:['Simulation','Unconnected device']};
const dates=['starts','ends','due'];
const captions:Record<string,string>={archive:'Archive',restore:'Restore',delete:'Delete permanently',revoke:'Revoke access',return:'Return book',edit:'Edit'};
const format=(value:unknown)=>new Date(Number(value)*1000).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'});
async function request(url:string,body?:object,signal?:AbortSignal){
  const res=await fetch('/api/operations/'+url,{signal,cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!res.ok)throw Error((await res.json().catch(()=>null))?.error||'Cannot reach campus services.');
  return res;
}
function Editor({kind,job,exit}:{kind:Key;job:Job;exit:(message?:string)=>void}){
  const {action,row}=job;
  const fields=action==='edit'||action==='create';
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [choices,setChoices]=useState<Options|null>(fields?null:{});
  const [attempt,retry]=useState(0);
  const title=action==='create'?modules[kind][2]:captions[action];
  useEffect(()=>{
    if(!fields)return;
    const ctrl=new AbortController();
    request(kind+'/options',undefined,ctrl.signal).then(r=>r.json()).then(o=>{if(!ctrl.signal.aborted)setChoices(o)})
      .catch(e=>{if(!ctrl.signal.aborted)setError(e.message)});
    return ()=>ctrl.abort();
  },[kind,fields,attempt]);
  return <form className="directory-editor" onSubmit={async e=>{
    e.preventDefault();
    if(!choices||pending)return;
    const data=Object.fromEntries(new FormData(e.currentTarget));
    setPending(true);setError('');
    try{
      await request(kind+(row?'/'+row.id:''),{...data,action,version:row?.version});
      exit(action==='return'?'Book returned.':action==='revoke'?'Permission revoked.':'Changes saved.');
    }catch(e:any){setError(e.message);setPending(false)}
  }}>
    <h3>{title}</h3>
    {fields?choices?<div className="directory-fields">
      {Object.entries(modules[kind][5]).map(([key,label])=><label key={key}>{label}
        {choices[key]?<select name={key} required defaultValue={row?.[key]??''}>
          <option value="">{choices[key].length?'Choose an option':'No eligible records'}</option>
          {choices[key].map(o=><option key={o.id} value={o.id}>{o.label}</option>)}
        </select>:<input type={dates.includes(key)?'date':'text'} name={key} required defaultValue={row?.[key]??''}
          maxLength={key==='code'||key==='barcode'?40:120}/>}
      </label>)}
      {Object.values(choices).some(items=>!items.length)&&<p className="catalog-note">A required list is empty. Add the related record or check its status first.</p>}
    </div>:!error&&<p role="status">Loading choices…</p>:<>
      <p><strong>{row?.label}</strong> · {row?.detail} · {row?.info}</p>
      <p>{action==='delete'?'This permanently removes the record. The audit entry remains.':action==='revoke'?'This ends the faculty member’s access to this service.':action==='return'?'Confirm that the physical copy has been received. The loan history will be retained.':'Confirm this status change.'}</p>
    </>}
    {error&&<p role="alert">{error} {!choices&&<button type="button" onClick={()=>{setError('');retry(n=>n+1)}}>Retry</button>}</p>}
    <div className="directory-actions"><button type="button" disabled={pending} onClick={()=>exit()}>Cancel</button>
      <button className={action==='delete'||action==='revoke'?'danger':'solid'} disabled={pending||!choices}>{pending?'Saving…':fields&&kind!=='permissions'&&kind!=='loans'?'Save record':title}</button>
    </div>
  </form>
}
function Panel({kind,admin,open}:{kind:Key;admin:boolean;open:Props['open']}){
  const [name,,add,description,headers]=modules[kind];
  const permanent=['permissions','loans','reports'].includes(kind);
  const [filter,setFilter]=useState(permanent?'':'active');
  const [page,setPage]=useState(1);
  const [q,search]=useState('');
  const [version,reload]=useState(0);
  const [result,setResult]=useState<{rows:Row[];total:number}|null>(null);
  const [job,start]=useState<Job|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [exporting,setExporting]=useState(false);
  const url=kind+'?'+new URLSearchParams({q,state:filter,page:String(page)});
  useEffect(()=>{
    const ctrl=new AbortController();
    setResult(null);setError('');
    const timer=setTimeout(async()=>{
      try{
        const r=await (await request(url,undefined,ctrl.signal)).json();
        if(ctrl.signal.aborted)return;
        if(!r.rows.length&&page>1)setPage(1);
        else setResult(r);
      }catch(e:any){if(!ctrl.signal.aborted)setError(e.message)}
    },q?200:0);
    return ()=>{clearTimeout(timer);ctrl.abort()};
  },[url,version]);
  async function download(){
    setExporting(true);
    try{
      const file=await (await request(url+'&export=csv')).blob();
      const a=document.createElement('a');
      a.href=URL.createObjectURL(file);a.download=kind+'.csv';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      setNotice('CSV exported.');
    }catch(e:any){setError(e.message)}finally{setExporting(false)}
  }
  function actions(r:Row){
    if(kind==='loans')return r.returned?[]:['return'];
    if(kind==='permissions')return ['revoke'];
    if(r.archived)return admin?['restore','delete']:['restore'];
    return ['edit','archive'];
  }
  const pages=Math.max(1,Math.ceil((result?.total||0)/10));
  return <section className="service-panel">
    <div className="service-title"><h3>{name}</h3>
      {add&&!job&&<button className="solid" onClick={()=>start({action:'create'})}><Plus/>{add}</button>}
    </div>
    <p>{description}</p>
    {job?<Editor kind={kind} job={job} exit={message=>{start(null);setNotice(message??'');reload(n=>n+1);
      if(message&&job.action==='create'){setFilter(permanent?'':'active');search('');setPage(1)}
    }}/>:<>
      <div className="admin-tools">
        <input aria-label={'Search '+name} type="search" maxLength={100} placeholder={'Search '+name.toLowerCase()} value={q} onChange={e=>{search(e.target.value);setPage(1)}}/>
        {(!permanent||kind==='loans')&&<select aria-label="Status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}>
          <option value={permanent?'':'active'}>{permanent?'All loans':'All active'}</option>
          {options[kind]?.map(s=><option key={s}>{s}</option>)}
          {!permanent&&<option>Archived</option>}
        </select>}
        <button aria-label="Refresh" onClick={()=>reload(n=>n+1)}><RefreshCw/></button>
        {admin&&<button disabled={!result?.total||exporting} onClick={download}><Download/> CSV</button>}
      </div>
      {notice&&<p role="status">{notice}</p>}
      {error&&<p role="alert">{error} <button onClick={()=>reload(n=>n+1)}>Retry</button></p>}
      {!result&&!error&&<p role="status">Loading records…</p>}
      {result&&!result.total&&<p className="empty">{q||filter&&filter!=='active'?'No matching records.':'No '+name.toLowerCase()+' yet.'}</p>}
      {result&&result.total>0&&<>
        <div className="directory-table"><table>
          <thead><tr>{headers.map(h=><th key={h}>{h}</th>)}{kind!=='reports'&&<><th>Status</th><th>Actions</th></>}</tr></thead>
          <tbody>{result.rows.map(row=><tr key={row.id}>
            <td><b>{row.label}</b>{kind==='loans'&&<small>Issued {format(row.issued)}{row.returned?' · Returned '+format(row.returned):''}</small>}</td>
            <td><small className="mobile-caption">{headers[1]}</small>{row.detail}</td>
            <td><small className="mobile-caption">{headers[2]}</small>{row.info}</td>
            {kind!=='reports'&&<><td><span className="service-state" data-state={row.state}>{row.state}</span></td>
              <td><div className="directory-actions">
                {row.model_key&&!row.archived?<button className="show-map" onClick={()=>open(row as unknown as Target)}><Box/>3D</button>:null}
                {actions(row).map(action=><button key={action} onClick={()=>start({row,action})}>{captions[action]}</button>)}
              </div></td></>}
          </tr>)}</tbody>
        </table></div>
        <footer><span>{result.total} records · {page} / {pages}</span>
          <button disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button>
          <button disabled={page>=pages} onClick={()=>setPage(page+1)}>Next</button>
        </footer>
      </>}
    </>}
  </section>
}
export default function Operations({tabs,admin,open}:Props){
  const keys=(Object.keys(modules) as Key[]).filter(k=>tabs.includes(k));
  const [selected,select]=useState(keys[0]);
  const current=keys.includes(selected)?selected:keys[0];
  if(!current)return <p>No active permissions.</p>;
  return <section className="admin-board services">
    <div className="services-menu">
      {keys.map(key=>{const [title,Icon]=modules[key];return <button key={key} aria-pressed={current===key} onClick={()=>select(key)}><Icon/>{title}</button>})}
      <select aria-label="Campus service" value={current} onChange={e=>select(e.target.value as Key)}>
        {keys.map(key=><option value={key} key={key}>{modules[key][0]}</option>)}
      </select>
    </div>
    <Panel key={current} kind={current} admin={admin} open={open}/>
  </section>
}
