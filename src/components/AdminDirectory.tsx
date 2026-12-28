import {campusTabs,isCatalog,titles,columns,CatalogFields,CatalogCells,ViewOnCampus,type CatalogRow,type CampusStats,type Target} from './CatalogFields';
import {useEffect,useState} from 'react';
import {Archive,BookUser,Building2,Download,GraduationCap,History,Pencil,Plus,RefreshCw,RotateCcw,Trash2} from 'lucide-react';
import './admin.css';

const tabs=[
  {id:'departments',label:'Departments',icon:Building2},
  {id:'students',label:'Students',icon:GraduationCap},
  {id:'faculty',label:'Faculty',icon:BookUser},
  {id:'audit',label:'Audit log',icon:History},
  ...campusTabs
] as const;
type Section=typeof tabs[number]['id'];
type Department={id:number;code:string;name:string};
type Stats=CampusStats & {students:number;faculty:number;departments:number;options:Department[]};
type RecordRow=CatalogRow & Department & {version:number;archived:number;department_id:number;department:string;
  members:number;email:string|null;detail:string;account_id:number|null;linked_email:string|null;account_enabled:number;
  actor:string;occurred_at:number;resource:string;action:string;record_id:number|null;summary:string;request_id:string};
type Result={rows:RecordRow[];total:number;perPage:number};
type Operation={action:'create'|'edit'|'archive'|'restore'|'delete';row?:RecordRow};
type Link={id:number;name:string;email:string};
const singular={...titles,students:'student',faculty:'faculty member',departments:'department',audit:'event'};
const eventTime=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});

async function request(path:string,body?:object,signal?:AbortSignal){
  const response=await fetch('/api/admin/'+path,{signal,cache:'no-store',...(body?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }:{})});
  if(!response.ok){
    const result=await response.json().catch(()=>null);
    throw Error(result?.error||'Directory unavailable. Please retry.');
  }
  return response;
}

function AccountPicker({section,row}:{section:Section;row?:RecordRow}){
  const [q,setQ]=useState('');
  const [links,setLinks]=useState<Link[]>([]);
  const [selected,setSelected]=useState<Link|null>(row?.account_id?{id:row.account_id,name:'Current link',email:row.linked_email!}:null);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    const ctrl=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const res=await request('links?kind='+(section==='students'?'student':'faculty')+'&q='+encodeURIComponent(q),undefined,ctrl.signal);
        const data=await res.json();
        if(!ctrl.signal.aborted){setLinks(data);setMessage(data.length?'':'No available matches.');}
      }catch(e:any){if(!ctrl.signal.aborted)setMessage(e.message);}
    },220);
    return ()=>{clearTimeout(timer);ctrl.abort();};
  },[q,section]);
  return <fieldset className="link-picker">
    <legend>Login link · optional</legend>
    <p>Link only after checking the person’s identity. This does not create a login or change access.</p>
    <input type="hidden" name="account_id" value={selected?.id??''}/>
    {selected?<div><strong>{selected.email}</strong> <button type="button" onClick={()=>setSelected(null)}>Unlink</button></div>:<>
      <label>Search available accounts<input type="search" value={q} maxLength={100} onChange={e=>setQ(e.target.value)} placeholder="Name or email"/></label>
      <select aria-label="Choose login" value="" onChange={e=>setSelected(e.target.value==='original'&&row?.account_id
        ? {id:row.account_id,name:'Current link',email:row.linked_email!}
        : links.find(a=>a.id===Number(e.target.value))??null)}>
        <option value="">Keep unlinked</option>
        {row?.account_id&&<option value="original">Current login · {row.linked_email}</option>}
        {links.map(a=><option key={a.id} value={a.id}>{a.name} · {a.email}</option>)}
      </select>
      {message&&<p>{message}</p>}
    </>}
    {selected&&selected.id!==row?.account_id&&<label className="verify"><input name="verified" type="checkbox" required/> I verified this account belongs to this person.</label>}
  </fieldset>;
}

