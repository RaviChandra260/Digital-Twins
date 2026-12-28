import {ArrowUpRight,GraduationCap,LibraryBig,UsersRound} from 'lucide-react';
import {jump} from './SmartCampus';

// Published institute snapshot. Keep separate from roster counts and synthetic telemetry.
const intake=[['Undergraduate',1560],['MBA',120],['M.Tech',30]] as const;
const teachers=[['Assistant professors',270],['Associate professors',22],['Professors',34]] as const;
const sum=(rows:readonly (readonly [string,number])[])=>rows.reduce((total,[,n])=>total+n,0);
const stats=[
  [GraduationCap,sum(intake).toLocaleString('en-IN'),'Sanctioned seats'],
  [UsersRound,sum(teachers),'Teaching staff'],
  [LibraryBig,'140k+','Library volumes']
] as const;

export function CollegeStats(){
  return <button className="college-stats" onClick={()=>jump('institute')} title="View the published institute profile">
    {stats.map(([Icon,value,title])=><span key={title}><Icon size={18}/><span>{value}<small>{title}</small></span></span>)}<ArrowUpRight size={17}/>
  </button>
}
export function Institute(){
  return <section className="institute" id="institute" tabIndex={-1}>
    <div className="section-line"><div><small>Published by PBR VITS · Institute profile</small><h2>Academics at Kavali</h2></div>
      <a href="https://pbrvits.ac.in/" rel="noreferrer" target="_blank">Official source <ArrowUpRight size={16}/></a></div>
    <div className="college-grid">
      {[intake,teachers].map((rows,i)=><article className="sheet" key={i}><h3>{i?'Teaching staff':'Sanctioned intake'}<b>{sum(rows).toLocaleString('en-IN')}</b></h3>
        <div className="segments" aria-hidden="true">{rows.map(([key,n])=><div style={{width:100*n/sum(rows)+'%'}} key={key}/>)}</div>
        {rows.map(([title,n])=><div className="key-row" key={title}><span/>{title}<b>{n.toLocaleString('en-IN')}</b></div>)}
      </article>)}
      <article className="sheet campus-story"><small>Established in 1998</small><h3>PBR Visvodaya Institute of Technology &amp; Science</h3>
        <div>Udayagiri Road, Kavali · SPSR Nellore, AP</div>
        <div>140,000+ digital and print volumes · AICTE IDEA Lab · Campus housing · Transport within 60 km</div>
        <a href="https://pbrvits.ac.in/CampusLife" rel="noreferrer" target="_blank">Campus life <ArrowUpRight size={15}/></a></article>
    </div>
    <div className="programs"><b>Undergraduate disciplines</b><span>Computer science · CSE (AI) · CSE (IoT) · AI &amp; machine learning · Electronics &amp; communication · Electrical &amp; electronics · Civil · Mechanical</span></div>
    <small>Institute website snapshot · No academic year specified. Intake is the sanctioned number of seats. Registered profiles are counted separately in campus operations.</small>
    <button className="up-link" onClick={()=>document.querySelector<HTMLButtonElement>('.mast nav button')?.focus()}>↑ Back to overview</button>
  </section>
}
