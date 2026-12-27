import {WarmUpGuide,RampGuide} from './adaptive-preparation-ui.jsx';
import React,{useState,useEffect,useRef} from 'react';
import {C,FS,RAD,SP,soft} from './ui.jsx';
import {WEEKDAYS,PRIORITIES} from './adaptive-schedule.js';
import {selectableEquipmentIds,equipmentLabel} from './adaptive-catalog.js';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay} from './adaptive-ledger.js';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const gear=selectableEquipmentIds;
const titles={'full-body-a':'Full body A','full-body-b':'Full body B','full-body-c':'Full body C — moderate','strength-support':'Moderate strength support','quality-conditioning':'Quality conditioning','engine-priority-mixed':'Engine priority + strength','accessory-strength':'Accessory strength','power-technique':'Power technique','mobility-recovery':'Mobility & recovery','aerobic-base':'Aerobic base'};
const box={display:'grid',gap:SP.x3,fontSize:FS.body,lineHeight:1.5};
const control={font:'inherit',minHeight:48,padding:SP.x2+'px '+SP.x3+'px',borderRadius:RAD.s,border:'1px solid '+C.ring,background:C.raise,color:C.chalk,width:'100%',boxSizing:'border-box'};
const label={display:'block',fontWeight:700};
const chip={...control,width:'auto',textAlign:'left'};
const Field=({children,title})=><label style={label}>{title}{children}</label>;
const nextMonday=()=>{const d=new Date();const weekday=d.getDay();d.setDate(d.getDate()+(weekday===1?0:(8-weekday)%7));return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const displayDate=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const doseLabel=b=>b.sets?`${b.sets} sets · ${b.reps?b.reps.join('–')+' reps':b.holdSeconds?b.holdSeconds+' sec hold':b.distanceM+' m carry'}${b.unilateral?' per side':''} · ${b.restSeconds}s rest`:b.intervals?`${b.intervals.count} × ${b.intervals.workSeconds/60} min, ${b.intervals.restSeconds/60} min recovery`:`${b.minutes} min`;
export function AdaptivePreviewPanel({startDate=nextMonday(),onRest,store=null}){
 const [selected,setSelected]=useState(['mon','thu']),[minutes,setMinutes]=useState(45),[priority,setPriority]=useState('balanced'),[experience,setExperience]=useState('new'),[equipment,setEquipment]=useState(['dumbbells','bench-adjustable','space']),[combat,setCombat]=useState({}),[start,setStart]=useState(startDate),[preview,setPreview]=useState(null),[week,setWeek]=useState(1),[open,setOpen]=useState(null),[error,setError]=useState(''),[ledger,setLedger]=useState(emptyAdaptiveLedger),[runDate,setRunDate]=useState(null),[activeWeek,setActiveWeek]=useState(1),[saveBusy,setSaveBusy]=useState(!!store),[storageError,setStorageError]=useState('');
 const revision=useRef(0),busy=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;if(!store){setSaveBusy(false);return()=>{mounted.current=false;};}let cancelled=false;setSaveBusy(true);store.read().then(r=>{if(!cancelled){revision.current=r.revision;setLedger(r.ledger);setStorageError('');}},e=>{if(!cancelled)setStorageError(e.message||'Unable to read test history.');}).finally(()=>{if(!cancelled)setSaveBusy(false);});return()=>{cancelled=true;mounted.current=false;};},[store]);
 const commit=async next=>{if(busy.current||storageError)throw Error('Test history is unavailable or busy.');if(!store){setLedger(next);return;}busy.current=true;setSaveBusy(true);try{const saved=await store.save(next,revision.current);revision.current=saved.revision;if(mounted.current)setLedger(saved.ledger);}finally{busy.current=false;if(mounted.current)setSaveBusy(false);}};
 const toggle=(list,x)=>list.includes(x)?list.filter(y=>y!==x):[...list,x];
 const update=setter=>value=>{setter(value);setPreview(null);setOpen(null);setError('');};
 const raw=()=>({id:'synthetic-preview',version:(ledger.plans.at(-1)?.version||0)+1,start,age:30,days:selected,minutes,priority,experience,equipment,combat});
 function generate(e){e.preventDefault();try{const p=createAdaptivePrescription(raw());setPreview(p);setWeek(1);setOpen(null);setError('');}catch(e){setError(e.message);setPreview(null);}}
 if(runDate){const session=adaptiveDay(ledger,runDate).session;if(session)return <AdaptiveWorkoutPanel ledger={ledger} session={session} onChange={commit} saveBusy={saveBusy} onRest={onRest} onClose={()=>setRunDate(null)}/>;}
 const activate=async()=>{try{await commit(appendAdaptivePlan(ledger,raw(),{today:start,confirmed:true}));setPreview(null);setActiveWeek(1);setError('');}catch(e){setError(e.message);}};
 return <section style={box} aria-label="Adaptive programme development preview">
  <h2 style={{margin:0}}>Your week, your priority</h2>
  <p style={{margin:0}}>Development preview using a fictional adult athlete. Nothing is applied to your current programme. Fictional test history is stored separately when durable development storage is available.</p>
  {storageError&&<p role="alert">{storageError} Reopen after checking storage. No records were replaced.</p>}
  <form style={box} onSubmit={generate}>
   <fieldset style={{border:'1px solid '+C.ring,borderRadius:RAD.s,padding:SP.x3}}><legend>Which days can you train?</legend><div style={{display:'flex',flexWrap:'wrap',gap:SP.x2}}>{WEEKDAYS.map((d,i)=><button key={d} type="button" aria-pressed={selected.includes(d)} disabled={!selected.includes(d)&&selected.length===6} style={{...chip,...(selected.includes(d)?{border:'2px solid '+C.accent,background:soft(C.accent)}:{})}} onClick={()=>update(setSelected)(toggle(selected,d))}>{days[i]}</button>)}</div><p style={{marginBottom:0}}>{selected.length} gym {selected.length===1?'day':'days'} selected. Choose 1 to 6.</p></fieldset>
   <Field title="Time per gym visit"><select style={control} value={minutes} onChange={e=>update(setMinutes)(Number(e.target.value))}>{[30,45,60,90].map(x=><option key={x} value={x}>{x} minutes</option>)}</select></Field>
   <Field title="Main training priority"><select style={control} value={priority} onChange={e=>update(setPriority)(e.target.value)}>{PRIORITIES.map(x=><option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}</select></Field>
   <Field title="Training experience"><select style={control} value={experience} onChange={e=>update(setExperience)(e.target.value)}><option value="new">New to this training</option><option value="some">Some experience</option><option value="experienced">Experienced athlete</option></select></Field>
   <details><summary style={{minHeight:48,paddingTop:SP.x3}}>Equipment and sport workload</summary><fieldset><legend>Equipment available</legend>{gear.map(x=><label key={x} style={{display:'block',minHeight:48}}><input type="checkbox" checked={equipment.includes(x)} onChange={()=>update(setEquipment)(toggle(equipment,x))}/> {equipmentLabel(x)}</label>)}</fieldset><fieldset><legend>Existing combat training</legend>{WEEKDAYS.map((d,i)=><Field key={d} title={days[i]+' combat workload'}><select style={control} value={combat[d]||'none'} onChange={e=>update(setCombat)({...combat,[d]:e.target.value})}>{[['none','None'],['light','Light / skills'],['moderate','Moderate'],['hard','Hard sparring']].map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></Field>)}</fieldset></details>
   <Field title="Programme start (Monday)"><input required type="date" style={control} value={start} onChange={e=>update(setStart)(e.target.value)}/></Field>
   <button disabled={!selected.length||saveBusy||!!storageError} style={{...control,background:C.accent,color:C.on,fontWeight:800}}>PREVIEW MY WEEK</button>
   {error&&<p role="alert">{error}</p>}
  </form>
  {ledger.plans.length>0&&<section style={box} aria-label="Fictional active programme"><h3>Fictional test programme · version {ledger.plans.at(-1).version}</h3><p>Choose a dated session to simulate that training day.</p><Field title="Test programme week"><select style={control} value={activeWeek} onChange={e=>setActiveWeek(Number(e.target.value))}>{ledger.plans.at(-1).weeks.map(w=><option key={w.week} value={w.week}>Week {w.week} · {w.phase}</option>)}</select></Field>{ledger.plans.at(-1).weeks[activeWeek-1].sessions.map(s=><button type="button" key={s.id} style={control} onClick={()=>setRunDate(s.date)}>{displayDate(s.date)} · {titles[s.kind]} · {ledger.sessions[s.id]?.status||'Not started'}</button>)}</section>}
  {Object.values(ledger.sessions).length>0&&<details><summary>Fictional workout history</summary>{Object.values(ledger.sessions).sort((a,b)=>b.date.localeCompare(a.date)).map(r=><button type="button" style={control} key={r.id} onClick={()=>setRunDate(r.date)}>{displayDate(r.date)} · v{r.plan.version} · {r.status}</button>)}</details>}
  {preview&&<section style={box} aria-label="Generated 12-week training plan">
   <h3 style={{margin:0}}>Your 12-week plan</h3><Field title="Preview week"><select style={control} value={week} onChange={e=>{setWeek(Number(e.target.value));setOpen(null);}}>{preview.weeks.map(w=><option key={w.week} value={w.week}>Week {w.week} · {w.phase}</option>)}</select></Field>
   {preview.warnings.map((w,i)=><p key={i} style={{margin:0}}>{w}</p>)}
   {preview.weeks[week-1].sessions.map(s=><article key={s.id} style={{border:'1px solid '+C.ring,borderRadius:RAD.s,padding:SP.x3}}><h4 style={{margin:'0 0 6px'}}>{displayDate(s.date)} · {titles[s.kind]}</h4><p style={{margin:'0 0 8px'}}>{s.plannedMinutes} of {s.minutes} min · {s.stress==='hard'?'Higher':s.stress==='moderate'?'Moderate':'Low'} training demand</p>{s.adjustment&&<p>{s.adjustment}</p>}{s.warnings.map((w,i)=><p key={i}>{w}</p>)}<button type="button" style={control} aria-expanded={open===s.id} onClick={()=>setOpen(open===s.id?null:s.id)}>{open===s.id?'Hide workout':'View workout'}</button>{open===s.id&&<div style={box}><WarmUpGuide session={s}/>{s.blocks.map((b,i)=><div key={b.id+':'+i}><strong>{b.variant||b.library}</strong><br/>{doseLabel(b)}{b.effort?.method==='rir'&&<p>Finish each set with {b.effort.min}–{b.effort.max} reps in reserve.</p>}{b.effort?.cue&&<p>{b.effort.cue}</p>}{b.cue&&<p>{b.cue}</p>}<RampGuide block={b}/></div>)}<p>Cool down · {s.coolDownMinutes} min. Setup/transition buffer · {s.setupBufferMinutes} min.</p></div>}</article>)}
   <button type="button" style={{...control,background:C.accent,color:C.on,fontWeight:800}} disabled={saveBusy||!!storageError} onClick={activate}>USE THIS PLAN IN FICTIONAL TEST</button><p>Preview only. Your existing programme, progress records and nutrition remain unchanged.</p>
  </section>}
 </section>;
}