function Editor({op,section,stats,done,close}:{op:Operation;section:Section;stats:Stats;done:(message:string)=>void;close:()=>void}){
  const {action,row}=op;
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const edit=action==='edit'||action==='create';
  const dept=section==='departments', student=section==='students';
  const asset=isCatalog(section);
  const verb=action[0].toUpperCase()+action.slice(1);
  return <form className="directory-editor" onSubmit={async e=>{
    e.preventDefault();
    if(pending)return;
    const form=Object.fromEntries(new FormData(e.currentTarget));
    setPending(true);setError('');
    try{
      await request(section+(row?'/'+row.id:''),{...form,action,version:row?.version,
        verified:form.verified==='on',account_id:form.account_id?Number(form.account_id):null});
      done(({create:'Record created.',edit:'Changes saved.',archive:'Record archived.',restore:'Record restored.',delete:'Record deleted.'})[action]);
    }catch(err:any){setError(err.message);setPending(false);}
  }}>
    <h3>{verb} {singular[section]}</h3>
    {edit?<><div className="directory-fields">
      <label>{asset?'Code':dept?'Department code':student?'Roll number':'Employee ID'}
        <input autoFocus name="code" required minLength={asset?1:2} maxLength={dept?24:32} defaultValue={row?.code}/></label>
      <label>{asset?'Name':dept?'Department name':'Full name'}
        <input name="name" required minLength={2} maxLength={100} defaultValue={row?.name}/></label>
      {asset?<CatalogFields kind={section} row={row} stats={stats}/>:!dept&&<>
        <label>Department<select required name="department_id" defaultValue={row?.department_id??''}>
          <option value="">Choose a department</option>
          {stats.options.map(d=><option value={d.id} key={d.id}>{d.code} · {d.name}</option>)}
        </select></label>
        <label>{student?'Programme and year':'Designation'}
          <input name="detail" defaultValue={row?.detail} required maxLength={80}/></label>
        <label>Contact email · optional<input name="email" type="email" defaultValue={row?.email??''} maxLength={254}/></label>
      </>}
    </div>{!dept&&!asset&&<AccountPicker section={section} row={row}/>}</>:<>
      <p><strong>{row?.code} · {row?.name}</strong></p>
      <p>{action==='delete'?'This permanently removes the archived record. The audit log is retained.':
        action==='archive'&&asset?'This hides the record from active lists and the linked directory. The original campus model remains available.':action==='archive'?'This hides the record from active lists. Login access is managed separately under Accounts.':'The record will return to the active list.'}</p>
    </>}
    {error&&<p role="alert">{error}</p>}
    <div className="directory-actions"><button type="button" disabled={pending} onClick={close}>Cancel</button>
      <button className={action==='delete'?'danger':'solid'} disabled={pending}>{pending?'Saving…':edit?'Save record':verb}</button></div>
  </form>;
}

