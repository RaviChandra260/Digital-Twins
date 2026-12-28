import {useState} from 'react';
import {ArrowLeft,Paperclip,Send} from 'lucide-react';
import {request,displayTime,Pages,useData} from './TeachingTools';
import {useList,useWrite,type PageData} from './StudentTools';

type Task={id:number;course:string;section:string;term:string;title:string;details:string;starts:number;version:number;revisions:number};
type Revision={id:number;name:string;code:string;answer:string;submitted:number;revision:number;filename:string|null;bytes:number;feedback?:string;feedbackVersion:number};
type History=PageData<Revision>&{version:number;deadline:number};

async function encode(file:File){
  if(!file.name)return null;
  if(!file.size||file.size>2097152)throw Error('Choose a non-empty file up to 2 MiB.');
  return new Promise<{name:string;data:string}>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('Unable to read the selected file.'));
    reader.onload=()=>resolve({name:file.name,data:String(reader.result).split(',')[1]});
    reader.readAsDataURL(file);
  })
}
function RevisionCard({row,faculty,reload}:{row:Revision;faculty:boolean;reload:()=>void}){
  const {busy,status,send}=useWrite();
  return <article className="student-record">
    <small>Revision {row.revision} · {displayTime(row.submitted*1000)} IST</small>
    {faculty&&<h4>{row.name} · {row.code}</h4>}
    {row.answer&&<p className="student-copy">{row.answer}</p>}
    {row.filename&&<a className="file-link" href={'/api/coursework/files/'+row.id} download><Paperclip size={15}/>{row.filename} · {Math.ceil(row.bytes/1024)} KB</a>}
    {row.feedback&&<div className="student-note"><strong>Faculty feedback</strong><p className="student-copy">{row.feedback}</p></div>}
    {faculty&&<details><summary>{row.feedback?'Edit feedback':'Give feedback'}</summary>
      <form onSubmit={e=>{
        e.preventDefault();const message=new FormData(e.currentTarget).get('message');
        send(async()=>{await request('coursework/'+row.id+'/feedback',{message,version:row.feedbackVersion});reload()})
      }}><label>Visible to this student<textarea name="message" minLength={2} maxLength={1600} required defaultValue={row.feedback}/></label>
        {status}<button className="solid" disabled={busy}>Save feedback</button>
      </form></details>}
  </article>
}
export function FacultySubmissions({id,title,close}:{id:number;title:string;close:()=>void}){
  const list=useList<Revision>('coursework/'+id,{},'Find student or roll number');
  return <div className="student-area">
    <div className="student-bar"><button onClick={close}><ArrowLeft/>Back to assignments</button><h3>{title}</h3></div>
    <p>Submissions and revisions · Most recent first</p>
    <div className="admin-tools">{list.tools}</div>{list.feedback}
    {list.data?.rows.map(r=><RevisionCard key={r.id} faculty row={r} reload={list.retry}/>)}{list.pages}
  </div>
}
function Submission({task,back}:{task:Task;back:()=>void}){
  const [page,go]=useState(1);
  const {data,loading,retry}=useData<History>('coursework/'+task.id+'?page='+page);
  const {send,status,busy}=useWrite();
  const open=data&&data.deadline>Date.now();
  return <>
    <div className="student-bar"><button disabled={busy} onClick={back}><ArrowLeft/>Assignments</button><strong>{task.course} · {task.section}</strong></div>
    <h3>{task.title}</h3>
    <p className="student-copy">{task.details}</p>
    <p>Due {displayTime(task.starts)} IST</p>
    {loading}{status}
    {data&&data.version!==task.version?<p role="alert">The assignment changed. Return to the list and reopen it.</p>:data&&<>
      {open&&page===1?<form className="student-form" onSubmit={e=>{
        e.preventDefault();
        const form=new FormData(e.currentTarget);
        send(async()=>{
          const file=await encode(form.get('file') as File);
          await request('coursework/'+task.id,{answer:form.get('answer'),file,previous:data.total,version:data.version});
          retry();
        },'Submission received. Your revision history is below.');
      }}>
        <label>Written answer<textarea name="answer" maxLength={6000} rows={4} placeholder="Enter your answer or attach a file"/></label>
        <label>Attachment · PDF, TXT, PNG or JPEG up to 2 MiB<input name="file" type="file" accept=".pdf,.txt,.png,.jpg,.jpeg"/></label>
        <p>Each revision is a complete submission. Previous versions stay available to you and the assigned instructor.</p>
        <button disabled={busy} className="solid"><Send/>{busy?'Submitting…':data.total?'Submit revision':'Submit assignment'}</button>
      </form>:!open&&<p className="student-note">The deadline has passed. Submissions are closed.</p>}
      <h4>Revision history · {data.total}</h4>
      {data.rows.map(r=><RevisionCard key={r.id} faculty={false} row={r} reload={retry}/>)}
      {data.total>10&&<Pages total={data.total} page={page} change={go}/>}
    </>}
  </>
}
export function Assignments({initialId}:{initialId?:number}){
  const [state,setState]=useState('all');
  const [task,choose]=useState<Task>();
  const [focus,focusTask]=useState(initialId);
  const list=useList<Task>('student/assignments',focus?{state,id:String(focus)}:{state},'Find an assignment');
  const target=task??(focus?list.data?.rows[0]:undefined);
  if(target)return <Submission task={target} back={()=>{focusTask(undefined);choose(undefined);list.retry()}}/>;
  if(focus)return <><button onClick={()=>focusTask(undefined)}>All assignments</button>{list.feedback}</>;
  return <>
    <div className="student-bar"><h3>Assignments</h3><small>Deadlines in IST</small></div>
    <div className="admin-tools">
      <select value={state} aria-label="Assignment status" onChange={e=>{setState(e.target.value);list.reset()}}>
        <option value="all">All work</option><option value="pending">Pending</option><option value="submitted">Submitted</option><option value="missed">Missed</option>
      </select>{list.tools}
    </div>
    {list.feedback}
    {list.data?.rows.map(t=><article className="student-record" key={t.id}>
      <small>{t.term} · {t.course} / {t.section}</small><h4>{t.title}</h4>
      <p>Due {displayTime(t.starts)} IST</p>
      <div className="student-bar"><b>{t.revisions?'Submitted · v'+t.revisions:t.starts<=Date.now()?'Missed':'Pending'}</b>
        <button onClick={()=>choose(t)}>{t.revisions?'View submissions':t.starts>Date.now()?'Open assignment':'View details'}</button></div>
    </article>)}{list.pages}
  </>
}
