import {createContext,useContext,useEffect,useMemo,useState} from 'react';
import type {InteriorRoomId} from '../types/campus';

export type Entry={
  building_id?:number;floor_id?:number;room_id?:number;
  library?:string;registry?:string;model_key:string;building:string;site:string;level:number|null;floor:string|null;floor_code:string|null;
  room_key:InteriorRoomId|null;room_code:string|null;room:string|null;capacity:number|null;
  lab:string|null;lab_code:string|null;stations:number|null;course:string|null;course_code:string|null;department:string|null
};
export type Facility={id:number;name:string;state:string;version:number;building_id:number|null;floor_id:number|null;room_id:number|null;model_key:string;level:number|null;room_code:string|null};
export type Asset={id:number;model_key:string;room_key:string|null;level:number;url:string;label:string;kind:string;source:string;captured:string|null;verification:string};
type Manifest={member:boolean;admin:boolean;rows:Entry[];features:{model_key:string;description:string}[];assets:Asset[];amenities:Facility[]};
type Indexed=Entry & {terms:string[]};
const empty=new Map<string,Indexed[]>();
export const words=(s:string)=>s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function useDirectory(account?:number,paused=false){
  const [data,setData]=useState<{owner:number;directory:Manifest}>();
  const [error,setError]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(paused)return;
    let ctrl:AbortController;
    async function load(){
      ctrl?.abort();
      const current=ctrl=new AbortController();
      try{
        const res=await fetch('/api/twin',{signal:current.signal,cache:'no-store'});
        if(!res.ok)throw Error();
        const directory:Manifest=await res.json();
        if(current.signal.aborted)return;
        if(directory.member!==!!account)throw Error();
        setError(false);setData({owner:account??0,directory});
      }catch{
        if(!current.signal.aborted){setData(undefined);setError(true)}
      }
    }
    load();
    const check=()=>{if(!document.hidden)load()};
    const timer=window.setInterval(check,60000);
    window.addEventListener('focus',check);
    return ()=>{ctrl?.abort();clearInterval(timer);window.removeEventListener('focus',check)}
  },[account,paused,revision]);
  return useMemo(()=>{
    const sites=new Map<string,Indexed[]>();
    const directory=data?.owner===(account??0)?data.directory:undefined;
    const features=new Map(directory?.features.map(f=>[f.model_key,f.description]));
    const facilities=directory?.amenities??[];
    const byPlace=new Map<string,string[]>();
    for(const a of facilities){
      const key=a.room_id?'r'+a.room_id:a.floor_id?'f'+a.floor_id:'b'+a.building_id;
      if(!byPlace.has(key))byPlace.set(key,[]);
      byPlace.get(key)!.push(a.name);
    }
    const unmapped:Indexed[]=[];
    for(const r of directory?.rows??[]){
      const terms=words([r.site,r.building,features.get(r.model_key),r.library,r.floor,r.floor_code,r.room,r.room_code,r.lab,r.lab_code,r.course,r.course_code,r.department,
        ...(byPlace.get('r'+r.room_id)??[]),...(byPlace.get('f'+r.floor_id)??[]),...(byPlace.get('b'+r.building_id)??[])].join(' '));
      if(!r.model_key){unmapped.push({...r,terms});continue}
      if(!sites.has(r.model_key))sites.set(r.model_key,[]);
      sites.get(r.model_key)!.push({...r,terms});
    }
    return {sites,features,facilities,assets:directory?.assets??[],admin:!!directory?.admin,member:!!directory?.member,unmapped,error,loading:!paused&&!error&&!directory,retry:()=>{setError(false);setRevision(r=>r+1)}};
  },[data,error,account,paused]);
}
export const DirectoryContext=createContext<ReturnType<typeof useDirectory>>({sites:empty,features:new Map(),assets:[],facilities:[],admin:false,member:false,unmapped:[],error:false,loading:false,retry:()=>{}});
export function DirectoryStatus(){
  const {error,loading,retry}=useContext(DirectoryContext);
  if(error)return <p role="alert">Campus records unavailable. <button onClick={retry}>Retry</button></p>
  return loading?<p role="status">Loading campus records…</p>:null;
}