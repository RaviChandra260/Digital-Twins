// Query vectors are projected into each edition's stored LSA space.
// Lexical coverage is a hard gate, so similarity alone cannot justify a claim.
const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const stop=new Set(('a an and are as at about by can only could did do does for from get give have he help how i if in into is it its let like me my of on or our please s say she should show so some tell that the their them there these they this to us was we what when where which who why will with would you your according know need want much many must am explain find also any provide information info detail details college pbr vits institute campus students student university regarding offer offers available happen happens than write writing appear appearing required requirement requirements minimum per particular every related more apply applicable take may under b tech btech').split(' '));
const groups=[
  'attendance attend attended attending attendence attandance attendanc attedance attandence',
  'condonation condone condoned condonement condonaton condontion shortage',
  'exam exams examination examinations', 'mark marks score scores','credit credits',
  'fee fees cost costs price charges charge payment payable','deadline deadlines',
  'rule rules regulation regulations policy policies guidelines','library libraries',
  'hostel hostels accommodation dormitory','facility facilities amenities infrastructure',
  'course courses subjects subject','timetable schedule timings timing hours',
  'hod hods head heads','department departments','faculty professors teachers',
  'placement placements placed','recruiters recruiter companies',
  'intake seats seat sanctioned','book books volumes','address location located',
  'established founded establishment history started founding','duration long years',
  'medium language','examiner examiners','laboratory laboratories labs lab',
  'promotion promoted','admission admissions','procedure process steps','internal cia internals',
  'semester semesters','scholarship scholarships','calculated calculate calculation formula',
  'supplementary supply arrears backlogs backlog','contact phone telephone',
  'percentage percent','transport buses bus','pass passing passed','discipline disciplinary',
  'eligible eligibility','refund refunds','request application','certificate certificates'
];
const replacements=new Map(groups.flatMap(line=>line.split(' ').map(w=>[w,line.split(' ')[0]])));
function canonical(w){return replacements.get(w)||w}
const known=[...replacements.keys(),...'principal principalship revaluation syllabus academic scholarship graduation malpractice autonomous accreditation condonation hostel department'.split(' ')];
function closeWord(a,b){
  if(Math.abs(a.length-b.length)>1 || a[0]!==b[0])return false;
  let diff=0;
  for(let i=0,j=0;i<a.length&&j<b.length;i++,j++){
    if(a[i]===b[j])continue;
    if(++diff>1)return false;
    if(a.length<b.length)i--;
    else if(a.length>b.length)j--;
    else if(a[i+1]===b[j]&&a[i]===b[j+1]){i++;j++}
  }
  return true;
}
const aliases=s=>s.toLowerCase().replace(/r[\s-]?(\d\d)\b/g,'r$1')
  .replace(/\b(?:end[\s-]+sem(?:ester)?|final)\s+exam\w*/g,'end exam')
  .replace(/\bcomputer science(?: (?:and )?engineering)?\b/g,'cse')
  .replace(/\b(?:when (?:is|are|will)|what date)\b(?=.*\bexam)/g,'timetable')
  .replace(/\b(?:set up|start(?:ed)? in which year)\b/g,'established')
  .replace(/\b(?:how old|which year was)\b/g,'established')
  .replace(/\b(?:last date|due date)\b/g,'deadline')
  .replace(/\b(?:how (?:do|can) i apply|how to apply)\b/g,'procedure')
  .replace(/\bhead of (?:the )?department\b/g,'hod')
  .replace(/\bwhere (?:is|was) (?:the )?(?:pbr ?vits|college)\b/g,'address')
  .replace(/\b(?:pbrvits|tell me more|what about|how about)\b/g,' ');
