import {useEffect,useRef,useState} from 'react';
import {Sparkles,ArrowUpRight,BookOpen,Check,ChevronLeft,ChevronRight,FileText,Library,MapPin,RefreshCw,Send,Trash2,Upload,X} from 'lucide-react';
import {api,useData} from './Advanced';
import './knowledge.css';

type Source={id:number;name:string;page:number;authority:string;method:string;label:string;excerpt:string};
type Reply={answer:string;mode:'local'|'rule'|'conflict'|'refused'|'unavailable'|'excerpt';reason?:'check'|'busy'|'offline';question:string;sources:Source[];message:string};
type Extract=Source & {content:string;total:number};
type Settings={category:string;audience:string;authority:string};
type DocumentRow=Settings & {id:number;version:number;name:string;title:string;active:number|null;activeName:string;
  activeTotal:number;created:number;status:string;error:string;progress:number;total:number;ocr:number;empty:number;bytes:number};

function Preview({edition,initial,close,excerpt}:{edition:number;initial:number;close:()=>void;excerpt?:string}){
  const [page,set]=useState(initial);
  const {value:d,status}=useData<Extract>('knowledge/pages/'+edition+'/'+page);
  const box=useRef<HTMLDivElement>(null);
  useEffect(()=>{box.current?.focus({preventScroll:true})},[]);
  const match=d&&excerpt?d.content.replace(/\s+/g,' ').indexOf(excerpt):-1;
  const content=match>=0?d!.content.replace(/\s+/g,' '):d?.content;
  const snippet=useRef<HTMLElement>(null);
  useEffect(()=>{if(snippet.current)snippet.current.scrollIntoView({block:'nearest'})},[d]);
  return <div className="kb-preview" tabIndex={-1} ref={box}>
    <div className="line5"><b>PDF page {page} {d&&'of '+d.total+' · '+d.method}</b>
      <button onClick={close} aria-label="Close page preview"><X size={16}/></button></div>
    {status}
    {d&&<><div className="kb-text">{!content?'No readable text on this page.':match<0?content:
      <>{content.slice(0,match)}<mark ref={snippet}>{excerpt}</mark>{content.slice(match+excerpt!.length)}</>}</div>
    <form className="flex5" onSubmit={e=>{e.preventDefault();set(Number(new FormData(e.currentTarget).get('page')))}} key={page}>
      <button type="button" aria-label="Previous page" disabled={page===1} onClick={()=>set(page-1)}><ChevronLeft size={16}/></button>
      <input name="page" aria-label="Page number" type="number" required min="1" max={d.total} defaultValue={page}/>
      <button>Go</button>
      <button type="button" aria-label="Next page" disabled={page===d.total} onClick={()=>set(page+1)}><ChevronRight size={16}/></button>
    </form></>}
  </div>;
}
function Response({reply:h}:{reply:Reply}){
  const [open,view]=useState<number|null>(null);
  const current=open===null?null:h.sources[open];
  const tags=[...new Set(h.sources.map(s=>s.label).filter(Boolean))];
  const fallback=h.reason==='check'?'I couldn’t verify a simpler answer.':h.reason==='busy'?'The local model is busy.':'The local model is unavailable.';
  return <div className="kb-turn">
    <div className="kb-question">{h.question}</div>
    <article className="kb-reply">
      <div className="kb-byline"><Sparkles size={16}/>{h.mode==='local'?'Llama 3.2 · On this device':h.mode==='rule'?'Document summary':h.mode==='excerpt'?'Source text':'College knowledge'}
        {tags.length>0&&<span>{tags.join(' · ')}</span>}
      </div>
      {h.answer&&<div className="kb-answer">{h.answer}</div>}
      {h.mode==='excerpt'&&<><p>{fallback} Here’s what the source says.</p>
        {h.sources.map(s=><blockquote key={s.id+'-'+s.page}>{s.excerpt}</blockquote>)}</>}
      {h.message&&<p className="kb-note">{h.message}</p>}
      {!!h.sources.length&&<div className="kb-cite">
        <div className="kb-kicker">{h.sources.length===1?'Source':'Sources'}</div>
        {h.sources.map((s,i)=><button key={s.id+'-'+s.page} aria-expanded={open===i} onClick={()=>view(open===i?null:i)}>
          <FileText size={15}/><span>{s.name}</span><strong>{s.label&&s.label+' · '}p. {s.page}</strong></button>)}
        <small>{h.sources[0].authority==='Summary'?'Institutional summary':'Primary document'}{h.sources.some(s=>s.method==='OCR')&&' · OCR, check the original'}</small>
        {current&&<Preview key={open} edition={current.id} initial={current.page} excerpt={current.excerpt} close={()=>view(null)}/>}
      </div>}
    </article>
  </div>;
}
const prompts=['What is the R23 attendance requirement?','When was PBR VITS founded?','What does the library offer?','Who is the CSE HOD?'];
export function Knowledge({signed,login,children}:{signed:boolean;login:()=>void;children:React.ReactNode}){
  const [campus,switchTo]=useState(!signed),[history,set]=useState<Reply[]>([]);
  const [asking,askText]=useState(''),[q,change]=useState(''),[error,fail]=useState(''),[busy,wait]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  async function ask(question:string){
    if(busy||question.trim().length<2)return;
    const c=pending.current=new AbortController();
    askText(question);wait(true);fail('');
    try{
      const recent=history.filter(h=>h.sources.length).slice(0,4).reverse().map(h=>h.question);
      const answer=await api<Reply>('knowledge/ask',{question,history:recent},c.signal);
      if(c.signal.aborted)return;
      set(prev=>[{...answer,question},...prev].slice(0,8));change('');
      requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));
    }catch(e){if(!c.signal.aborted)fail((e as Error).message)}
    finally{wait(false)}
  }
  return <div className="kb">
    <div className="kb-modes">
      <button aria-pressed={!campus} onClick={()=>switchTo(false)}><BookOpen size={16}/>College knowledge</button>
      <button aria-pressed={campus} onClick={()=>switchTo(true)}><MapPin size={16}/>Campus lookup</button>
    </div>
    {campus?children:!signed?<div className="none5"><Library size={25}/><h2>Sign in to ask about college documents</h2>
      <p>Document access follows your college account.</p><button className="accent5" onClick={login}>Sign in</button></div>:
    <>
      {!history.length&&!busy?<div className="kb-intro"><div><Library size={25}/></div><div className="kb-kicker">PBR VITS · Kavali</div>
        <h2>College knowledge assistant</h2><p>Get a simple answer, ask a follow-up or open the exact PDF page to check a detail.</p>
      </div>:<div className="line5"><b>College knowledge</b><button disabled={busy} onClick={()=>{set([]);change('');fail('')}}>New conversation</button></div>}
      <form className="kb-compose" onSubmit={e=>{e.preventDefault();ask(q)}}>
        <input ref={input} aria-label="College question" disabled={busy} required minLength={2} maxLength={360} value={q} onChange={e=>change(e.target.value)}
          placeholder={history.length?'Ask a follow-up…':'Ask a question about PBR VITS…'}/>
        <button className="accent5" aria-label="Search documents" disabled={busy||q.trim().length<2}><Send size={18}/></button>
      </form>
      {!history.length&&!busy&&<div className="kb-prompts">{prompts.map(x=><button key={x} disabled={busy} onClick={()=>ask(x)}>{x}<ArrowUpRight size={15}/></button>)}</div>}
      <div aria-live="polite">
        {busy&&<><div className="kb-question">{asking}</div><div className="kb-thinking" role="status">
          <Sparkles size={18}/>Checking the documents and writing your answer…<button onClick={()=>pending.current?.abort()}>Stop</button>
        </div></>}{error&&<p role="alert">{error}</p>}
        {history.map((h,i)=><Response key={history.length-i+'-'+h.question} reply={h}/>)}
      </div>
      <p className="kb-hint">Local AI can make mistakes. Check the cited page for important rules.</p>
    </>}
  </div>;
}

