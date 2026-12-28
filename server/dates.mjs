import {ensure} from './services.mjs';
export const DAY=86400000,IST=19800000;
export const day=ms=>new Date(ms+IST).toISOString().slice(0,10);
export function midnight(text){
  const ms=Date.parse(String(text)+'T00:00:00+05:30');
  ensure(typeof text==='string'&&/^20\d\d-\d\d-\d\d$/.test(text)&&Number.isFinite(ms)&&day(ms)===text,'Invalid IST date.',400);
  return ms;
}
export function period(query){
  const last=midnight(query.to??day(Date.now()));
  const start=midnight(query.from??day(last-13*DAY));
  const end=last+DAY;
  ensure(last<=Date.now()&&start<end&&end-start<=90*DAY,'Choose 1–90 days ending today or earlier.',400);
  return {start,end};
}

