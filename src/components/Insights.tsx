import React,{useMemo,useState,useEffect,useId} from 'react';
import {ArrowUpRight,Users,Sun,Thermometer,Zap,BatteryCharging,Droplets,Wind,Pause,Play,Download} from 'lucide-react';
import {simulate, useSimulation, type Scenario} from '../data/simulation';
import {CAMPUS_BUILDINGS} from '../data/campusData';
import type {LightingMode,WeatherEffect,BuildingInfo} from '../types/campus';
import type {DashboardTab} from './CampusDashboard';


export type ModelSettings={light:LightingMode;weather:WeatherEffect;scenario:Scenario};
type Props=ModelSettings&{open:(tab:DashboardTab)=>void;focus:(site:BuildingInfo)=>void;change:(s:Scenario)=>void;paused:boolean};
type Frame=ReturnType<typeof simulate>;
const series=[
  ['Occupancy','totalOccupancy','people',Users,'#2860d8','overview'],
  ['Power demand','totalPowerDrawKw','kW',Zap,'#d67a13','energy'],
  ['Solar generation','totalSolarKw','kW',Sun,'#00836d','energy'],
  ['Temperature','campusTemp','°C',Thermometer,'#8651c7','climate']
] as const;
const names=['Rotunda','South-West wing','South-East wing','North-West wing','North-East wing','Workshop','East annex','Solar plant','Forecourt','West parking','East parking'];
const format=(x:number)=>x.toLocaleString('en-IN',{maximumFractionDigits:1});
function plot(values:number[]){
  let min=Math.min(...values),max=Math.max(...values);
  const pad=Math.max(.2,(max-min)*.15);
  min=Math.max(0,Math.floor((min-pad)*10)/10);
  max=Math.ceil((max+pad)*10)/10;
  const points=values.map((v,i)=>[i*100/(values.length-1),100-100*(v-min)/(max-min)]);
  return {min,max,points,line:'M'+points.map(p=>p.join(',')).join(' L')};
}
function Line({data,color}:{data:ReturnType<typeof plot>;color:string}){
  const id=useId();
  return <svg className="trend-line" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".27"/><stop offset="100%" stopColor={color} stopOpacity=".015"/></linearGradient></defs>
    <path d={data.line+' L100 100 H0 Z'} fill={'url(#'+id+')'}/>
    <path d={data.line} pathLength="1" fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function download(samples:Frame[],settings:ModelSettings){
  const rows=[['Source','Scenario','Lighting','Weather','Offset (s)','Occupancy','Demand (kW)','Solar (kW)','Temperature (C)','Humidity (%)','AQI','Battery (%)'],
    ...samples.map(f=>['Simulation',settings.scenario,settings.light,settings.weather,(f.tick-samples[24].tick)*2.5,f.totalOccupancy,f.totalPowerDrawKw,f.totalSolarKw,f.campusTemp,f.campusHumidity,f.aqi,f.batterySoC])];
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv'}));
  a.download='PBR-VITS-simulation.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function Timeline({samples,metric,select,plots}:{samples:Frame[];metric:number;select:(m:number)=>void;plots:ReturnType<typeof plot>[]}){
  const [inspect,set]=useState<number|null>(null);
  const [title,key,unit,,color]=series[metric],data=plots[metric];
  const index=inspect??24;
  return <article className="sheet time-chart">
    <div className="section-line"><h3>Campus trends</h3>
      <select value={metric} onChange={e=>select(+e.target.value)} aria-label="Trend metric">
        {series.map(([name],i)=><option value={i} key={name}>{name}</option>)}
      </select></div>
    <div className="trend-value"><strong>{format(samples[index][key])}</strong> {unit} <span>{index===24?'Latest sample':(24-index)*2.5+' s earlier'}</span></div>
    <div className="graph" style={{'--series':color} as React.CSSProperties}>
      {[data.max,(data.max+data.min)/2,data.min].map((v,i)=><div className="axis" key={i} style={{top:i*50+'%'}}><span>{format(v)}</span></div>)}
      <Line key={metric} data={data} color={color}/>
      <div className="cursor-line" style={{left:data.points[index][0]+'%'}}><span style={{top:data.points[index][1]+'%'}}/></div>
      <input type="range" min="0" max="24" value={index} aria-label={title+' sample'} aria-valuetext={format(samples[index][key])+' '+unit+', '+(24-index)*2.5+' seconds earlier'}
        onChange={e=>set(+e.target.value)} onPointerMove={e=>{
          const box=e.currentTarget.getBoundingClientRect();
          set(Math.max(0,Math.min(24,Math.round(24*(e.clientX-box.x)/box.width))));
        }} onPointerLeave={()=>set(null)} onBlur={()=>set(null)}/>
      <div className="time-axis">{['−60 s','−45 s','−30 s','−15 s','Latest'].map(t=><span key={t}>{t}</span>)}</div>
    </div>
  </article>
}
function Energy({frame:t,open}:{frame:Frame;open:Props['open']}){
  const coverage=Math.min(100,Math.round(100*t.totalSolarKw/t.totalPowerDrawKw));
  return <article className="sheet energy-balance">
    <h3>Energy balance<button onClick={()=>open('energy')} aria-label="Explore energy"><ArrowUpRight size={18}/></button></h3>
    <div className="energy-main">
      <div className="ring" style={{'--portion':coverage+'%'} as React.CSSProperties}><div><strong>{coverage}%</strong><small>Solar share</small></div></div>
      <div className="energy-values">{[['Demand',t.totalPowerDrawKw],['Solar',t.totalSolarKw],[t.netGridExportKw>0?'Export':'Grid draw',Math.abs(t.netGridExportKw)]].map(([label,v])=>
        <div key={label}><span/>{label}<b>{v} kW</b></div>)}</div>
    </div>
    <div className="battery"><BatteryCharging size={18}/> Battery <div className="track"><div style={{width:t.batterySoC+'%'}}/></div>{t.batterySoC}%</div>
  </article>
}

function BuildingChart({frame:t,focus}:{frame:Frame;focus:Props['focus']}){
  const [field,set]=useState('Occupancy');
  const buildings=CAMPUS_BUILDINGS.map((b,i)=>{
    const meter=t.buildingTelemetryMap[b.id];
    const value=field==='Occupancy'?Math.round(100*meter.occupancy/meter.maxOccupancy):field==='Demand'?meter.powerDrawKw:meter.co2Ppm;
    return {b,name:names[i]??b.code,meter,value};
  });
  const limit=field==='Occupancy'?100:Math.max(...buildings.map(row=>row.value));
  return <article className="sheet sites-chart">
    <div className="section-line"><h3>By building</h3>
      <select value={field} onChange={e=>set(e.target.value)} aria-label="Building metric">{['Occupancy','Demand','CO₂'].map(v=><option key={v}>{v}</option>)}</select></div>
    <small>Select a site to inspect it in 3D</small>
    <div className="site-bars">{buildings.map(({b,name,meter,value})=>
      <button key={b.id} onClick={()=>focus(b)} title={b.name+' · '+meter.occupancy+' / '+meter.maxOccupancy+' people'}>
        <span>{name}</span><div className="track"><div style={{width:value*100/limit+'%'}}/></div>
        <b>{value}{field==='Occupancy'?'%':field==='Demand'?' kW':' ppm'}</b><ArrowUpRight size={13}/>
      </button>)}</div>
  </article>;
}

export function Insights({light,weather,scenario,open,focus,change,paused}:Props){
  const [hold,freeze]=useState(false),[metric,set]=useState(0);
  const t=useSimulation(light,weather,scenario,paused||hold);
  // Keep a bounded synthetic window. Generate only missing frames when the clock advances.
  const buffer=React.useRef<{key:string;rows:Frame[]}>({key:'',rows:[]});
  const samples=useMemo(()=>{
    const key=[light,weather,scenario].join('/');
    const prev=buffer.current;
    const rows=prev.key===key?prev.rows.filter(r=>r.tick>t.tick-25&&r.tick<t.tick):[];
    for(let i=t.tick-24+rows.length;i<t.tick;i++)rows.push(simulate(light,weather,scenario,i));
    return rows.concat(t);
  },[t,light,weather,scenario]);
  useEffect(()=>{buffer.current={key:[light,weather,scenario].join('/'),rows:samples}},[light,weather,scenario,samples]);
  const plots=useMemo(()=>series.map(([,key])=>plot(samples.map(row=>row[key]))),[samples]);
  return <>
    <section className="metrics" aria-label="Simulated readings">
      {series.map(([title,key,unit,Icon,color,tab],i)=>
        <button key={title} onClick={()=>open(tab)} style={{'--tone':color} as React.CSSProperties}>
          <i><Icon size={20}/></i><span>{title}<strong>{format(t[key])} <small>{unit}</small></strong></span>
          <div className="spark"><Line data={plots[i]} color={color}/></div><ArrowUpRight size={15}/>
        </button>)}
    </section>
    <section className="insights" id="insights" tabIndex={-1}>
      <div className="section-line"><div><small>Simulation · {hold?'Paused':'2.5 s intervals'} · {weather} / {light}</small><h2>Campus performance</h2></div>
        <div className="chart-actions"><div className="switches">{(['normal','peak','eco'] as const).map(s=>
          <button key={s} aria-pressed={scenario===s} onClick={()=>change(s)}>{s}</button>)}</div>
          <button title={hold?'Resume simulation':'Pause simulation'} onClick={()=>freeze(!hold)}>{hold?<Play size={16}/>:<Pause size={16}/>}</button>
          <button title="Export simulated minute as CSV" onClick={()=>download(samples,{light,weather,scenario})}><Download size={16}/></button>
        </div></div>
      <div className="graph-grid">
        <Timeline samples={samples} metric={metric} plots={plots} select={set}/>
        <Energy frame={t} open={open}/>
        <BuildingChart frame={t} focus={focus}/>
        <div className="climate-strip">
          {([['Air temperature',t.campusTemp,'°C',Thermometer],['Humidity',t.campusHumidity,'%',Droplets],['Air quality index',t.aqi,'AQI',Wind],['Capacity used',Math.round(100*t.totalOccupancy/t.totalCapacity),'%',Users]] as const).map(([label,v,unit,Icon],i)=>
            <button key={label} onClick={()=>open(i===3?'overview':'climate')}><Icon size={19}/><div><small>{label}</small><b>{v} {unit}</b></div></button>)}
        </div>
      </div>
    </section>
  </>;
}