export default function AdminDirectory({open}:{open:(target:Target)=>void}){
  const [section,setSection]=useState<Section>('departments');
  const [stats,setStats]=useState<Stats|null>(null);
  const [result,setResult]=useState<Result|null>(null);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('');
  const [archived,setArchived]=useState(false);
  const [page,setPage]=useState(1);
  const [reload,setReload]=useState(0);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [op,setOp]=useState<Operation|null>(null);
  const [exporting,setExporting]=useState(false);
  const audit=section==='audit', dept=section==='departments';
  const asset=isCatalog(section);
  const bySite=asset&&section!=='courses';
  const query=section+'?'+new URLSearchParams({q:search,page:String(page),state:archived?'archived':'active',
    [audit?'resource':bySite?'building':'department']:filter});
  useEffect(()=>{
    const ctrl=new AbortController();
    setError('');setResult(null);
    const read=async(path:string)=>(await request(path,undefined,ctrl.signal)).json();
    const timer=setTimeout(async()=>{
      try{
        const [summary,data]=await Promise.all([read('summary'),read(query)]);
        if(ctrl.signal.aborted)return;
        setStats(summary);
        if(page>1&&!data.rows.length)setPage(1);
        else setResult(data);
      }catch(e:any){if(!ctrl.signal.aborted)setError(e.message);}
    },search?240:0);
    return ()=>{clearTimeout(timer);ctrl.abort();};
  },[query,reload]);
  function changeTab(id:Section){
    setSection(id);setNotice('');setFilter('');setArchived(false);setSearch('');setPage(1);setOp(null);
  }
  async function download(){
    setExporting(true);
    try{
      const res=await request(query+'&export=csv');
      const url=URL.createObjectURL(await res.blob());
      const a=document.createElement('a');a.href=url;a.download=section+'.csv';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setError('');setNotice('CSV exported.');
      if(audit)setReload(n=>n+1);
    }catch(e:any){setError(e.message);}finally{setExporting(false);}
  }
  const pages=Math.max(1,Math.ceil((result?.total??0)/(result?.perPage??10)));
  const needsDept=(!asset&&!audit&&!dept||section==='courses')&&stats?.departments===0;
  const prerequisite=needsDept?'department':section==='rooms'&&!stats?.floors?'floor':
    section==='laboratories'&&!stats?.rooms?'room':section==='floors'&&!stats?.buildings?'building':'';
  const visibleTabs=stats?.sites?tabs:tabs.slice(0,4);
  return <section className="admin-board">
    <div className="admin-tabs">{visibleTabs.map(({id,label,icon:Icon})=>
      <button key={id} disabled={!!op} aria-pressed={section===id} onClick={()=>changeTab(id)}>
        <Icon/><span>{label}</span>{id!=='audit'&&stats&&<b>{stats[id]}</b>}
      </button>)}</div>
    {op&&stats?<Editor op={op} section={section} stats={stats} close={()=>{setOp(null);setReload(n=>n+1);}}
      done={message=>{setOp(null);setNotice(message);setReload(n=>n+1);}}/>:<>
      <div className="admin-tools">
        <input aria-label="Search records" type="search" maxLength={100} placeholder={audit?'Find actor, action or record':'Search by name or ID'}
          value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/>
        {!dept&&section!=='buildings'&&<select aria-label="Filter records" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}>
          <option value="">{audit?'All resources':bySite?'All buildings':'All departments'}</option>
          {audit?['departments','students','faculty','accounts','library_sessions','audit','teaching','student_profile','submissions','lab_reservations','complaints','site_events','sensor_samples','inspection_reviews','inbox_preferences','historical_reports','knowledge','amenities','books','copies','loans','libraries','sensors','permissions','reports','terms','sections','enrollments',...campusTabs.map(t=>t.id)].map(f=><option key={f}>{f}</option>):
            (bySite?stats?.sites:stats?.options)?.map(d=><option key={d.id} value={d.id}>{d.code}</option>)}
        </select>}
        {!audit&&<select aria-label="Record status" value={archived?'archived':'active'} onChange={e=>{setArchived(e.target.value==='archived');setPage(1);}}>
          <option value="active">Active</option><option value="archived">Archived</option></select>}
        <button aria-label="Refresh records" onClick={()=>setReload(n=>n+1)}><RefreshCw/></button>
        <button disabled={!result?.total||exporting} onClick={download}><Download/>CSV</button>
        {!audit&&!archived&&<button className="solid" disabled={!stats||!!prerequisite} onClick={()=>{setNotice('');setOp({action:'create'});}}><Plus/>Add {singular[section]}</button>}
      </div>
      {notice&&<p role="status">{notice}</p>}
      {error&&<p role="alert">{error} <button onClick={()=>setReload(n=>n+1)}>Retry</button></p>}
      {!result&&!error&&<p role="status">Loading records…</p>}
      {result&&!result.total&&<p className="empty">{prerequisite&&!archived?'Create a '+prerequisite+' first.':search||filter?'No matching records.':audit?'No activity recorded yet.':'No '+(archived?'archived':'active')+' records yet.'}</p>}
      {result&&result.total>0&&<>
        <div className="directory-table"><table>
          <thead><tr>{(audit?['When · IST','Administrator / staff','Action','Resource','Details']:asset?['Code','Name',...columns[section],'Actions']:dept?['Code','Department','Profiles','Actions']:['ID','Name','Department',section==='students'?'Programme':'Designation','Login','Actions'])
            .map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{result.rows.map(row=><tr key={row.id}>
            {audit?<><td>{eventTime.format(row.occurred_at*1000)}</td><td>{row.actor}</td><td>{row.action}</td>
              <td>{row.resource} {row.record_id?'#'+row.record_id:''}</td><td>{row.summary}<small>{row.request_id}</small></td></>:
              <><td><b>{row.code}</b><small>#{row.id}</small></td><td>{row.name}<small>{row.email}</small></td>
              {asset?<CatalogCells kind={section} row={row}/>:dept?<td>{row.members}</td>:<><td>{row.department}</td><td>{row.detail}</td>
                <td>{row.linked_email||'Unlinked'}{row.account_id&&!row.account_enabled?<small>Disabled</small>:null}</td></>}
              <td><div className="directory-actions">{!row.archived?<>{asset&&<ViewOnCampus row={row} open={open}/>}<button aria-label={'Edit '+row.code} onClick={()=>setOp({action:'edit',row})}><Pencil/> Edit</button>
                <button title="Archive" aria-label={'Archive '+row.code} onClick={()=>setOp({action:'archive',row})}><Archive/></button></>:<>
                <button onClick={()=>setOp({action:'restore',row})}><RotateCcw/>Restore</button>
                <button title="Delete permanently" aria-label={'Delete '+row.code} onClick={()=>setOp({action:'delete',row})}><Trash2/></button></>}
              </div></td></>}
          </tr>)}</tbody>
        </table></div>
        <footer><span>{result.total} {result.total===1?'record':'records'} · Page {page} of {pages}</span>
          <button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
          <button disabled={page>=pages} onClick={()=>setPage(page+1)}>Next</button></footer>
      </>}
    </>}
  </section>;
}
