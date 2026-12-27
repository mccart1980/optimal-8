// Synthetic workout proof only. Uses the same app palette, rest clock,
// approved exercise clips and ledger as the eventual athlete workflow.
import React,{useState} from 'react';
import {C,FS,RAD,SP,soft} from './ui.jsx';
import {ShowMe} from './showme.jsx';
import {STUDIO_UNIFORM} from './studio-uniform.js';
import {beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,stopAdaptiveSession,completeAdaptiveSession} from './adaptive-ledger.js';
const stack={display:'grid',gap:SP.x3,fontSize:FS.body};
const button={width:'100%',font:'inherit',minHeight:48,borderRadius:RAD.s,border:'1px solid '+C.ring,padding:SP.x2,color:C.chalk,background:C.raise};
const primary={...button,background:C.accent,color:C.on,fontWeight:800};
const field={...button,boxSizing:'border-box'};
const num=v=>v===''?null:Number(v);
const label=(b)=>b.reps?b.reps.join('–')+' reps':b.holdSeconds?b.holdSeconds+' seconds':b.distanceM+' metres';
const readLabel={G:'Ready',Y:'Reduced day',R:'Recovery only',ill:'Ill / do not train'};
function SetEntry({block:b,index,actual,onSave,onRest,readOnly}){
 const [weight,setWeight]=useState(actual?.weight??''),[value,setValue]=useState(actual?.reps??actual?.seconds??actual?.distanceM??''),[rir,setRir]=useState(actual?.rir??'');
 const target=b.reps?'Reps':b.holdSeconds?'Seconds held':'Metres carried';
 const prefix=`${b.variant||b.library}, set ${index+1}`;
 return <fieldset style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:SP.x2}}><legend>Set {index+1} · {label(b)}{b.unilateral?' each side':''}</legend>
  {readOnly?<p>{actual?.completed?`Logged: ${actual.weight??'—'} kg · ${actual.reps??actual.seconds??actual.distanceM}`:'Not completed'}</p>:<div style={stack}>
   {b.reps&&<label>Weight (kg, optional)<input style={field} type="number" min="0" step="0.1" aria-label={prefix+' weight kg'} value={weight} onChange={e=>setWeight(e.target.value)}/></label>}
   <label>{target}{b.unilateral?' per side (use the lower completed amount)':''}<input style={field} type="number" min="1" aria-label={prefix+' '+target} value={value} onChange={e=>setValue(e.target.value)}/></label>
   {b.effort?.method==='rir'&&<label>Reps left in reserve (optional)<input style={field} type="number" min="0" max="10" aria-label={prefix+' RIR'} value={rir} onChange={e=>setRir(e.target.value)}/></label>}
   <button type="button" style={actual?.completed?{...button,background:soft(C.accent)}:primary} onClick={()=>onSave({exerciseId:b.id,index,kg:num(weight),reps:b.reps?num(value):null,rir:num(rir),seconds:b.holdSeconds?num(value):null,distanceM:b.distanceM?num(value):null,completed:true})}>{actual?.completed?'UPDATE LOGGED SET':'LOG SET'}</button>
   {index<b.sets-1&&onRest&&<button style={button} type="button" onClick={()=>onRest(b.restSeconds)}>START {b.restSeconds}S REST</button>}
  </div>}</fieldset>;
}
function TimedEntry({block:b,actual,onSave,readOnly}){
 const [seconds,setSeconds]=useState(actual?.seconds??'');
 return <div style={stack}><p>{b.intervals?`${b.intervals.count} intervals · ${b.intervals.workSeconds}s work / ${b.intervals.restSeconds}s recovery`:`${b.minutes} min planned`}</p>{readOnly?<p>{actual?.completed?`Logged ${actual.seconds}s`:'Not completed'}</p>:<><label>Actual seconds<input aria-label={b.library+' actual seconds'} type="number" style={field} min="1" value={seconds} onChange={e=>setSeconds(e.target.value)}/></label><button type="button" style={primary} onClick={()=>onSave({exerciseId:b.id,seconds:num(seconds),completed:true})}>{actual?.completed?'UPDATE LOGGED BLOCK':'LOG BLOCK'}</button></>}</div>;
}
export function AdaptiveWorkoutPanel({ledger,session,onChange,onRest,onClose,saveBusy=false,athleteGate=null,today=null}){
 const [readiness,setReadiness]=useState(''),[cleared,setCleared]=useState(false),[notice,setNotice]=useState(''),[clip,setClip]=useState(null),[stop,setStop]=useState(''),[open,setOpen]=useState(null),[resumed,setResumed]=useState(false);
 const actual=ledger.sessions[session.id],closed=actual&&actual.status!=='started',real=athleteGate!==null;
 const rank={G:0,Y:1,R:2},allowed=!real||athleteGate.cleared===true&&today===session.date&&rank[athleteGate.level]!==undefined&&(!actual||rank[athleteGate.level]<=rank[actual.readiness]);
 const writable=resumed&&allowed;
 const localBusy=React.useRef(false);const operate=async fn=>{if(localBusy.current||saveBusy)return false;localBusy.current=true;try{const next=fn(ledger);await onChange(next);setNotice('');return true;}catch(e){setNotice(e.message);return false;}finally{localBusy.current=false;}};
 const start=async()=>{if(real&&!allowed)return;if(await operate(l=>beginAdaptiveSession(l,session.date,real?{today,readiness:athleteGate.level,cleared:athleteGate.cleared,medicalHold:!athleteGate.cleared}:{today:session.date,readiness,cleared})))setResumed(true);};
 const date=actual?.date||session.date;
 return <section style={stack} aria-label={real?"Adaptive workout":"Synthetic adaptive workout"}>
  <h3>{real?"Your workout":"Workout test"} · {date}</h3>{real?null:<p>Fictional training data only. This is not a clearance or a workout for a real athlete.</p>}
  <button type="button" style={button} onClick={onClose}>BACK TO PLAN</button>
  {real&&!closed&&(!actual||!writable)?<div style={stack}><p>{athleteGate.reason}{actual&&!allowed?" Stop and retain your earlier work if readiness worsened.":""}</p><button type="button" style={primary} disabled={!allowed||saveBusy} onClick={start}>{actual?"RESUME WORKOUT":"START WORKOUT"}</button></div>:null}
  {!real&&!closed&&(!actual||!resumed)?<div style={stack}><label>Simulated readiness<select style={field} value={readiness} onChange={e=>setReadiness(e.target.value)}><option value="">Choose readiness</option>{Object.entries(readLabel).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label><label><input type="checkbox" checked={cleared} onChange={e=>setCleared(e.target.checked)}/>Simulate clearance from the app safety pathway</label><button type="button" style={primary} disabled={!readiness||!cleared||saveBusy} onClick={start}>{actual?'RESUME TEST WORKOUT':'START TEST WORKOUT'}</button>{actual&&<p>Previous dose: {actual.dose.actualDose}. A worse readiness selection cannot resume the earlier dose.</p>}</div>:null}
  {actual&&<><p role="status">Recorded dose: {actual.dose.actualDose} · {actual.status}</p>{actual.dose.note&&<p>{actual.dose.note}</p>}<p>Warm up: {actual.dose.warmUpMinutes} minutes.</p>
   {actual.dose.blocks.map(b=><article key={b.id} style={{border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x3}}><h4>{b.variant||b.library}</h4>{b.effort?.method==='rir'&&<p>Leave {b.effort.min}–{b.effort.max} reps in reserve.</p>}{b.effort?.cue&&<p>{b.effort.cue}</p>}{b.cue&&<p>{b.cue}</p>}{b.clip&&STUDIO_UNIFORM[b.clip]&&<button type="button" style={button} onClick={()=>setClip(b.clip)}>SHOW ME</button>}<button type="button" style={button} aria-expanded={open===b.id} onClick={()=>setOpen(open===b.id?null:b.id)}>{open===b.id?'HIDE DETAILS':b.sets?`LOG ${b.sets} SETS`:'LOG TIME'}</button>
    {open===b.id&&(b.sets?<div style={stack}>{Array.from({length:b.sets},(_,i)=><SetEntry key={b.id+':'+i} block={b} index={i} actual={actual.sets[b.id+':'+i]} onSave={entry=>operate(l=>logAdaptiveSet(l,session.id,entry))} onRest={onRest} readOnly={closed||!writable}/>)}</div>:<TimedEntry key={b.id} block={b} actual={actual.blocks[b.id]} onSave={entry=>operate(l=>logAdaptiveBlock(l,session.id,entry))} readOnly={closed||!writable}/>)}</article>)}
   <p>Cool down: {actual.dose.coolDownMinutes} minutes.</p>
   {!closed&&<><button type="button" style={primary} disabled={!writable||saveBusy} onClick={()=>operate(l=>completeAdaptiveSession(l,session.id))}>{real?"FINISH WORKOUT":"FINISH TEST WORKOUT"}</button><label>End early and keep records<select style={field} value={stop} onChange={e=>setStop(e.target.value)}><option value="">Choose reason</option>{['fatigue','pain','illness','time','other'].map(x=><option key={x} value={x}>{x}</option>)}</select></label><button type="button" style={button} disabled={!stop||saveBusy} onClick={()=>operate(l=>stopAdaptiveSession(l,session.id,stop))}>STOP AND KEEP PARTIAL RECORD</button></>}
  </>}
  {notice&&<p role="alert">{notice}</p>}
  {clip&&<ShowMe fig={{id:clip}} onClose={()=>setClip(null)}/>}
 </section>;
}
