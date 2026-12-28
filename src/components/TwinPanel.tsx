import React,{useState,useContext,useEffect,useRef} from 'react';
import {ChevronLeft,ChevronRight,Images,X,MapPin,Box,Layers,Plus} from 'lucide-react';
import {DirectoryContext,type Entry,type Facility,type Asset} from './CampusDirectory';
import {useCampus,localTime} from './SmartCampus';
import type {BuildingInfo,InteriorRoomId} from '../types/campus';
import {SOUTH_EAST_WING_ROOMS} from '../data/campusData';
import {FIRST_FLOOR} from '../data/firstFloor';
import './twin.css';

function Picture({asset}:{asset:Asset}){
  const [failed,set]=useState(false);
  return failed?<span>Image unavailable</span>:<img src={asset.url} loading="lazy" decoding="async" onError={()=>set(true)} alt={asset.label+' · '+asset.kind}/>;
}
function Gallery({assets,enter}:{assets:Asset[];enter:(key:InteriorRoomId)=>void}){
  const [index,set]=useState<number|null>(null);
  const ref=useRef<HTMLDialogElement>(null);
  const current=index===null?undefined:assets[index];
  useEffect(()=>{
    const dialog=ref.current;
    if(!dialog||!current)return;
    dialog.showModal();
    return ()=>dialog.close();
  },[!!current]);
  if(!assets.length)return <small>No interior references supplied for this level.</small>;
  function move(delta:number){set(i=>((i??0)+delta+assets.length)%assets.length)}
  return <section className="tw-gallery">
    <h4><Images size={15}/> Floor references</h4>
    <div>{assets.map((a,i)=><button key={a.id} onClick={()=>set(i)}><Picture asset={a}/>{a.kind} · {a.label}</button>)}</div>
    {current&&<dialog ref={ref} aria-label="Interior reference" onCancel={()=>set(null)} onKeyDown={e=>{
      if(e.key==='ArrowLeft')move(-1);
      if(e.key==='ArrowRight')move(1);
    }}>
      <header><b>{current.kind} · {current.label}</b><button aria-label="Close reference" onClick={()=>set(null)}><X size={18}/></button></header>
      <Picture key={current.id} asset={current}/>
      <p>{current.source} · {current.verification}{current.kind==='Photo'?' · '+(current.captured||'Capture date unknown'):''}</p>
      <footer><button aria-label="Previous image" onClick={()=>move(-1)}><ChevronLeft size={16}/></button>
        <button onClick={()=>{set(null);enter((current.room_key??'floor_plan') as InteriorRoomId)}}>Open in 3D</button>
        <button aria-label="Next image" onClick={()=>move(1)}><ChevronRight size={16}/></button></footer>
    </dialog>}
  </section>
}

type Scope='building'|'floor'|'room';
function Amenities({scope,id}:{scope:Scope;id?:number}){
  const {facilities,admin,retry}=useContext(DirectoryContext);
  const [edit,set]=useState<Facility|null|undefined>(),[busy,wait]=useState(false),[error,fail]=useState(''),[confirm,ask]=useState(false);
  if(!id)return null;
  const rows=facilities.filter(a=>a[(scope+'_id') as 'room_id'|'building_id'|'floor_id']===id);
  if(!admin&&!rows.length)return null;
  function start(item?:Facility|null){set(item);fail('');ask(false)}
  async function save(action:string,form?:HTMLFormElement){
    wait(true);fail('');
    try{
      const res=await fetch('/api/twin/amenities',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        action,id:edit?.id,version:edit?.version,scope,parent:id,...form&&Object.fromEntries(new FormData(form))
      })});
      const result=await res.json();
      if(!res.ok)throw Error(result.error);
      start();retry();
    }catch(e){fail((e as Error).message)}finally{wait(false)}
  }
  return <section className="tw-services">
    {rows.map(a=><div key={a.id}><span>{a.name} · {a.state}</span>{admin&&<button onClick={()=>start(a)}>Edit</button>}</div>)}
    {admin&&(edit===undefined?<button onClick={()=>start(null)}><Plus size={13}/> Add {scope} facility</button>:
      <form key={edit?.id??0} onSubmit={e=>{e.preventDefault();save(edit?'edit':'create',e.currentTarget)}}>
        <label>Facility name<input name="name" required minLength={2} maxLength={90} defaultValue={edit?.name}/></label>
        <label>Status<select name="state" defaultValue={edit?.state??'Unknown'}>{['Unknown','Available','Restricted','Out of service'].map(s=><option key={s}>{s}</option>)}</select></label>
        <small>Visible to signed-in members</small>
        {error&&<p role="alert">{error}</p>}
        <button disabled={busy}>Save</button>
        <button type="button" disabled={busy} onClick={()=>start()}>Cancel</button>
        {edit&&<button type="button" disabled={busy} onClick={()=>confirm?save('delete'):ask(true)}>{confirm?'Confirm removal':'Remove'}</button>}
      </form>)}
  </section>
}

