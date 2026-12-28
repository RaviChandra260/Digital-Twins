import {FacultySubmissions} from './Submissions';
import {useState} from 'react';
import {Users,ClipboardCheck,BookOpen,NotebookPen,Megaphone,FlaskConical,BarChart3,Plus,Download,RefreshCw,Box,GraduationCap} from 'lucide-react';
import {useData,request,displayTime,Pages,EditTeaching,Register,types,singular,isSheet,actionLabels,type Action,type Kind,type Item,type Section,type Lab} from './TeachingTools';
import type {Target} from './CatalogFields';
import './admin.css';
import './faculty.css';

type Props={open:(target:Target)=>void};
type Tab='students'|Kind|'reports';
const tabs={students:'Students',...types,reports:'Reports'};
const icons={students:Users,attendance:ClipboardCheck,marks:NotebookPen,assignments:BookOpen,announcements:Megaphone,labs:FlaskConical,reports:BarChart3};
type Student={id:number;name:string;code:string;detail:string;present:number;classes:number;earned:number|null;possible:number|null};
type List<T>={total:number;rows:T[]};
function Score({value,total}:{value:number|null;total:number|null}){
  if(!total)return <small>Unrecorded</small>;
  const percent=Math.round(100*(value??0)/total);
  return <div className="class-score"><b>{percent}%</b> <span>{value} / {total}</span><progress max={100} value={percent}/></div>
}
function Roster({list,reports}:{list:List<Student>;reports:boolean}){
  return <>
    {reports&&<p>Published results only. Attendance excludes excused sessions. Marks are weighted by points possible.</p>}
    <div className="class-roster">
      <div><b>Student</b><b>Attendance</b><b>Marks</b></div>
      {list.rows.map(r=><div key={r.id}>
        <span><strong>{r.name}</strong><small>{r.code} · {r.detail}</small></span>
        <section><small>Attendance</small><Score value={r.present} total={r.classes}/></section>
        <section><small>Marks</small><Score value={r.earned} total={r.possible}/></section>
      </div>)}
    </div>
  </>
}
function Card({item,open,student=false,children}:{item:Item;student?:boolean;children?:React.ReactNode}&Props){
  return <article className="class-item">
    <div><small>{student?item.course+' / '+item.section+' · '+item.term+' · '+types[item.kind]:item.archived?'Archived':item.published?'Published':'Draft'}</small>
      {isSheet(item.kind)&&<strong>{student?item.value+(item.maximum?' / '+item.maximum:''):item.recorded+' recorded'}</strong>}</div>
    <h4>{item.title}</h4>
    {!!item.starts&&<p>{item.kind==='assignments'?'Due ':''}{displayTime(item.starts)}{item.ends?' – '+displayTime(item.ends):''} IST</p>}
    {item.details&&<p className="class-body">{item.details}</p>}
    {item.lab&&<p>{item.lab} · {item.site} / {item.roomCode}{item.model_key==='wing_se'&&item.level===1?' · Proposed interior':''}</p>}
    <div>{children}{item.model_key&&<button onClick={()=>open(item)}><Box/>3D</button>}</div>
  </article>
}
function ClassPanel({section,tab,labs,open,lock}:{section:Section;tab:Tab;labs:Lab[];lock:(v:boolean)=>void}&Props){
  const [q,search]=useState('');
  const [page,go]=useState(1);
  const [archived,archive]=useState(false);
  const [job,setJob]=useState<{action:Action;row?:Item}>();
  const [review,reviewTask]=useState<Item>();
  const [sheet,setSheet]=useState<number>();
  const [message,notice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const base='faculty/'+section.id+'/'+tab;
  const url=base+'?'+new URLSearchParams({q,page:String(page),archived:archived?'1':'0'});
  const {data,loading,retry}=useData<List<Item>|List<Student>>(url,q?200:0);
  const roster=tab==='students'||tab==='reports';
  function edit(action:Action,row?:Item){
    notice('');setError('');lock(true);setJob({action,row});
  }
  function finish(msg?:string,id?:number){
    lock(!!id);setJob(undefined);setSheet(id);notice(msg??'');
    if(msg){go(1);search('');archive(false)}
    retry();
  }
  async function download(){
    setBusy(true);setError('');
    try{
      const file=await (await request(url+'&export=csv')).blob();
      const a=document.createElement('a');
      a.href=URL.createObjectURL(file);a.download='section-'+section.id+'.csv';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  if(review)return <FacultySubmissions id={review.id} title={review.title} close={()=>{reviewTask(undefined);lock(false)}}/>;
  if(sheet)return <Register path={base+'/'+sheet} close={finish}/>;
  if(job)return <EditTeaching base={base} labs={labs} kind={tab as Kind} {...job} close={finish}/>;
  return <>
    <div className="class-tools">
      <h3>{tabs[tab]}</h3>
      {roster?<button className="solid" disabled={!data?.total||busy} onClick={download}><Download/>Export CSV</button>:
        <button className="solid" onClick={()=>edit('create')}><Plus/>New {singular[tab]}</button>}
    </div>
    <div className="admin-tools">
      <input aria-label="Search this class" type="search" maxLength={100} placeholder={roster?'Search roll number or name':'Search '+tabs[tab].toLowerCase()} value={q} onChange={e=>{search(e.target.value);go(1)}}/>
      {!roster&&<select aria-label="Filter by status" value={Number(archived)} onChange={e=>{archive(!!Number(e.target.value));go(1)}}>
        <option value={0}>Active</option><option value={1}>Archived</option>
      </select>}
      <button aria-label="Refresh class records" onClick={retry}><RefreshCw/></button>
    </div>
    {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}{loading}
    {data&&(!data.total?<p className="empty">{q||archived?'No matching records.':roster?'No students are enrolled in this section.':'Create a '+singular[tab]+' to get started.'}</p>:<>
      {roster?<Roster list={data as List<Student>} reports={tab==='reports'}/>:
        (data as List<Item>).rows.map(item=>{
          const sheet=isSheet(tab);
          const action=(a:Action)=><button onClick={()=>edit(a,item)}>{actionLabels[a]}</button>;
          return <Card key={item.id} item={item} open={open}>
            {archived?<>{action('restore')}{!item.published&&!item.recorded?action('delete'):null}</>:<>
              {tab==='assignments'&&item.published===1&&<button className="solid" onClick={()=>{reviewTask(item);lock(true)}}>Submissions</button>}
              {sheet&&<button className="solid" onClick={()=>{setSheet(item.id);lock(true)}}>{item.published?'Review & correct':'Enter '+types[tab].toLowerCase()}</button>}
              {!item.published&&action('publish')}
              {(!item.published||!sheet)&&action('edit')}
              {action('archive')}
            </>}
          </Card>
        })}
      <Pages page={page} total={data.total} change={go}/>
    </>)}
  </>
}
export default function Faculty({open}:Props){
  const {data,loading,retry}=useData<{sections:Section[];labs:Lab[]}>('faculty/sections');
  const [id,select]=useState(0);
  const [tab,switchTab]=useState<Tab>('students');
  const [locked,lock]=useState(false);
  const active=data?.sections.find(s=>s.id===id)??data?.sections[0];
  if(!data)return loading;
  if(!active)return <section className="admin-board teaching"><h3>My classes</h3>
    <p className="empty">No sections are assigned to this login. An administrator can link your faculty profile and assign it to a section in Operations.</p>
    <button onClick={retry}><RefreshCw/>Check assignments</button></section>;
  return <section className="admin-board teaching">
    <div className="class-banner">
      <div><small><GraduationCap size={18}/> {active.term} · {active.starts} – {active.ends}</small>
        <h3>{active.course}</h3><span>{active.size} enrolled · Times in IST</span>
      </div>
      <label>Teaching section<select disabled={locked} value={active.id} onChange={e=>select(Number(e.target.value))}>
        {data.sections.map(s=><option key={s.id} value={s.id}>{s.courseCode} / {s.code} · {s.term}</option>)}
      </select></label>
    </div>
    <div className="class-tabs">{(Object.keys(tabs) as Tab[]).map(key=>{
      const Icon=icons[key];
      return <button disabled={locked} aria-pressed={key===tab} key={key} onClick={()=>switchTab(key)}><Icon/>{tabs[key]}</button>
    })}</div>
    <ClassPanel key={active.id+'-'+tab} section={active} tab={tab} labs={data.labs} open={open} lock={lock}/>
  </section>
}
export function Updates({open}:Props){
  const [kind,setKind]=useState('');
  const [page,go]=useState(1);
  const [q,search]=useState('');
  const {data,loading,retry}=useData<List<Item>>('class-updates?'+new URLSearchParams({kind,q,page:String(page)}),q?200:0);
  return <section className="admin-board teaching">
    <h3>Class updates</h3><p>Published items from your enrolled sections · Times in IST</p>
    <div className="admin-tools">
      <input type="search" aria-label="Search class updates" placeholder="Find a course or title" value={q} maxLength={100} onChange={e=>{search(e.target.value);go(1)}}/>
      <select aria-label="Category" value={kind} onChange={e=>{setKind(e.target.value);go(1)}}><option value="">All updates</option>
        {Object.entries(types).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select>
      <button aria-label="Refresh updates" onClick={retry}><RefreshCw/></button>
    </div>
    {loading}{data&&(!data.total?<p className="empty">{q||kind?'No matching updates.':'No published updates. Your student profile must be linked to an enrolled account.'}</p>:<>
      {data.rows.map(item=><Card key={item.id} item={item} open={open} student/>)}
      <Pages page={page} total={data.total} change={go}/>
    </>)}
  </section>
}