const defaults:Settings={category:'Academic regulations',audience:'Admin',authority:'Primary'};
const categories=['Academic regulations','Institutional overview','Academic calendar','Examinations','Admissions','Library','Faculty guidelines','Student handbook','Facilities','Administration'];
function Fields({value:v,change}:{value:Settings;change:(s:Settings)=>void}){
  return <div className="kb-fields">
    <label>Category<input list="kb-categories" required minLength={2} maxLength={64} value={v.category} onChange={e=>change({...v,category:e.target.value})}/></label>
    <label>Source type<select value={v.authority} onChange={e=>change({...v,authority:e.target.value,audience:e.target.value==='External'?'Admin':v.audience})}>
      <option value="Primary">Primary document</option><option value="Summary">Summary</option><option value="External">Outside reference</option>
    </select></label>
    <label>Visible to<select value={v.audience} disabled={v.authority==='External'} onChange={e=>change({...v,audience:e.target.value})}>
      <option value="Admin">Admins only</option><option value="Members">All members</option><option value="Student">Students + admins</option><option value="Faculty">Faculty + admins</option>
    </select></label>
  </div>;
}
async function sendFile(file:File,meta:object){
  if(file.size>16*1024*1024||!file.name.toLowerCase().endsWith('.pdf'))throw Error('Choose a PDF up to 16 MB.');
  const data=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(Error('Could not read this file.'));
    reader.readAsDataURL(file);
  });
  await api('knowledge/upload',{...meta,name:file.name,data});
}
const processing=(d:DocumentRow)=>d.status==='Queued'||d.status==='Processing';
function DocumentCard({d,refresh}:{d:DocumentRow;refresh:()=>void}){
  const [v,set]=useState<Settings>({category:d.category,audience:d.audience,authority:d.authority});
  const [open,toggle]=useState(false),[preview,view]=useState(false),[confirm,remove]=useState(false);
  const [busy,wait]=useState(false),[error,fail]=useState('');
  async function action(kind:string,file?:File){
    fail('');wait(true);
    try{
      if(file)await sendFile(file,{id:d.id,version:d.version});
      else await api('knowledge/'+d.id+'/'+kind,{version:d.version,...v});
      refresh();
    }catch(e){fail((e as Error).message)}
    finally{wait(false)}
  }
  return <article className="kb-card">
    <div className="kb-file"><div><b>{d.name}</b>
      <p>{d.category} · {d.authority} · {d.audience==='Members'?'All members':d.audience==='Admin'?'Admins only':d.audience+' + admins'}</p></div>
      <span data-status={d.status}>{d.status}</span></div>
    {processing(d)&&<progress max={d.total||1} value={d.total?d.progress:undefined} aria-label="Pages processed"/>}
    <small>{d.progress}/{d.total||'…'} pages · {d.ocr} OCR · {d.empty} blank · {(d.bytes/1048576).toFixed(2)} MB · {new Date(d.created).toLocaleDateString()}</small>
    {d.error&&<p role="alert">{d.error}</p>}
    {d.active&&d.status!=='Ready'&&<p>Still serving {d.activeName}</p>}
    {d.authority==='External'&&<p>Excluded from college answers. Admin preview only.</p>}
    <div className="flex5">
      {d.active&&<button onClick={()=>view(!preview)} aria-expanded={preview}><FileText size={15}/>{preview?'Hide text':'Preview'}</button>}
      <button onClick={()=>toggle(!open)} aria-expanded={open}>{open?'Close settings':'Manage'}</button>
    </div>
    {preview&&d.active&&<Preview edition={d.active} initial={1} close={()=>view(false)}/>}
    {open&&<div className="kb-edit">
      {d.title&&<p>PDF title · {d.title}</p>}
      <form onSubmit={e=>{e.preventDefault();action('settings')}}>
        <Fields value={v} change={set}/>
        <button disabled={busy||processing(d)} className="accent5"><Check size={15}/>Save access &amp; category</button>
      </form>
      <p>Replacing the file with different content resets sharing to admins. Review the new text before sharing.</p>
      <label>Replace PDF<input type="file" accept=".pdf,application/pdf" disabled={busy||processing(d)} onChange={e=>{const f=e.target.files?.[0];if(f)action('upload',f);e.target.value=''}}/></label>
      <div className="flex5">
        <button onClick={()=>action('reprocess')} disabled={busy||processing(d)}><RefreshCw size={15}/>Reprocess</button>
        {confirm?<><button className="kb-remove" disabled={busy} onClick={()=>action('remove')}>Delete PDF and index</button><button onClick={()=>remove(false)}>Cancel</button></>:
          <button className="kb-remove" disabled={busy} onClick={()=>remove(true)}><Trash2 size={15}/>Remove</button>}
      </div>
      {error&&<p role="alert">{error}</p>}
    </div>}
  </article>;
}
export function Documents(){
  const {value,status,refresh}=useData<{documents:DocumentRow[]}>('knowledge/documents');
  const [v,set]=useState(defaults),[search,filter]=useState(''),[count,more]=useState(10);
  const [message,say]=useState(''),[busy,wait]=useState(false),[error,fail]=useState('');
  const rows=value?.documents||[];
  const pending=rows.filter(processing).length;
  useEffect(()=>{if(pending){const id=setTimeout(refresh,1300);return ()=>clearTimeout(id)}},[value,pending]);
  async function upload(form:HTMLFormElement){
    const files=Array.from(form.querySelector<HTMLInputElement>('input[type=file]')!.files||[]);
    wait(true);fail('');let ok=0;
    const errors:string[]=[];
    for(const f of files){
      say('Uploading '+f.name);
      try{await sendFile(f,v);ok++}catch(e){errors.push(f.name+' · '+(e as Error).message)}
    }
    wait(false);fail(errors.join(' / '));say(ok?ok+' added to the processing queue.':'');
    form.querySelector<HTMLInputElement>('input[type=file]')!.value='';refresh();
  }
  const visible=rows.filter(d=>[d.name,d.category,d.audience,d.authority,d.status].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="kb">
    <div className="line5"><h2>Knowledge library</h2><button onClick={refresh}><RefreshCw size={15}/>Refresh</button></div>
    <p>{rows.length} documents · {pending} processing · {rows.filter(d=>d.status==='Error').length} errors</p>
    <datalist id="kb-categories">{categories.map(c=><option key={c}>{c}</option>)}</datalist>
    <details><summary>Upload PDFs</summary>
      <p>Up to 16 MB and 400 pages per file. Scanned pages use English OCR. Only verified college documents should be marked primary. Summaries are for background. Outside references stay out of answers.</p>
      <form onSubmit={e=>{e.preventDefault();upload(e.currentTarget)}}>
        <Fields value={v} change={set}/>
        <div className="flex5"><input aria-label="Select PDF files" type="file" multiple required accept=".pdf,application/pdf" disabled={busy}/>
        <button className="accent5" disabled={busy}><Upload size={16}/>Upload</button></div>
      </form>
    </details>
    <p role="status">{message}</p>{error&&<p role="alert">{error}</p>}
    <input className="kb-filter" aria-label="Search library" placeholder="Filter by file, category, role or status…" value={search} onChange={e=>{filter(e.target.value);more(10)}}/>
    {status}
    {visible.slice(0,count).map(d=><DocumentCard key={d.id+'-'+d.version} d={d} refresh={refresh}/>)}
    {value&&!visible.length&&<div className="none5">{search?'No documents match this filter.':'Upload a PDF to start the library.'}</div>}
    {visible.length>count&&<button onClick={()=>more(count+10)}>Show more documents</button>}
  </div>;
}