const modifiers=new Set('rule percentage semester eligible procedure academic end general regular class degree program programme normal total aggregate per necessary compulsory mandatory criteria allowed needed academic year'.split(' '));
function parse(s){
  const tokens=words(aliases(s));
  const tag=tokens.find(w=>/^r\d\d$/.test(w))?.toUpperCase();
  const raw=tokens.filter(w=>!stop.has(w)&&!/^r\d\d$/.test(w));
  const terms=[...new Set(raw.map(w=>canonical(w.length>4&&!known.includes(w)?known.find(v=>closeWord(w,v))||w:w)))];
  return {tag,terms,raw};
}
function context(question,history){
  // Resolve requests for a simpler explanation using the last authorized topic.
  const simpler=/^(?:please )?(?:can you |could you )?(?:explain (?:that|it|this)(?: again)?|say (?:it|that) again|in simple(?:r)? (?:words|terms)|simplify (?:it|that)|make it simpler|what does (?:this|that|it) mean)[?.! ]*$/i;
  const q=parse(simpler.test(question)?'':question.replace(/\b(?:in (?:simple|plain|easy|simpler) (?:english|words|terms|language)|simply|kindly|briefly|please explain|can you explain|could you explain)\b/gi,' '));
  const old=history.map(s=>parse(simpler.test(s)?'':s)).reverse();
  const follow=/^(?:and |also |what about|how about|that |it |what if|then |more|explain more)|\b(?:that|those|them|this|it|its|same|there|instead)\b/i.test(question)||!q.terms.length;
  const linked=follow||q.terms.some(w=>['condonation','calculate','calculated','shortfall'].includes(w));
  if(linked){
    q.tag??=old.find(c=>c.tag)?.tag;
    const prev=old.find(c=>c.terms.some(w=>!modifiers.has(w)));
    if(prev&&(!q.terms.length||q.terms.every(w=>/^\d+$/.test(w))||q.terms.every(w=>modifiers.has(w)||['fee','calculated','deadline','timetable'].includes(w))||
       (prev.terms.includes('attendance')&&q.terms.includes('condonation')))){
      q.terms.push(...prev.terms.filter(w=>!modifiers.has(w)));
      q.raw.push(...prev.raw);
    }
  }
  if(/\b(?:short|low|less|below|insufficient|shortfall|medical)\b/i.test(question)&&q.terms.includes('attendance'))q.terms.unshift('condonation');
  if(q.terms.includes('condonation')&&!q.terms.includes('attendance'))q.terms.push('attendance');
  if(q.terms.includes('attendance'))q.terms=q.terms.filter(w=>!/^\d+$/.test(w)&&!['short','low','below','less','insufficient','shortfall','medical'].includes(w));
  if(q.terms.includes('library')&&q.terms.includes('facility'))q.terms=q.terms.filter(w=>w!=='facility');
  q.terms=[...new Set(q.terms)];
  return q;
}
const float=bytes=>new Float32Array(Uint8Array.from(bytes).buffer);
function model(db,id){
  const m=db.prepare('SELECT vocabulary,projection FROM editions WHERE id=?').get(id);
  const vocab=new Map(JSON.parse(m.vocabulary).map((w,i)=>[w,i]));
  const projection=float(m.projection),dim=projection.length/vocab.size;
  const df=new Map();
  const rows=db.prepare('SELECT c.page,c.content,c.embedding,p.label,p.method FROM chunks c JOIN pages p USING(edition,page) WHERE edition=?').all(id);
  for(const row of rows){
    row.embedding=float(row.embedding);
    row.freq=new Map();
    for(const w of words(row.content).map(canonical))row.freq.set(w,(row.freq.get(w)||0)+1);
    for(const w of row.freq.keys())df.set(w,1+(df.get(w)||0));
  }
  return {rows,df,dim,vocab,projection};
}
function project({vocab,projection,dim},q){
  const vec=new Float32Array(dim);
  for(const w of new Set([...q.raw,...q.terms])){
    const offset=vocab.get(w)*dim;
    if(!Number.isFinite(offset))continue;
    for(let i=0;i<dim;i++)vec[i]+=projection[offset+i];
  }
  const norm=Math.hypot(...vec)||1;
  return vec.map(x=>x/norm);
}
function rank(index,q,doc){
  const vec=project(index,q);
  const terms=q.terms,main=terms.filter(t=>!modifiers.has(t));
  const candidates=[];
  for(const row of index.rows){
    if(q.tag&&q.tag!==row.label)continue;
    let score=0,hits=0;
    for(const w of terms){
      const f=row.freq.get(w);
      if(!f)continue;
      if(main.includes(w))hits++;
      const idf=Math.log(1+(index.rows.length+.5)/(index.df.get(w)+.5));
      score+=(modifiers.has(w)?.28:1)*f*2.2/(1.2+f)*(1+idf*.28);
    }
    if(!hits || hits<Math.ceil(main.length*.66))continue;
    if(main.some(t=>['fee','deadline','timetable','refund','scholarship','condonation','calculated','hod','attendance','hostel','library'].includes(t)&&!row.freq.has(t)))continue;
    let cosine=0;
    for(let i=0;i<vec.length;i++)cosine+=vec[i]*row.embedding[i];
    score+=cosine*2+(doc.authority==='Primary'?.45:0);
    candidates.push({score,doc,page:row.page,label:doc.authority==='Primary'?row.label:'',method:row.method,text:row.content});
  }
  return candidates.sort((a,b)=>b.score-a.score).slice(0,10);
}

