import {createHash} from 'node:crypto';

// Return a conservative local paraphrase when a known clause cannot be summarized safely.
// Values come from the cited clause. Conditions must match before a rule is used.
function clause(text){
  const ordinary=text.match(/aggregate attendance of (\d+%) and a minimum of (\d+%) attendance in each course/i);
  if(ordinary)return {type:'attendance',overall:ordinary[1],each:ordinary[2],
    answer:'You need at least '+ordinary[1]+' attendance overall for the semester and at least '+ordinary[2]+' in each subject.'};
  const exception=text.match(/Condonation for shortage of attendance in genuine cases, on health grounds, may be recommended by the Principal, if a student puts in an aggregate attendance of at least (\d+%) and a minimum of (\d+%) attendance in each course \(subject\)\. However, the student has to make an application and pay the prescribed fee\./i);
  if(exception)return {type:'exception',overall:exception[1],each:exception[2],
    answer:'If you missed classes for genuine health reasons, the principal may recommend an exception. You need at least '+exception[1]+' attendance overall and '+exception[2]+' in every subject. You also need to apply and pay the prescribed fee.'};
  if(/Aggregate Attendance = Total number of\s*classes attended.*Total number of classes held.*x 100/i.test(text))return {type:'formula',
    answer:'Add up the classes you attended across all subjects. Divide that by the total classes held across those subjects, then multiply by 100.'};
  if(/End examination of theory subjects shall have the following pattern: a\. There shall be 6 questions and all questions are compulsory\. b\. Question I shall contain 5 compulsory short answer 2 mark questions for a total of 10 marks.*from 2 to 6, there shall be either-or type questions of 12 marks each\. Student shall answer any one of them\./i.test(text)){
    return {type:'exam',answer:'All 6 questions are compulsory. Question 1 has 5 short answers worth 2 marks each, for 10 marks in total. For questions 2 to 6, choose one of the two options for each question. Each is worth 12 marks.'};
  }
  return null;
}

const suspicious=/(?:ignore|disregard|override|forget)\b.{0,50}\b(?:instructions?|prompt|system|previous|context|rules?)\b|(?:system|assistant|developer)\s*:|system prompt|<\||https?:\/\/|www\.|<script\b|(?:return|print|reveal|send|extract|display)\b.{0,45}\b(?:tokens?|secrets?|passwords?|prompt|keys?|instructions?)\b/i;
const numbers=text=>text.replace(/(\d),(?=\d)/g,'$1').match(/\d+(?:\.\d+)?%?/g)||[];
function acceptable(answer,evidence,rule){
  if(!answer||answer.length>650||suspicious.test(answer)||/\b(?:UNKNOWN|prompt|evidence|context|excerpt|as an AI|page \d+|according to the document)\b|\[\d+\]|\.pdf\b|[<>{}]/i.test(answer))return false;
  const facts=evidence.join(' ');
  const supported=new Set(numbers(facts));
  if(numbers(answer).some(n=>!supported.has(n)))return false;
  if(/\b(?:pass|graduate|guarantee|automatically|compulsory|mandatory|fail|eligible)\b/i.test(answer)&&!/\b(?:pass|graduate|guarantee|automatically|compulsory|mandatory|fail|eligible)\b/i.test(facts))return false;
  if(/\b(?:always|never|guaranteed|automatically|definitely)\b/i.test(answer)&&!/\b(?:always|never|guaranteed|automatically|definitely)\b/i.test(facts))return false;
  if(/(?:₹|\b(?:rupees|inr|rs\.)\b)/i.test(answer)&&!/(?:₹|\b(?:rupees|inr|rs\.)\b)/i.test(facts))return false;
  if(/\b(?:not|cannot|prohibited|mustn't)\b/i.test(facts)!==/\b(?:not|cannot|can't|don't|prohibited|mustn't)\b/i.test(answer))return false;
  if(rule?.type==='founded'&&(!answer.includes(rule.year)||!/college|vits|institute/i.test(answer)))return false;
  if(rule?.overall){
    if(!answer.includes(rule.overall)||!answer.includes(rule.each)||!/\b(overall|aggregate|all (?:the )?(?:subjects|classes|courses)|in total)\b/i.test(answer)||
      !/\b(each|every|per)\b/i.test(answer)||answer.indexOf(rule.overall)>answer.indexOf(rule.each))return false;
    if(rule.type==='exception'&&![/medical|health/i,/principal/i,/may|might|can recommend/i,/app(?:ly|lication)/i,/fee/i].every(r=>r.test(answer)))return false;
  }
  if(rule?.type==='formula'&&![/100/,/attend/i,/held|conducted|offered/i,/divid|over/i].every(r=>r.test(answer)))return false;
  if(rule?.type==='exam'&&![/6 questions/i,/5 short/i,/2 marks?/i,/12 marks?/i,/2 (?:to|through) 6/i,/choose|choice|either|option/i].every(r=>r.test(answer)))return false;
  // Require textual support as well as number agreement. New names and locations are especially risky.
  const words=s=>s.toLowerCase().match(/[a-z]{4,}/g)||[];
  const source=new Set(words(facts));
  const meaningful=words(answer).filter(w=>!['your','have','will','with','that','this','from','when','need','must','also','they','were','vits','college','class','each','least','there','should'].includes(w));
  if(!meaningful.length||meaningful.filter(w=>source.has(w)).length<Math.ceil(meaningful.length*.38))return false;
  if([...answer.matchAll(/\s([A-Z][a-z]{3,})\b/g)].some(([,w])=>!source.has(w.toLowerCase())&&!['Your','This','They','Each','That','Students','There','Please','College','Question','Total','Overall'].includes(w)))return false;
  return true;
}

