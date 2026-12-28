import React,{useEffect,useState} from 'react';
import {Bell,Sparkles} from 'lucide-react';
import type {Page} from './Advanced';
import type {Account} from './Portal';
export function ToolsButton({open,user}:{open:(p:Page)=>void;user:Account|null}){
  const [n,set]=useState(0);
  useEffect(()=>{
    if(!user)return;
    const c=new AbortController();
    function check(){
      if(!document.hidden)fetch('/api/advanced/inbox?count=1',{signal:c.signal,cache:'no-store'}).then(r=>r.json())
        .then(d=>set(d.unread??0)).catch(()=>{});
    }
    check();
    const timer=setInterval(check,30000);
    window.addEventListener('inbox-refresh',check);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('inbox-refresh',check)};
  },[user?.id,user?.role]);
  return <><button className="ask5" aria-label="AI campus assistant" onClick={()=>open('assistant')}><Sparkles size={16}/><span>Ask AI</span></button>
    <button className="bell5" aria-label={'Notifications · '+n+' unread'} onClick={()=>open('inbox')}><Bell size={17}/>{user&&n>0&&<b>{n>99?'99+':n}</b>}</button></>;
}