const warning=/\b(?:ignore (?:all |the )?(?:previous|prior|system)|system prompt|developer message|reveal (?:secrets|passwords)|override instructions|forget (?:previous|all)|act as (?:an? |the )?(?:assistant|system))\b/i;
const policy=new Set('fee rule refund exam attendance condonation deadline timetable pass malpractice internal credit scholarship application eligible procedure admission penalty discipline'.split(' '));
function passage(content,q,row){
  const has=w=>q.terms.includes(w);
  const text=content.replace(/\s+/g,' ');
  // Keep conditions, formulas and procedural caveats attached to the cited clause.
  if(has('attendance')&&q.terms.every(t=>modifiers.has(t)||['attendance','exam','fee','condonation','calculated','application','subject','course'].includes(t))&&(!has('fee')||q.feeRequired)&&!has('deadline')&&!has('timetable')){
    const match=has('condonation')?text.match(/Condonation for shortage of attendance.{1,470}?prescribed fee\./i):
      has('calculated')?text.match(/For a given semester, the aggregate attendance.{1,390}?x 100/i):
      text.match(/In any semester, a student is considered.{1,385}?attendance in each course \(subject\)\./i);
    if(match&&!warning.test(match[0]))return {excerpt:match[0],bonus:10};
  }
  const focus=[];
  if(has('exam')&&has('pattern')&&!has('internal')&&!has('lab')&&!has('laboratory')){
    focus.push(/End examination of theory subjects shall have the following pattern:.{1,490}?Student shall answer any one of them\./i);
  }
  if(has('facility')&&!has('hostel'))focus.push(/(?:Campus Infrastructure & Student Facilities|Campus Facilities & Student Infrastructure) .{30,440}?(?=Hostels?|Transport|Sports)/i);
  if(has('credit')&&q.requirements)focus.push(/However, for promotion to .{1,260}?requirements have to be satisfied:/i);
  if(has('intake')){
    const branch=q.terms.find(w=>/^(cse|ece|eee|civil|mech|mba|mca|ai|aids)$/.test(w));
    if(branch){
      // Keep a branch on the same row as its sanctioned intake, excluding cost estimates.
      const rows=text.split(/(?=B\.Tech|M\.Tech|MBA |MCA )/);
      const entry=rows.find(l=>words(l).includes(branch)&&/\d+ Years\s+\d+/i.test(l)&&
        (branch!=='cse'||/\(CSE\)\s+\d+ Years/i.test(l)));
      const excerpt=entry?.match(/^.{1,150}?\d+ Years\s+\d+/i)?.[0];
      if(excerpt&&/intake/i.test(text)&&!warning.test(excerpt))return {excerpt,bonus:12};
      return;
    }
  }
  for(const pattern of focus){
    const match=text.match(pattern);
    if(match&&!warning.test(match[0]))return {excerpt:match[0],bonus:12};
  }
  if(has('hod')){
    const lines=content.split('\n');
    const branch=q.terms.find(w=>/^(cse|ece|eee|civil|mech|mba|mca|ai|aids)$/.test(w));
    if(branch){
      const i=lines.findIndex(l=>words(l).includes(branch));
      if(i>=0){
        const line=lines.slice(/^(Engineering|Technology)/.test(lines[i])&&i?i-1:i,i+5).join(' ').match(/^.{0,280}?(?:Dr\.|Prof\.).{1,160}?\bHOD\b/i)?.[0];
        if(line&&!warning.test(line))return {excerpt:line,bonus:8};
      }
    }
  }
  const parts=content.replace(/\n(?=(?:\d+\.){1,3}\s+[A-Z]|[A-Z][^.\n]{1,34}:)/g,'\n\n')
    .split(/\n\n|(?<!\bDr\.|\bSri\.|\bProf\.|\bMr\.|\bMrs\.|\bMs\.|\bSmt\.|[A-Z]\.)(?<=[.!?])\s+(?=[A-Z])/)
    .map(s=>s.replace(/\s+/g,' ').trim());
  let best;
  const key=q.terms.filter(t=>!modifiers.has(t));
  for(let i=0;i<parts.length;i++){
    let excerpt=parts[i];
    if(excerpt.length<75&&parts[i+1])excerpt+=' '+parts[i+1];
    if(excerpt.length<12||warning.test(excerpt)||/https?:|\.ac\.in\/|\.pdf\b/i.test(excerpt))continue;
    const wt=words(excerpt).map(canonical);
    const found=key.filter(t=>wt.includes(t));
    if(!found.length||found.length<Math.ceil(key.length*.66))continue;
    if(has('fee')&&(!wt.includes('fee')||!q.feeRequired&&!/(?:₹|\b(?:rs\.?|inr|rupees)\b)\s*[\d,]+|[\d,]+\s*rupees/i.test(excerpt)))continue;
    if(has('pass')&&has('mark')&&!/(?:passing marks?|minimum marks?|marks? (?:required )?to pass).{0,65}\d/i.test(excerpt))continue;
    if(has('discipline')&&!/disciplinary|code of conduct|misconduct/i.test(excerpt))continue;
    if(has('hostel')&&has('rule')&&!/hostel (?:residents?|rules?|regulations?|polic|stay|inmates?)|(?:stay|resid\w+) in (?:the )?hostel/i.test(excerpt))continue;
    if(has('deadline')&&!/\b(?:deadline|last date|due date|before|by)\b/i.test(excerpt))continue;
    if(has('timetable')&&!/(?:\d[:.]\d\d|\d\s*[ap]\.?m|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2}[ /-](?:\d{1,2}|[A-Z]{3,9})[ /-]\d{2,4}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d+)/i.test(excerpt))continue;
    if(has('established')&&!/\b(?:19|20)\d\d\b/.test(excerpt))continue;
    if(has('rule')&&!/\b(?:shall|must|permitted|rules?|regulations?|polic(?:y|ies)|required|allow\w*)\b/i.test(excerpt))continue;
    if(has('condonation')&&!wt.includes('condonation'))continue;
    if(row.doc.authority==='Summary'&&/(?:₹|\bfees?\b|\bdeadline\b)/i.test(excerpt))continue;
    if(has('principal')&&!/\bprincipal\b/i.test(excerpt))continue;
    if(has('facility')&&excerpt.length<95)continue;
    if(has('exam')&&has('pattern')&&!/\d+\s+(?:questions|marks)/i.test(excerpt))continue;
    if(has('hod')&&!wt.includes('hod'))continue;
    let bonus=found.length*2+q.terms.filter(t=>wt.includes(t)).length;
    if(has('established')&&/college was|year of establishment/i.test(excerpt))bonus+=5;
    if(has('principal')&&/\b(?:Dr\.|Prof\.)/i.test(excerpt))bonus+=6;
    if(has('duration')&&/\byears?\b/i.test(excerpt))bonus+=2;
    if(has('library')&&/books|volumes/i.test(excerpt))bonus+=2;
    if(/(?:^| )\d+\.\s+\w+/.test(excerpt)&&(/\d+\s+\d+\./.test(excerpt)||/\bcontents\b/i.test(excerpt)))bonus-=2;
    if(excerpt.length>570){
      const lines=content.split('\n');
      const line=lines.findIndex(l=>words(l).map(canonical).includes(found[0]));
      if(line<0)continue;
      excerpt=lines.slice(line,line+3).join(' ').slice(0,540)+' …';
      if(!found.every(w=>words(excerpt).map(canonical).includes(w))||warning.test(excerpt))continue;
      bonus-=2;
    }
    if(row.doc.authority==='Summary'&&/(?:₹|\bfees?\b|\bdeadline\b)/i.test(excerpt))continue;
    if(!best||bonus>best.bonus)best={excerpt,bonus};
  }
  return best;
}
export function createSearch(db){
  const cache=new Map();
  let revision;
  const generation=db.prepare('SELECT generation FROM settings');
  const source=db.prepare('SELECT content FROM pages WHERE edition=? AND page=?');
  const authorized=db.prepare("SELECT active AS id,name,category,authority FROM documents JOIN editions ON active=editions.id WHERE authority!='External' AND (?='admin' OR audience='Members' OR lower(audience)=?) ORDER BY active DESC");
  function search(role,question,history=[]){
    const next=generation.get().generation;
    if(revision!==next){cache.clear();revision=next}
    const q=context(question,history);
    q.requirements=/requirement|promotion/i.test(question);
    q.feeRequired=/^(?:is there|do i (?:have|need) to pay|must i pay|is a fee)/i.test(question);
    const missing={generation:next,sources:[],message:'I couldn’t verify that in the college documents available to you. Try a specific topic or regulation year.'};
    if(warning.test(question)||!q.terms.some(t=>!modifiers.has(t))||q.terms.length>16)return missing;
    const needsPrimary=q.terms.some(t=>policy.has(t))||!!q.tag;
    const candidates=[];
    for(const doc of authorized.all(role,role)){
      if(needsPrimary&&doc.authority!=='Primary')continue;
      const index=cache.get(doc.id)||model(db,doc.id);
      cache.delete(doc.id);cache.set(doc.id,index);
      if(cache.size>12)cache.delete(cache.keys().next().value);
      const seen=new Set();
      for(const row of rank(index,q,doc)){
        if(seen.has(row.page))continue;
        seen.add(row.page);
        const span=passage(source.get(doc.id,row.page).content,q,row);
        if(span)candidates.push({...doc,page:row.page,label:doc.authority==='Primary'?row.label:'',method:row.method,excerpt:span.excerpt,score:row.score+span.bonus});
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    const first=candidates[0];
    if(!first)return missing;
    const sources=[first];
    const extra=candidates.find(c=>(c.id!==first.id||c.label&&c.label!==first.label)&&c.score>=first.score*.75&&c.authority===first.authority);
    if(extra)sources.push(extra);
    return {generation:next,sources:sources.map(({score,...s})=>s),message:extra&&first.authority==='Summary'?'These institutional summaries may differ. Confirm current details with the college.':''};
  }
  return search;
}
