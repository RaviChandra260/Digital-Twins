import {ToolsButton} from './ToolsButton';
import type {Page} from './Advanced';
import {DirectoryContext,DirectoryStatus,words} from './CampusDirectory';
import type {Target} from './CatalogFields';
import type {Account} from './Portal';
import React, { useState } from 'react';
import { Building2, ChevronRight, Sun, Search, GraduationCap, Library, FlaskConical, Landmark, MapPin, Bike, Trees, Bell, LayoutDashboard, Box, Activity, Maximize2, RotateCcw, Tags } from 'lucide-react';
import { CAMPUS_BUILDINGS, SOUTH_EAST_WING_ROOMS } from '../data/campusData';
import {AlertStrip,jump} from './SmartCampus';
import {CollegeStats} from './Institute';
import {ChartNoAxesCombined,Wrench} from 'lucide-react';
import type { BuildingInfo, InteriorRoomId } from '../types/campus';
import type { DashboardTab } from './CampusDashboard';

const directory = [
  ['Central rotunda', 'Atrium & main entrance', Landmark],
  ['South-East wing', 'Electronics & electrical engineering', FlaskConical],
  ['North-West wing', 'Computing & digital library', Library],
  ['North-East wing', 'Mechanical & civil engineering', Building2],
  ['South-West wing', 'Academic block', GraduationCap],
  ['Mechanical workshop', 'Workshop & pavilion', Building2],
  ['East annex', 'Basic sciences & dining', Landmark],
  ['Rooftop solar', 'Energy infrastructure', Sun],
  ['Entrance promenade', 'Gardens & driveway', Trees],
  ['West parking', 'Student bikes & scooters', Bike],
  ['East parking', 'Student bikes & scooters', Bike],
] as const;
const places = [0,2,3,4,1,5,6,7,8,9,10].map((index,i) => {
  const building = CAMPUS_BUILDINGS[index];
  const [title, description, Icon] = directory[i];
  const keywords = building.id === 'wing_se' ? 'computer labs first floor lab A lab B ECE EEE HOD CR101 CR102 CR103 CR104 ' + SOUTH_EAST_WING_ROOMS.map(r => r.name).join(' ') : '';
  return {building,title,description,Icon,search:[title, description, building.code, building.name, building.description, ...building.features, keywords].join(' ').toLowerCase().split(/[^a-z0-9]+/)};
});
type OpenMonitor = (tab: DashboardTab) => void;
interface Props {
  tools:(page:Page)=>void;
  locate:(target:Target)=>void;
  user:Account|null;
  showPortal:()=>void;
  audience:string;
  setAudience:(name:string)=>void;
  open: OpenMonitor;
  expand: () => void;
  focus: (b: BuildingInfo) => void;
  enter: (room: InteriorRoomId) => void;
  reset: () => void;
  labels: boolean;
  toggle: () => void;
}
export function Overview({tools,locate,user,showPortal,audience,setAudience,open,expand,focus,enter,reset,labels,toggle}:Props) {
  const [query,setQuery] = useState('');
  const [group,setGroup] = useState('All');

  const {sites,features,facilities,unmapped}=React.useContext(DirectoryContext);
  const tokens=query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const other=unmapped.filter(r=>tokens.every(q=>r.terms.some(w=>w.startsWith(q))));
  const results = places.flatMap(place=>{
    const {building,search}=place;
    const academic=['academic','workshop','annex','core'].includes(building.category);
    if(group!=='All'&&academic!==(group==='Academic'))return [];
    const records=sites.get(building.id);
    const entry=records?.[0];
    const match=tokens.length?records?.find(r=>tokens.every(q=>r.terms.some(v=>v.startsWith(q)))):undefined;
    if(!match&&!tokens.every(q=>search.some(term=>term.startsWith(q))))return [];
    const title=entry&&entry.building!==building.name?entry.building:place.title;
    const siteWords=words([entry?.site,entry?.building,features.get(building.id),...facilities.filter(a=>a.model_key===building.id&&a.building_id).map(a=>a.name)].join(' '));
    const specific=match&&!tokens.every(q=>siteWords.some(t=>t.startsWith(q)))?match:undefined;
    const floorWords=specific?words([specific.floor,specific.floor_code,...facilities.filter(a=>a.floor_id&&a.floor_id===specific.floor_id).map(a=>a.name)].join(' ')):[];
    const floorOnly=specific&&tokens.every(q=>[...siteWords,...floorWords].some(w=>w.startsWith(q)));
    return [{...place,title,match:floorOnly?{...specific,room_key:null,room_code:null,course_code:null}:specific}];
  });
  const faculty = audience === 'Faculty';
  return <>
    <header className="mast"><div className="wrap">
      <div className="brand"><i><GraduationCap size={27}/></i><div>PBR VITS<small>Smart AI Campus</small></div></div>
      <nav><button aria-current="page" onClick={() => { setQuery(''); setGroup('All'); reset(); }}><LayoutDashboard/>Overview</button><button onClick={expand}><Box/>3D campus</button><button onClick={() => open('overview')}><Activity/>Monitoring</button></nav>
      <div className="account"><ToolsButton open={tools} user={user}/>
        {!user&&<select aria-label="Public dashboard view" value={audience} onChange={e => setAudience(e.target.value)}>
          {['Campus','Student','Faculty'].map(a=><option value={a} key={a}>{a} view</option>)}
        </select>}
        <button className="login-button" onClick={showPortal}>{user?audience+' portal':'Sign in'}</button>
      </div>
    </div></header>
    <div className="heading">
      <div className="identity"><p><MapPin size={14}/> PBR Visvodaya Institute of Technology &amp; Science · Kavali, AP</p><h1>{audience} overview</h1></div>
      <CollegeStats/>
      <div className="jump-buttons"><button onClick={()=>jump('insights')}><ChartNoAxesCombined size={17}/>Analytics</button><button onClick={()=>jump('operations')}><Wrench size={16}/>Operations</button><button onClick={()=>tools('reports')}>Reports</button></div>
      <AlertStrip/>
    </div>
    <div className="sim-tag">Simulated telemetry</div>
    <div className="map-actions">
      <button onClick={reset} title="Reset aerial view"><RotateCcw/></button>
      <button onClick={toggle} aria-pressed={labels} title="Building labels"><Tags/></button>
      <button className="primary" onClick={expand}><Maximize2/>Explore in 3D</button>
    </div>
    <aside className="directory">
      <h2>Building directory <small>{results.length}</small></h2>
      <label><Search size={17}/><input type="search" placeholder="Search buildings, labs, courses" aria-label="Search campus" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="filters">{['All','Academic','Facilities'].map(g=><button key={g} aria-pressed={g===group} onClick={()=>setGroup(g)}>{g}</button>)}</div>
      <DirectoryStatus/><div className="places" key={query+group}>{results.map(({building,title,description,Icon,match})=>
        <button key={building.id} onClick={()=>match?locate({model_key:building.id,level:match.level??undefined,
          room_key:match.room_key,roomCode:match.room_code??undefined}):focus(building)}><i><Icon size={18}/></i><span>{title}<small>{match?[match.floor,match.room_code,match.course_code].filter(Boolean).join(' · '):description}</small></span><ChevronRight size={16}/></button>)}
        {!results.length && <button onClick={()=>{setQuery('');setGroup('All')}}>No matches · Clear filters</button>}
      </div>
    </aside>
    <section className="shortcuts">
      {!!other.length&&<details className="tw-unmapped"><summary>Directory records without a 3D link ({other.length})</summary>
        <ul>{other.map((r,i)=><li key={i}>{[r.building,r.floor,r.room,r.lab,r.library,r.course].filter(Boolean).join(' · ')}</li>)}</ul>
      </details>}
      <h2>{audience === 'Campus' ? 'Quick access' : audience+' resources'}</h2>
      <div>
        <button onClick={showPortal}><Library/>{user?.role==='admin'?'Admin & library':'Library sessions'}</button>
        <button onClick={()=>enter('first_plan')}><Building2/>Computer labs · Floor 1</button>
        {audience !== 'Student' && <button onClick={()=>enter('hod_office')}><Landmark/>Faculty & HOD office</button>}
        {!faculty && <button onClick={()=>focus(CAMPUS_BUILDINGS[3])}><Library/>Find the library</button>}
        <button onClick={()=>enter('classroom_cr101')}><GraduationCap/>ECE classrooms</button>
        <button onClick={()=>enter('electronics_lab')}><FlaskConical/>Embedded lab</button>
        {faculty && <button onClick={()=>open('alerts')}><Bell/>Campus alerts</button>}
        {audience === 'Student' && <button onClick={()=>focus(CAMPUS_BUILDINGS[9])}><Bike/>Bike parking</button>}
      </div>
    </section>
  </>;
}
