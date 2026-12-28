import {useEffect,useState} from 'react';
import {BookOpen,Landmark,Layers,DoorOpen,FlaskConical,Box} from 'lucide-react';
import {CAMPUS_BUILDINGS,SOUTH_EAST_WING_ROOMS} from '../data/campusData';
import {FIRST_FLOOR} from '../data/firstFloor';
import type {InteriorRoomId} from '../types/campus';

export const campusTabs=[
  {id:'courses',label:'Courses',icon:BookOpen},
  {id:'buildings',label:'Buildings',icon:Landmark},
  {id:'floors',label:'Floors',icon:Layers},
  {id:'rooms',label:'Rooms',icon:DoorOpen},
  {id:'laboratories',label:'Laboratories',icon:FlaskConical}
] as const;
type Kind=typeof campusTabs[number]['id'];
export function isCatalog(s:string):s is Kind{return campusTabs.some(t=>t.id===s)}
export const titles={courses:'course',buildings:'building',floors:'floor',rooms:'room',laboratories:'laboratory'};
export const columns={courses:['Department','Credits'],buildings:['3D location','Link'],floors:['Building','Level'],rooms:['Location','Capacity'],laboratories:['Location','Stations']};
type Item={id:number;name:string;code:string};
type Site=Item & {model_key:string|null};
type Level=Site & {site:string;level:number};
type Space=Item & {site:string;floor:string;capacity:number};
type Picker={levels:Level[];spaces:Space[];used:string[];linked:string[]};
export type Target={roomCode?:string;model_key:string|null;room_key?:InteriorRoomId|null;level?:number};
export type CatalogRow=Target & Item & {building_id:number;floor_id:number;room_id:number;department_id:number;
  building:string;floor:string;room:string;department:string;capacity:number;credits:number;stations:number};
export type CampusStats=Record<Kind,number>&{sites:Site[];options:Item[]};

export function CatalogFields({kind,row,stats}:{kind:Kind;row?:CatalogRow;stats:CampusStats}){
  const [picker,setPicker]=useState<Picker|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [floor,setFloor]=useState(row?.floor_id);
  const [room,setRoom]=useState(row?.room_id);
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch('/api/admin/picker',{signal:ctrl.signal}).then(r=>{
      if(!r.ok)throw Error();
      return r.json();
    }).then(data=>{if(!ctrl.signal.aborted)setPicker(data);})
      .catch(()=>{if(!ctrl.signal.aborted)setFailed(true)});
    return ()=>ctrl.abort();
  },[attempt]);
  if(!picker)return <div role="status">{failed?<button type="button" onClick={()=>{setFailed(false);setAttempt(a=>a+1)}}>Cannot load locations. Retry</button>:'Loading locations…'}
    <select aria-label="Waiting for campus data" required value="" onChange={()=>{}}><option value="">Waiting for directory</option></select></div>;
  const parent=picker.levels.find(i=>i.id===floor);
  const capacity=picker.spaces.find(i=>i.id===room)?.capacity;
  const models=parent?.model_key==='wing_se'?(parent.level===1?FIRST_FLOOR:parent.level===0?SOUTH_EAST_WING_ROOMS:[]):[];
  return <>
    {kind==='buildings'&&<label>3D location
      <select name="model_key" defaultValue={row?.model_key??''}>
        <option value="">Directory only</option>
        {CAMPUS_BUILDINGS.map(b=>{
          const taken=picker.used.includes(b.id)&&row?.model_key!==b.id;
          return <option key={b.id} value={b.id} disabled={taken}>{b.name}{taken?' · linked':''}</option>
        })}
      </select><small>Each location can link to one building. Unlink the previous record before reassigning it.</small>
    </label>}
    {kind==='floors'&&<>
      <label>Building<select required name="building_id" defaultValue={row?.building_id??''}>
        <option value="">Choose a building</option>
        {stats.sites.filter(s=>!s.model_key||CAMPUS_BUILDINGS.some(b=>b.id===s.model_key&&!['energy','landscape'].includes(b.category)))
          .map(s=><option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
      </select></label>
      <label>Level · ground is 0<input type="number" required name="level" min={-5} max={100} defaultValue={row?.level}/></label>
    </>}
    {kind==='rooms'&&<>
      <label>Building and floor<select required name="floor_id" defaultValue={floor??''} onChange={e=>setFloor(Number(e.target.value))}>
        <option value="">Choose a floor</option>
        {picker.levels.map(f=><option key={f.id} value={f.id}>{f.site} / {f.code} · {f.name}</option>)}
      </select></label>
      <label>Capacity<input type="number" required name="capacity" min={1} max={10000} defaultValue={row?.capacity}/></label>
      <label>3D interior<select key={floor} name="room_key" defaultValue={floor===row?.floor_id?row?.room_key??'':''}>
        <option value="">Use floor directory</option>
        {models.slice(1).map(m=>{
          const taken=picker.linked.includes(m.id)&&row?.room_key!==m.id;
          return <option value={m.id} key={m.id} disabled={taken}>{m.name}{taken?' · linked':''}</option>
        })}
      </select><small>{models.length?'Only available interiors can be linked.':'No modeled room on this floor.'}</small></label>
    </>}
    {kind==='courses'&&<>
      <label>Department<select required name="department_id" defaultValue={row?.department_id??''}>
        <option value="">Choose a department</option>
        {stats.options.map(d=><option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
      </select></label>
      <label>Credits<input name="credits" type="number" required min={0} max={40} defaultValue={row?.credits}/></label>
    </>}
    {(kind==='courses'||kind==='laboratories')&&<label>Teaching room{kind==='courses'?' · optional':''}
      <select name="room_id" required={kind==='laboratories'} defaultValue={room??''} onChange={e=>setRoom(Number(e.target.value))}>
        <option value="">{kind==='courses'?'Unassigned':'Choose a room'}</option>
        {picker.spaces.map(r=><option key={r.id} value={r.id}>{r.site} / {r.floor} / {r.code} · {r.name}</option>)}
      </select>
    </label>}
    {kind==='laboratories'&&<label>Workstations{capacity?' · up to '+capacity:''}
      <input required name="stations" type="number" min={0} max={capacity??10000} defaultValue={row?.stations}/>
      <small>Enter 0 if the count is unknown. One laboratory per room.</small></label>}
    <p className="catalog-note">Signed-in users can see active records linked to the campus. The existing 3D geometry stays fixed.</p>
  </>
}
export function CatalogCells({kind,row}:{kind:Kind;row:CatalogRow}){
  const location=[row.building,row.floor,row.room].filter(Boolean).join(' / ');
  const model=CAMPUS_BUILDINGS.find(b=>b.id===row.model_key);
  return <><td>{kind==='buildings'?model?.name||'Directory only':kind==='courses'?<>{row.department}<small>{location||'Room unassigned'}</small></>:location}
      {row.model_key==='wing_se'&&row.level===1&&<small>Proposed interior</small>}</td>
    <td>{kind==='courses'?row.credits:kind==='buildings'?model?'Mapped':'Unlinked':kind==='floors'?row.level:kind==='rooms'?row.capacity:row.stations||'Unknown'}</td></>;
}
export function ViewOnCampus({row,open}:{row:CatalogRow;open:(t:Target)=>void}){
  return row.model_key?<button className="show-map" aria-label={'View '+row.code+' in 3D'} onClick={()=>open({...row,roomCode:row.room??(row.capacity?row.code:undefined)})}><Box/>3D</button>:null;
}