type Props={building:BuildingInfo;level:number;change:(level:number)=>void;active?:InteriorRoomId|null;roomCode?:string;enter:(id:InteriorRoomId)=>void};
export function TwinPanel({building:b,level,change,active,roomCode,enter}:Props){
  const {sites,features,assets,member,loading,error}=useContext(DirectoryContext);
  const {data}=useCampus();
  const records=sites.get(b.id)??[];
  const inside=['core','academic','annex','workshop'].includes(b.category);
  const base=records[0];
  const modelFloors=inside?Array.from({length:b.floors},(_,i)=>i):[];
  const levels=[...new Set([...modelFloors,...records.flatMap(r=>r.level==null?[]:[r.level])])].sort((a,c)=>a-c);
  const rows=records.filter(r=>r.level===level);
  const floor=rows[0];
  const modeled=b.id==='wing_se'&&(level===0||level===1);
  const plan=level===1?'first_plan':'floor_plan';
  const modelRooms=modeled?(level===1?FIRST_FLOOR:SOUTH_EAST_WING_ROOMS):[];
  const options=new Map<string,Entry>();
  for(const row of rows)if(row.room_code)options.set(row.room_code,row);
  const [manual,pick]=useState<string>();
  useEffect(()=>pick(undefined),[active,level,roomCode]);
  const current=manual??(active?rows.find(r=>r.room_key===active)?.room_code:roomCode);
  const room=current?options.get(current):undefined;
  const choice=modelRooms.find(r=>r.id===active);
  const status=data?.rooms.find(r=>r.id===room?.room_id);
  const references=assets.filter(a=>a.model_key===b.id&&a.level===level);
  const meters=data?.sensors.filter(s=>s.model_key===b.id)??[];
  const notices=data?.events.filter(e=>e.model_key===b.id)??[];
  return <section className="tw-panel">
    <div className="tw-legend"><MapPin size={14}/>{member?(base?'Linked directory':'Model only'):'Public model'} · {base?.site??b.code}</div>
    <p>{features.get(b.id)??b.description}</p>
    <small>Facilities from the campus model</small>
    {notices.map(n=><p className="tw-warning" key={n.id}>{n.kind} · {n.message}</p>)}
    <Amenities scope="building" id={base?.building_id}/>
    {inside?<><h3><Layers size={16}/> Floors <small>{levels.length}</small></h3>
      <div className="tw-choices">{levels.map(l=><button key={l} aria-pressed={l===level} onClick={()=>change(l)}>{l===0?'Ground':'Floor '+l}</button>)}</div>
      <div className="tw-level" key={level}>
        <h4>{floor?.floor??(level?'Floor '+level:'Ground floor')}{floor?.floor_code?' · '+floor.floor_code:''}</h4>
        {modeled&&level===1&&<p className="tw-warning">Proposed layout · Two computer labs with 16 modelled stations each.</p>}
        {!modeled&&<small>{level>=0&&level<b.floors?'Exterior floor highlight · No interior model':'Directory level · No 3D geometry'}</small>}
        {member&&!floor&&!loading&&!error&&<small>No active directory record for this model floor.</small>}
        <Amenities scope="floor" id={floor?.floor_id}/>
        {modeled&&<button className="tw-plan" onClick={()=>{pick(undefined);enter(plan)}}><Box size={15}/>Open 3D floor plan</button>}
        <h4>Rooms &amp; spaces · {options.size}</h4>
        {!options.size&&!loading&&<small>{member?'No rooms registered on this floor.':'No public room details for this floor.'}</small>}
        <div className="tw-choices tw-rooms">{Array.from(options,([code,r])=><button key={code} aria-pressed={room?.room_code===code} title={r.room??code}
          onClick={()=>{pick(code);if(r.room_key)enter(r.room_key)}}>
          {r.room_key?({'hod_office':'HOD','classroom_cr101':'CR-101','classroom_cr102':'CR-102','classroom_cr103':'CR-103','electronics_lab':'CR-104 · Lab','corridor_main':'Corridor','staircase_lobby':'Stairs','computer_a':'Lab A','computer_b':'Lab B'} as Record<string,string>)[r.room_key]??r.room:r.room}</button>)}</div>
        {(room||choice&&choice.id!==plan)&&<article className="tw-detail">
          <h4>{room?.room??choice?.name}</h4>
          <small>{room?.room_code??choice?.code} · {room?.capacity??choice?.capacity} places</small>
          {!!choice&&choice.id===room?.room_key&&<p>{choice.features.join(' · ')}</p>}
          {room?.lab&&<p>{room.lab_code} · {room.lab}{room.stations?' · '+room.stations+' stations':''}</p>}
          {room?.library&&<p>Library · {room.library}</p>}
          {room&&rows.filter(r=>r.room_code===room.room_code&&r.course).map(r=><p key={r.course_code}>{r.department} · {r.course_code} · {r.course}</p>)}
          {status&&<p className="tw-state">{status.status}{!!status.starts&&status.status!=='Closed'&&' · '+localTime(status.starts)+' · '+(status.seats-status.booked)+' seats left'}</p>}
          {room&&!room.room_key&&<small>Directory only · No room geometry</small>}
          {room&&!references.some(a=>a.room_key&&a.room_key===room.room_key)&&<small>No room-specific image supplied.</small>}
          <Amenities scope="room" key={room?.room_id} id={room?.room_id}/>
        </article>}
        {!loading&&<Gallery assets={references} enter={enter}/>}
      </div>
    </>:<small>Site facility · No indoor floors</small>}
    {!!meters.length&&<details><summary>Registered sensors · {meters.length}</summary>{meters.map(m=><p key={m.id}>{m.name} · {m.metric} · {m.measured?'Manual · '+m.value+' '+m.unit+' · '+m.quality+' · '+localTime(m.measured):m.source}</p>)}</details>}
    {!member&&!loading&&<small>Sign in for linked schedules and campus records.</small>}
  </section>
}
