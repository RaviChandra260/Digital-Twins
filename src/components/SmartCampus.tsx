import React,{useState,useEffect,useCallback,useContext,useRef} from 'react';
import type {Account} from './Portal';
import type {Target} from './CatalogFields';

type Notice={id:number;kind:string;building:string;model_key:string|null;message:string;opened:number;closed?:number;acknowledged:number;receipts:number};
type Room=Target&{id:number;code:string;name:string;capacity:number;building:string;laboratory:string|null;library:string|null;starts:number|null;ends:number;seats:number;booked:number;status:string};
export type Reading={measured:number;received:number;unit:string;value:number;quality:string};
type Sensor=Reading&{id:number;name:string;version:number;metric:string;source:string;model_key:string|null;building:string};
export type Snapshot={role:Account['role']|null;now:number;rooms:Room[];counts:Record<string,number>;history:Notice[];events:Notice[];sensors:Sensor[];sites:{id:number;name:string}[]};
type Store={data?:Snapshot;error:string;refresh:()=>void;submit:(path:string,values:object)=>Promise<void>;busy:boolean;result:string};
const Context=React.createContext<Store|null>(null);
export const useCampus=()=>useContext(Context)!;
export const localTime=(n:number)=>new Date(n).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST';
export function jump(id:string){
  const node=document.getElementById(id);
  node?.focus({preventScroll:true});
  node?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}

export async function request<T>(path:string,body?:object,signal?:AbortSignal):Promise<T>{
  const res=await fetch('/api/smart'+path,{cache:'no-store',signal,...body&&{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}});
  if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('Operations service unavailable.');
  const json=await res.json();
  if(!res.ok)throw Error(json.error||'Request failed.');
  return json;
}
export function CampusProvider({user,portal,children}:{user:Account|null;portal:boolean;children:React.ReactNode}){
  const owner=(user?.id??0)+'-'+user?.role;
  const [snapshot,set]=useState<{owner:string;data:Snapshot}>();
  const [error,fail]=useState(''),[result,notify]=useState(''),[busy,saving]=useState(false);
  const current=useRef<AbortController|null>(null);
  const refresh=useCallback(async()=>{
    current.current?.abort();
    const controller=new AbortController();
    current.current=controller;
    try{
      const data=await request<Snapshot>('',undefined,controller.signal);
      if(controller.signal.aborted)return;
      if(data.role!==(user?.role??null)){set(undefined);fail('Session changed. Reopen your portal.');return}
      set({owner,data});fail('');
    }catch(e){if(!controller.signal.aborted){set(undefined);fail((e as Error).message)}}
  },[owner,user?.role]);
  useEffect(()=>{
    notify('');
    if(portal)return;
    refresh();
    const check=()=>{if(!document.hidden)refresh()};
    const id=window.setInterval(check,30000);
    document.addEventListener('visibilitychange',check);
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',check);current.current?.abort()};
  },[refresh,portal]);
  async function submit(path:string,values:object){
    saving(true);notify('');
    try{
      await request('/'+path,values);
      notify(({open:'Notice saved.',resolve:'Resolved.',samples:'Reading recorded.',acknowledge:'Acknowledged.'} as Record<string,string>)[path]);
      await refresh();
    }catch(e){notify((e as Error).message);throw e}
    finally{saving(false)}
  }
  return <Context.Provider value={{data:snapshot?.owner===owner?snapshot.data:undefined,error,refresh,submit,busy,result}}>{children}</Context.Provider>;
}

export function AlertStrip(){
  const {data}=useCampus();
  const urgent=data?.events.filter(e=>e.kind==='Emergency'||e.kind==='Closure');
  if(!urgent?.length)return null;
  const first=urgent[0];
  return <button className="notice-strip" onClick={()=>jump('operations')}><b>{first.kind} · {first.building}</b><span>{first.message}</span><strong>View all ({urgent.length}) →</strong></button>;
}

