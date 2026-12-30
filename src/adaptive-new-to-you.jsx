// NEW TO YOU? — in the plan preview, every exercise gets the three choices: teach me, use another for now, or leave it out.
// Not knowing an exercise isn't the same as not having it. The plan is rebuilt at once, and it says what took its place.
import React,{useState} from 'react';
import {C,FS,RAD,SP,soft} from './ui.jsx';
import {ADAPTIVE_CATALOG,TEACHES,choosableIds} from './adaptive-catalog.js';
import {TeachMe} from './youth-pathway/teach-ui.jsx';
const btn={fontFamily:'inherit',fontSize:FS.body,lineHeight:1.3,minHeight:48,borderRadius:RAD.s,border:'1px solid '+C.ring,padding:'10px 14px',color:C.chalk,background:C.raise};
const nameOf=id=>ADAPTIVE_CATALOG.find(e=>e.id===id)?.name||id;
export const exercisesIn=plan=>[...new Set(plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks.map(b=>b.id))))].filter(id=>choosableIds.includes(id));
// What changed when one exercise came out: what came in, or that nothing else trains it.
export function choiceResult(before,after,id){
 const patternOf=x=>ADAPTIVE_CATALOG.find(e=>e.id===x)?.pattern,was=exercisesIn(before),same=exercisesIn(after).filter(x=>patternOf(x)===patternOf(id)),came=same.filter(x=>!was.includes(x));
 return came.length?nameOf(id)+' is out. In its place: '+came.map(nameOf).join(', ')+'.':same.length?nameOf(id)+' is out. '+same.map(nameOf).join(', ')+' cover it.':nameOf(id)+' is out. Nothing else you’ve chosen trains the same movement, so the plan has less of it.';
}
export function NewToYou({preview,gear,busy,onChoose,learning=[],onLearn=null}){
 const [open,setOpen]=useState(null),[teach,setTeach]=useState(null),[said,setSaid]=useState('');
 const list=exercisesIn(preview),out=gear.filter(g=>/^(leave|swap)-/.test(g));
 const choose=(id,kind)=>{const next=[...gear.filter(g=>g!=='leave-'+id&&g!=='swap-'+id),kind+'-'+id],plan=onChoose(next);if(plan){onLearn?.(learning.filter(x=>x!==id));setSaid(choiceResult(preview,plan,id));setOpen(null);}};
 const back=g=>{const plan=onChoose(gear.filter(x=>x!==g));if(plan)setSaid(nameOf(g.replace(/^(leave|swap)-/,''))+' is back in the choices.');};
 const taught=learning.filter(id=>list.includes(id));
 if(teach)return <div style={{display:'grid',gap:SP.x3}}><TeachMe move={TEACHES[teach]} title={nameOf(teach)} age={18} today={null} preview onBack={()=>setTeach(null)}/>{onLearn&&!learning.includes(teach)?<button type="button" style={{...btn,background:C.accent,color:C.on,fontWeight:800}} disabled={busy} onClick={()=>{onLearn([...learning,teach]);setSaid(nameOf(teach)+' is one you’re learning. Its place in each workout is practice, one step at a time, and the planned sets open when you’ve passed them all.'+(taught.length>=2?' That’s more than two new ones. Two at a time works best, so think about using another for the rest.':''));setTeach(null);setOpen(null);}}>TEACH ME THIS IN MY WORKOUTS</button>:null}</div>;
 return <section aria-label="Exercises new to you" style={{display:'grid',gap:SP.x3}}><h4 style={{margin:0,fontSize:FS.lead}}>Anything here new to you?</h4><p style={{margin:0}}>Tap it. The app can teach you, use something else, or leave it out.</p>
  <div style={{display:'flex',flexWrap:'wrap',gap:SP.x2}}>{list.map(id=><button type="button" key={id} aria-expanded={open===id} style={{...btn,background:open===id?soft(C.accent):C.raise}} onClick={()=>setOpen(open===id?null:id)}>{nameOf(id)}</button>)}</div>
  {open?<div role="group" aria-label={nameOf(open)} style={{display:'grid',gap:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x4}}><strong>{nameOf(open)}</strong>
   {TEACHES[open]?<button type="button" style={btn} onClick={()=>setTeach(open)}>TEACH ME</button>:<p style={{margin:0}}>There are no steps for this one here. Learn it with a coach beside you, or choose below.</p>}
   <button type="button" style={btn} disabled={busy} onClick={()=>choose(open,'swap')}>USE ANOTHER FOR NOW</button><button type="button" style={btn} disabled={busy} onClick={()=>choose(open,'leave')}>LEAVE IT OUT</button></div>:null}
  {said?<p role="status" style={{margin:0}}>{said}</p>:null}
  {taught.length?<div style={{display:'grid',gap:SP.x2}}><strong>You’re learning</strong>{taught.map(id=><button type="button" key={id} style={btn} disabled={busy} onClick={()=>onLearn(learning.filter(x=>x!==id))}>{nameOf(id)} · practice first · I KNOW THIS ONE</button>)}</div>:null}
  {out.length?<div style={{display:'grid',gap:SP.x2}}><strong>Not in your plan</strong>{out.map(g=><button type="button" key={g} style={btn} disabled={busy} onClick={()=>back(g)}>{nameOf(g.replace(/^(leave|swap)-/,''))} · {g.startsWith('leave-')?'left out':'another for now'} · PUT IT BACK</button>)}</div>:null}
 </section>;
}