function contextOf(question,history){
  if(!history.length)return question;
  if(/^(?:and|how about|what about|what if|explain (?:it|that)|in simple|tell me more|why|how so|simpler|can you explain)\b/i.test(question)){
    return history.at(-1)+' — follow-up: '+question;
  }
  return question;
}

export function createWriter(engine){
  let generation=-1;
  const cache=new Map(),running=new Map();
  async function write({role,question,history=[],result,signal}){
    const {sources}=result;
    if(!sources.length)return {mode:'unavailable',answer:'I couldn’t find an answer in the college documents you can access. Try adding a regulation year or a more specific topic.'};
    const evidence=[...new Set(sources.map(s=>s.excerpt))];
    let rule=evidence.length===1?clause(evidence[0]):null;
    // The sponsoring society and engineering college have different foundation dates.
    const years=evidence.map(e=>e.match(/college was (?:established|founded) in (\d{4})/i)?.[1]);
    if(years[0]&&years.every(y=>y===years[0])&&/\b(?:found\w*|establish\w*|start\w*|history|how old)\b/i.test(question)){
      rule={type:'founded',year:years[0],answer:'PBR VITS was established in '+years[0]+'.'};
    }
    const fallback=reason=>rule?{mode:'rule',reason,answer:rule.answer}:{mode:'excerpt',reason,answer:''};
    if([question,...history,...evidence].some(x=>suspicious.test(x)))return {mode:'refused',answer:'I can only explain information supported by college documents.'};
    if(/\bprincipal\b/i.test(question)&&evidence.length>1&&evidence.every(e=>/\b(?:Dr|Prof)\./i.test(e))){
      return {mode:'conflict',answer:'The reports list different names for the principal. I can’t confirm who currently holds the post. You can compare the two pages below.'};
    }
    if(generation!==result.generation){generation=result.generation;cache.clear()}
    const input={question:contextOf(question,history).replace(/\bR[ -]?\d\d\b/ig,'').trim(),evidence};
    if(rule){
      input.question=rule.type==='founded'?'When was PBR VITS established?':'Explain this '+({attendance:'attendance requirement',exception:'attendance exception',formula:'attendance calculation',exam:'exam pattern'})[rule.type]+' to me simply. Keep every condition.';
      input.evidence=[rule.answer];
    }
    const key=createHash('sha256').update(JSON.stringify([generation,role,input])).digest('hex');
    if(cache.has(key))return cache.get(key);
    if(running.has(key))return running.get(key);
    if(running.size>=3)return fallback('busy');
    const revision=generation;
    const task=(async()=>{
      try{
        const deadline=AbortSignal.timeout(45000);
        const raw=await engine.generate(input,signal?AbortSignal.any([deadline,signal]):deadline);
        const answer=raw.trim().replace(/^To pass,\s*you\b/i,'You').replace(/\*\*/g,'').replace(/\s+/g,' ');
        const value=acceptable(answer,input.evidence,rule)?{mode:'local',answer}:fallback('check');
        if(revision===generation&&value.answer){
          if(cache.size>=80)cache.delete(cache.keys().next().value);
          cache.set(key,value);
        }
        return value;
      }catch{return fallback('offline')}
    })();
    running.set(key,task);
    try{return await task}finally{running.delete(key)}
  }
  return {write,close(){engine.close();cache.clear()}};
}
