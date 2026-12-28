import {useState} from 'react';
import {ArrowLeft,Plus} from 'lucide-react';
import {displayTime,request,useData} from './TeachingTools';
import {useList,useWrite} from './StudentTools';

type Ticket={id:number;subject:string;name?:string;email?:string;category:string;status:string;version:number;changed:number};
type Thread=Ticket&{history:{id:number;message:string;sender:string;status:string;changed:number}[]};
const states=['Open','In progress','Resolved','Withdrawn'];
function Conversation({id,admin,back}:{id:number;admin:boolean;back:()=>void}){
  const {data,loading,retry}=useData<Thread>('complaints/'+id);
  const {send,busy,status}=useWrite();
  const closed=data&&['Resolved','Withdrawn'].includes(data.status);
  return <>
    <button onClick={back} disabled={busy}><ArrowLeft/>All complaints</button>
    {loading}
    {data&&<>
      <div className="student-bar"><h3>#{data.id} · {data.subject}</h3><b>{data.status}</b></div>
      {admin&&<p>{data.name} · {data.email}</p>}
      {data.history.map(r=><article className="student-record" key={r.id}>
        <small>{r.sender} · {r.status} · {displayTime(r.changed*1000)} IST</small><p className="student-copy">{r.message}</p>
      </article>)}
      {!(admin&&closed)&&<form className="student-form" key={data.version} onSubmit={e=>{
        e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        send(async()=>{await request('complaints/'+id,{...body,version:data.version});retry()},'Update recorded.')
      }}>
        <label>Action<select required name="status">
          {admin?<><option>In progress</option><option>Resolved</option></>:closed?<option value="Open">Reopen</option>:
            <><option value={data.status}>Reply</option><option value="Withdrawn">Withdraw complaint</option></>}
        </select></label>
        <label>Message<textarea name="message" minLength={2} maxLength={2000} required rows={3}/></label>
        <button className="solid" disabled={busy}>Send update</button>
      </form>}
    </>}{status}
  </>
}
export default function Complaints({admin=false}:{admin?:boolean}){
  const [state,setState]=useState('');
  const [id,view]=useState<number>();
  const [newTicket,compose]=useState(false);
  const list=useList<Ticket>('complaints',{status:state},'Find complaint or reference');
  const {send,busy,status}=useWrite();
  return <section className="admin-board student-area">
    {id?<Conversation id={id} admin={admin} back={()=>{view(undefined);list.retry()}}/>:
      newTicket?<form className="student-form" onSubmit={e=>{
        e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        send(async()=>{
          const created=await (await request('complaints',body)).json();
          compose(false);view(created.id);setState('');list.reset();
        })
      }}>
        <h3>File a complaint</h3><p>Only you and campus administrators can read this conversation.</p>
        <label>Category<select name="category">{['Academics','Library','Laboratories','Facilities','Other'].map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Subject<input required name="subject" minLength={3} maxLength={120}/></label>
        <label>What happened?<textarea name="message" minLength={2} maxLength={2000} required rows={5}/></label>
        {status}<div><button disabled={busy} type="button" onClick={()=>compose(false)}>Cancel</button>
          <button disabled={busy} className="solid">Submit complaint</button></div>
      </form>:<>
        <div className="student-bar"><h3>{admin?'Complaint inbox':'My complaints'}</h3>
          {!admin&&<button className="solid" onClick={()=>compose(true)}><Plus/>New complaint</button>}</div>
        <div className="admin-tools"><select value={state} aria-label="Complaint status" onChange={e=>{setState(e.target.value);list.reset()}}>
          <option value="">All statuses</option>{states.map(s=><option key={s}>{s}</option>)}</select>{list.tools}
        </div>
        {list.feedback}
        {list.data?.rows.map(t=><article key={t.id} className="student-record">
          <small>#{t.id} · {t.category} · {displayTime(t.changed*1000)} IST</small>
          <h4>{t.subject}</h4>
          <div className="student-bar"><span>{t.status}{admin?' · '+t.name:''}</span><button onClick={()=>view(t.id)}>View history</button></div>
        </article>)}{list.pages}
      </>}
  </section>
}
