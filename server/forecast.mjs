import {ensure,positive} from './services.mjs';
import {write} from './studentRules.mjs';
import {logAdmin} from './admin.mjs';

const DAY=86400000,IST=19800000;
const round=x=>Math.round(x*100)/100;
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const dayNumber=ms=>Math.floor((ms+IST)/DAY);
const dayText=n=>new Date(n*DAY).toISOString().slice(0,10);

// Predict one daily mean from the previous seven. Compare against carrying the last value forward.
function linear(values){
  const center=mean(values),slope=values.reduce((sum,x,i)=>sum+(i-3)*x,0)/28;
  return center+4*slope;
}
export function evaluate(days,today){
  const recent=[];
  for(const row of days){
    if(recent.length&&row.day!==recent.at(-1).day+1)recent.length=0;
    recent.push(row);
  }
  const out={model:'Daily linear trend v1',source:'Verified manual readings',confidence:'Insufficient',eligible:false,
    days:recent.length,from:recent.length?dayText(recent[0].day):null,to:recent.length?dayText(recent.at(-1).day):null};
  if(!recent.length||recent.at(-1).day!==today-1)return {...out,reason:'No verified reading for yesterday.'};
  if(recent.length<14)return {...out,reason:'Need 14 consecutive completed days of verified readings.'};
  const y=recent.map(row=>row.value);
  let error=0,baseline=0;
  for(let i=7;i<y.length;i++){
    error+=Math.abs(y[i]-linear(y.slice(i-7,i)));
    baseline+=Math.abs(y[i]-y[i-1]);
  }
  const tests=y.length-7,predicted=linear(y.slice(-7));
  const reference=y.slice(0,-3);
  const center=mean(reference),spread=Math.sqrt(mean(reference.map(n=>(n-center)**2)));
  const deviation=predicted-center;
  const support=baseline>0&&error/baseline<.85;
  const unusual=Math.abs(deviation)>Math.max(2*spread,3*error/tests,1);
  const sustained=y.slice(-3).every(n=>(n-center)*Math.sign(deviation)>spread);
  const eligible=support&&unusual&&sustained;
  return {...out,tests,predicted:round(predicted),date:dayText(today),baseline:round(baseline/tests),error:round(error/tests),
    mean:round(center),latest:round(y.at(-1)),eligible,
    confidence:support?(tests>=14?'Moderate':'Limited'):'Insufficient',
    reason:!support?'Trend does not improve sufficiently on the last-value baseline.':!eligible?'No sustained unusual trend.':
      'Sustained '+(deviation>0?'rise':'fall')+' outside the previous range of variation. Check the device and site conditions.'};
}

export function forecasts(db,now=Date.now(),id=null){
  const today=dayNumber(now);
  const series=db.prepare(`SELECT CAST((measured+19800000)/86400000 AS INTEGER) day,avg(value) value,max(id) revision,count(*) samples
    FROM sensor_samples WHERE sensor_id=? AND building_id=? AND metric=? AND quality='Verified' AND source='Manual'
      AND measured>=? AND measured<? GROUP BY day ORDER BY day`);
  return db.prepare(`SELECT s.id,s.metric,s.name,s.version,s.building_id,b.name building,b.model_key
    FROM sensors s JOIN buildings b ON b.id=s.building_id WHERE s.archived=0 AND b.archived=0 AND s.source='Unconnected device'
      AND s.metric IN ('Temperature','Humidity','Air quality') AND (? IS NULL OR s.id=?) ORDER BY s.code`).all(id,id).map(s=>{
    const days=series.all(s.id,s.building_id,s.metric,(today-30)*DAY-IST,today*DAY-IST);
    const unit={Temperature:'°C',Humidity:'%','Air quality':'AQI'}[s.metric];
    const fingerprint=[today,s.version,...days.map(r=>r.revision)].join('.');
    const result=evaluate(days,today);
    if(result.predicted!=null){
      const [min,max]={Temperature:[-60,80],Humidity:[0,100],'Air quality':[0,500]}[s.metric];
      if(result.predicted<min||result.predicted>max){
        result.eligible=false;result.confidence='Insufficient';result.reason='Projection outside sensor range. Check calibration.';delete result.predicted;
      }
    }
    const decision=db.prepare('SELECT decision FROM inspection_reviews WHERE sensor_id=? AND fingerprint=?').get(s.id,fingerprint);
    return {...s,...result,unit,fingerprint,decision:decision?.decision,series:days.map(d=>({date:dayText(d.day),value:round(d.value),samples:d.samples}))};
  });
}
export function review(db,req){
  return write(db,()=>{
    const {id,decision,fingerprint}=req.body??{};
    ensure(['Inspect','Dismiss'].includes(decision),'Choose a review outcome.',400);
    const row=forecasts(db,Date.now(),positive(id))[0];
    ensure(row?.eligible&&!row.decision&&row.fingerprint===fingerprint,'Recommendation changed or unavailable. Refresh the list.');
    const now=Date.now(),actor=req.account.id;
    let event=null;
    if(decision==='Inspect'){
      event=db.prepare("INSERT INTO site_events(building_id,kind,message,opened,author) VALUES(?,'Maintenance',?,?,?)")
        .run(row.building_id,'Inspect '+row.name+' · '+row.metric+' trend flagged for review.',now,actor).lastInsertRowid;
      logAdmin(db,req,'site_events',event,'open','Inspection requested');
    }
    const saved=db.prepare('INSERT INTO inspection_reviews(author,reviewed,sensor_id,fingerprint,evidence,decision,event_id) VALUES(?,?,?,?,?,?,?)')
      .run(actor,now,row.id,fingerprint,JSON.stringify(row),decision,event);
    logAdmin(db,req,'inspection_reviews',saved.lastInsertRowid,'review',decision+' · Sensor #'+row.id);
    return {event};
  });
}
