import {useState} from 'react';
import {RefreshCw,Download} from 'lucide-react';
import {Pages,useData,request} from './TeachingTools';
import './admin.css';
import './student.css';
export type PageData<T>={total:number;rows:T[]};
export function useList<T>(path:string,filters:Record<string,string>,placeholder:string,exportable=false){
  const [page,go]=useState(1);
  const [q,search]=useState('');
  const {send,busy,status}=useWrite();
  const url=path+'?'+new URLSearchParams({...filters,page:String(page),q});
  const {data,loading,retry}=useData<PageData<T>>(url,q?180:0);
  async function download(){
    const blob=await (await request(url+'&export=csv')).blob();
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download='my-results.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const tools=<>
    <input type="search" placeholder={placeholder} aria-label={placeholder} value={q} maxLength={100} onChange={e=>{search(e.target.value);go(1)}}/>
    <button aria-label="Refresh list" onClick={retry}><RefreshCw/></button>
    {exportable&&<button disabled={busy||!data?.total} onClick={()=>send(download)}><Download/>CSV</button>}
  </>;
  const feedback=<>{status}{loading}{data&&!data.total&&<p className="empty">{q?'No matching records.':'No records in this view.'}</p>}</>;
  const pages=data&&(data.total>10||page>1)?<Pages page={page} total={data.total} change={go}/>:null;
  return {data,tools,feedback,pages,retry,reset:()=>go(1)};
}
export function useWrite(){
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const [notice,notify]=useState('');
  async function send(task:()=>Promise<void>,success=''){
    if(busy)return;
    fail('');notify('');setBusy(true);
    try{await task();notify(success)}catch(e:any){fail(e.message||'Unable to save. Please retry.')}finally{setBusy(false)}
  }
  const status=error?<p role="alert">{error}</p>:notice?<p role="status">{notice}</p>:null;
  return {send,busy,status};
}
