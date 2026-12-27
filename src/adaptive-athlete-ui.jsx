import {WarmUpGuide,RampGuide} from './adaptive-preparation-ui.jsx';
import React,{useState,useEffect,useRef,useMemo} from 'react';
import {C,FS,RAD,SP,soft} from './ui.jsx';
import {PRIORITIES,WEEKDAYS} from './adaptive-schedule.js';
import {adaptiveActiveFrom} from './adaptive-plan-identity.js';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {selectableEquipmentIds,equipmentLabel,LEGACY_BENCH_WARNING} from './adaptive-catalog.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {appendAdaptivePlan,stopAdaptiveSession} from './adaptive-ledger.js';
import {adaptiveCalendarDay,adaptiveCalendarWeek,adaptiveUpcomingPlan} from './adaptive-calendar.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {resolveAthleteGate,saveAthleteCheck} from './adaptive-athlete-check.js';
import {CAMP_DAILY_CHECK} from './camp.js';
import {CHECK_ILL_Q,rhrCheck,withRhr} from './metrics.js';
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const gears=selectableEquipmentIds;
const kind={'gym-and-sport':'Gym + combat training',gym:'Gym training',sport:'Combat training',rest:'Rest day'};
const stack={display:'grid',gap:SP.x3,fontSize:FS.body,lineHeight:1.45};
const input={width:'100%',boxSizing:'border-box',minHeight:48,padding:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.s,color:C.chalk,background:C.raise,font:'inherit'};
const primary={...input,background:C.accent,color:C.on,fontWeight:800};
const plusDays=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const blockDose=b=>b.sets?b.sets+' sets · '+(b.reps?b.reps.join('–')+' reps':b.holdSeconds?b.holdSeconds+'s hold each side':b.distanceM+'m each side')+' · '+b.restSeconds+'s rest':b.intervals?b.intervals.count+' × '+b.intervals.workSeconds+'s work · '+b.intervals.restSeconds+'s recovery':b.minutes+' min';
const dateLabel=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const mondayOf=t=>{const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);};
const nextMonday=t=>{const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+(8-d.getUTCDay())%7);return d.toISOString().slice(0,10);};
const toggle=(xs,x)=>xs.includes(x)?xs.filter(y=>y!==x):[...xs,x];
export function useAdaptiveAthlete(enabled,loaded){
 const [snapshot,setSnapshot]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const store=useMemo(()=>{if(!enabled||!loaded)return null;try{return createAdaptiveAthleteStore(window.storage);}catch{return null;}},[enabled,loaded]);
 const latest=useRef(snapshot),writing=useRef(false);latest.current=snapshot;
 useEffect(()=>{if(!enabled||!loaded)return;if(!store){setError('Flexible training needs durable native storage.');return;}let alive=true;
  const refresh=()=>store.read().then(s=>{if(alive){latest.current=s;setSnapshot(s);setError('');}},e=>{if(alive){setError(e.message);setSnapshot(null);}});
  refresh();const unsub=window.storage?.subscribe?.(keys=>{if(keys.includes(ADAPTIVE_ATHLETE_KEY))refresh();});return()=>{alive=false;unsub?.();};
 },[enabled,loaded,store]);
 const commit=async next=>{if(!store||!snapshot||writing.current)throw Error('Training records are unavailable or busy.');writing.current=true;setBusy(true);
  try{const saved=await store.save(next,snapshot);latest.current=saved;setSnapshot(saved);setError('');return saved;}catch(e){const fresh=await store.read().catch(()=>null);latest.current=fresh;setSnapshot(fresh);throw e;}finally{writing.current=false;setBusy(false);}};
 return {snapshot,error,busy,commit};
}
export function AdaptiveAthleteSetup({ledger,athlete,physiqueGoal,today,blocked,onCommit,busy=false,guided=false,finalOptions=null,onStageChange}){
 const prior=ledger.plans.at(-1),old=prior?.profile;
 const [selected,setDays]=useState(old?.days||[]),[minutes,setMinutes]=useState(old?.minutes?.[old.days[0]]||45),[differentTime,setDifferentTime]=useState(!!old&&new Set(Object.values(old.minutes)).size>1),[dayMinutes,setDayMinutes]=useState(old?.minutes||{}),[priority,setPriority]=useState(old?.priority||'balanced'),[gear,setGear]=useState(prior?.equipment||[]),[combat,setCombat]=useState(old?.combat||{}),[start,setStart]=useState(nextMonday(prior&&adaptiveActiveFrom(prior)>=today?new Date(new Date(adaptiveActiveFrom(prior)+'T12:00:00Z').getTime()+86400000).toISOString().slice(0,10):today)),[preview,setPreview]=useState(null),[confirm,setConfirm]=useState(false),[acceptLimit,setAcceptLimit]=useState(false),[error,setError]=useState('');
 const [stage,setStage]=useState(0),[customGear,setCustomGear]=useState(false),[sportDetails,setSportDetails]=useState(Object.values(old?.combat||{}).some(v=>v!=='none')),[sportsConfirmed,setSportsConfirmed]=useState(!!old),[gearConfirmed,setGearConfirmed]=useState(!!prior&&prior.equipmentSchema===2&&!prior.equipment?.includes('bench'));
 const stepTo=n=>{setStage(n);onStageChange?.();};
 const delivery=focusDelivery(preview);
 const change=fn=>v=>{fn(v);setPreview(null);setConfirm(false);setAcceptLimit(false);setError('');};
 const raw=()=>({id:prior?.id||'athlete-local',version:(prior?.version||0)+1,start,age:athlete?.age,experience:athlete?.experience,days:selected,minutes:differentTime?Object.fromEntries(selected.map(d=>[d,dayMinutes[d]||minutes])):minutes,priority,equipment:gear,combat,physiqueFocus:physiqueGoal?.goal==='performance'?[]:physiqueGoal?.focus||[],competingSoon:blocked});
 const eligible=Number.isInteger(athlete?.age)&&athlete.age>=18&&['new','some','experienced'].includes(athlete.experience)&&!blocked;
 const generate=()=>{try{if(!eligible)throw Error('Complete an adult athlete profile and resolve any fight-camp or safety restriction first.');if(!gearConfirmed)throw Error('Confirm the equipment you can actually use.');setPreview(createAdaptivePrescription(raw()));setConfirm(false);setAcceptLimit(false);setError('');if(guided)stepTo(3);}catch(e){setError(e.message);setPreview(null);}};
 const apply=async()=>{try{if(!eligible||!preview||!confirm||(delivery?.limited&&!acceptLimit))throw Error('Review and confirm the programme first.');const input=raw();if(JSON.stringify(createAdaptivePrescription(input))!==JSON.stringify(preview)){setPreview(null);setConfirm(false);if(guided)stepTo(2);throw Error('The plan inputs changed. Preview the updated programme before confirming.');}const next=appendAdaptivePlan(ledger,input,{today,confirmed:true});await onCommit(next);setPreview(null);setConfirm(false);}catch(e){setError(e.message);}};
 return <section style={stack} aria-label="Flexible training setup"><h2>Your week, your training</h2><p>Choose the time you can genuinely give to training and what you want to improve. Your existing programme and history stay intact.</p>
 {guided&&eligible?<p role="status">{['1 of 4 · Your gym week','2 of 4 · Your training focus','3 of 4 · Your combat workload','4 of 4 · Review your plan'][stage]}</p>:null}
 {!eligible?<p role="alert">Complete your age and experience in Athlete profile, and resolve any booked fight or medical restriction before using flexible training.</p>:<>
 {(!guided||stage===0)&&<>
 <fieldset><legend>Which days can you get to the gym?</legend><div style={{display:'flex',flexWrap:'wrap',gap:SP.x2}}>{WEEKDAYS.map((d,i)=><button type="button" key={d} aria-pressed={selected.includes(d)} style={{...input,width:'auto',background:selected.includes(d)?soft(C.accent):C.raise}} disabled={!selected.includes(d)&&selected.length===6} onClick={()=>change(setDays)(toggle(selected,d))}>{days[i]}</button>)}</div><p>{selected.length} days selected (1–6)</p></fieldset>
 <label>Time per gym visit<select style={input} value={minutes} onChange={e=>change(setMinutes)(Number(e.target.value))}>{[30,45,60,90].map(x=><option key={x} value={x}>{x} minutes</option>)}</select></label>
 <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={differentTime} onChange={e=>change(setDifferentTime)(e.target.checked)}/>Different lengths on different days</label>
 {differentTime&&<fieldset><legend>Time on each selected day</legend>{WEEKDAYS.filter(d=>selected.includes(d)).map(d=><label key={d} style={{display:'block',marginBottom:8}}>{days[WEEKDAYS.indexOf(d)]} gym time<select style={input} value={dayMinutes[d]||minutes} onChange={e=>change(setDayMinutes)({...dayMinutes,[d]:Number(e.target.value)})}>{[30,45,60,90].map(x=><option key={x} value={x}>{x} minutes</option>)}</select></label>)}</fieldset>}
 </>}
 {(!guided||stage===1)&&<>
 <label>Main training priority<select style={input} value={priority} onChange={e=>change(setPriority)(e.target.value)}>{PRIORITIES.map(x=><option key={x} value={x}>{({balanced:'Balanced performance',strength:'Strength',power:'Explosive power',engine:'Engine / conditioning',physique:'Physique'})[x]}</option>)}</select></label>
 <fieldset><legend>Equipment you can use</legend><p>Choose the setup you actually have. A flat bench does not establish an incline; a safe walking/running route, bike or treadmill must be confirmed for conditioning.</p><div style={{display:"flex",flexWrap:"wrap",gap:8}}>
 <button type="button" style={{...input,width:"auto"}} onClick={()=>{change(setGear)(["dumbbells","bench-flat"]);setGearConfirmed(true);}}>DUMBBELLS + FLAT BENCH</button>
 <button type="button" style={{...input,width:"auto"}} onClick={()=>{change(setGear)(["dumbbells","bench-adjustable"]);setGearConfirmed(true);}}>DUMBBELLS + ADJUSTABLE BENCH</button>
 <button type="button" style={{...input,width:"auto"}} onClick={()=>{change(setGear)(["dumbbells","bench-adjustable","barbell","rack","cable","bike","treadmill"]);setCustomGear(true);setGearConfirmed(false);}}>FULL GYM — REVIEW EQUIPMENT</button></div>
 <button type="button" style={{...input,width:'auto'}} onClick={()=>{change(setGear)([]);setGearConfirmed(true);}}>BODYWEIGHT ONLY</button>
 {guided?<button type="button" style={{...input,width:'auto'}} aria-expanded={customGear} onClick={()=>setCustomGear(v=>!v)}>{customGear?'HIDE INDIVIDUAL EQUIPMENT':'CUSTOMISE EQUIPMENT'}</button>:null}
 <p>{gear.map(equipmentLabel).join(' · ')||'No equipment selected'}</p>
 {gear.includes('bench')?<p>{LEGACY_BENCH_WARNING} <button type="button" style={input} onClick={()=>{change(setGear)(gear.filter(x=>x!=='bench'));setGearConfirmed(false);}}>CLEAR UNKNOWN BENCH</button></p>:null}
 {(!guided||customGear)&&gears.map(x=><label key={x} style={{display:'block',minHeight:44}}><input type="checkbox" checked={gear.includes(x)} onChange={()=>{const next=toggle(gear,x);change(setGear)(['bench-flat','bench-adjustable'].includes(x)&&next.includes(x)?next.filter(e=>e!=='bench'):next);setGearConfirmed(false);}}/> {equipmentLabel(x)}</label>)}
 <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={gearConfirmed} onChange={e=>{change(setGearConfirmed)(e.target.checked);}}/>I confirm the selected equipment is available (none is also valid)</label>
 </fieldset>
 </>}
 {(!guided||stage===2)&&<>
 <fieldset><legend>Sport workload outside the gym</legend><p>Tell us about skills, pads or sparring. This changes the gym dose, not your skill coaching.</p>{guided?<><button type="button" style={input} aria-pressed={sportsConfirmed&&!sportDetails&&Object.values(combat).every(v=>v==='none')} onClick={()=>{change(setCombat)({});setSportDetails(false);setSportsConfirmed(true);}}>NO COMBAT TRAINING OUTSIDE THE GYM</button><button type="button" style={input} aria-expanded={sportDetails} onClick={()=>{setSportDetails(v=>!v);setSportsConfirmed(true);}}>{sportDetails?'HIDE COMBAT DAYS':'CHOOSE MY COMBAT DAYS'}</button></>:null}{(!guided||sportDetails)&&WEEKDAYS.map((d,i)=><label key={d} style={{display:'block'}}>{days[i]}<select style={input} value={combat[d]||'none'} onChange={e=>change(setCombat)({...combat,[d]:e.target.value})}>{[['none','None'],['light','Light / skills'],['moderate','Moderate'],['hard','Hard sparring']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>)}</fieldset>
 <label>Start Monday<input type="date" min={today} style={input} value={start} onChange={e=>change(setStart)(e.target.value)}/></label>
 <button type="button" style={primary} disabled={!selected.length||busy||!gearConfirmed||(guided&&(!sportsConfirmed||(sportDetails&&!Object.values(combat).some(v=>v!=='none'))))} onClick={generate}>PREVIEW MY PLAN</button>
 </>}
 {guided&&stage<2?<button type="button" style={primary} disabled={busy||(stage===0&&!selected.length)||(stage===1&&!gearConfirmed)} onClick={()=>stepTo(stage+1)}>CONTINUE</button>:null}
 {preview&&(!guided||stage===3)&&<section style={stack} aria-label="Your training preview"><h3>First week of your 12-week plan</h3><p>{selected.length} gym {selected.length===1?'day':'days'} · {priority==='power'?'Explosive power':priority==='engine'?'Engine / conditioning':priority==='balanced'?'Balanced performance':priority}</p><p>Confirmed equipment: {preview.equipment.map(equipmentLabel).join(' · ')||'None; bodyweight foundation only'}.</p>{delivery?<aside aria-label={delivery.kind==='power'?'Power training delivery':'Training emphasis delivery'} style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:12,background:C.raise}}><strong>{delivery.kind==='power'?(delivery.limited?'Important: your power goal is not yet met':'Your actual explosive power work'):(delivery.limited?'Important: this training emphasis is limited':'Your actual training emphasis')}</strong><p>{delivery.text}</p>{delivery.kind==='power'&&delivery.stats?<p>{delivery.stats}</p>:null}{delivery.limited?<>{guided?<button type="button" disabled={busy} style={input} onClick={()=>{setPreview(null);setConfirm(false);setAcceptLimit(false);stepTo(1);}}>EDIT EQUIPMENT OR PRIORITY</button>:<p>Adjust your choices above and preview again.</p>}<label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={acceptLimit} disabled={busy} onChange={e=>setAcceptLimit(e.target.checked)}/>{delivery.kind==='power'&&delivery.blocks===0?'Accept this plan without dedicated power work':'Accept this limited training emphasis'}</label></>:null}</aside>:null}{preview.warnings.filter(w=>w!==delivery?.text).map(w=><p key={w}>{w}</p>)}{WEEKDAYS.map((d,i)=>{const s=preview.weeks[0].sessions.find(x=>x.day===d),sport=preview.profile.combat[d];return <article key={d} style={{background:C.raise,padding:12,borderRadius:RAD.s}}><strong>{dateLabel(plusDays(preview.effective,i))} · {s?s.plannedMinutes+' min gym':sport!=='none'?'Combat only':'Rest'}</strong>{sport!=='none'?<p>Combat: {({light:'Light / skills',moderate:'Moderate',hard:'Hard sparring'})[sport]}</p>:null}{s?<><p>{s.blocks.map(b=>b.variant||b.library).join(' · ')}</p>{s.warnings.map(w=><p key={w}>{w}</p>)}<details><summary>Sets, reps and timings</summary><WarmUpGuide session={s}/><p>{s.coolDownMinutes} min cool-down · {s.setupBufferMinutes} min setup</p>{s.blocks.map(b=><div key={b.id}><p>{b.variant||b.library}: {blockDose(b)}{b.cue?' · '+b.cue:''}</p><RampGuide block={b}/></div>)}</details></>:null}</article>;})}<p>Start with comfortable loads. Log what you actually do; the app will suggest progression once you have completed comparable work.</p>{finalOptions?<fieldset disabled={busy}><legend>Make it yours (optional)</legend>{finalOptions}</fieldset>:null}<label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>Use this plan from {dateLabel(preview.effective)}. Keep my previous records.</label><button type="button" style={primary} disabled={!confirm||busy||(delivery?.limited&&!acceptLimit)} onClick={apply}>CONFIRM PROGRAMME</button></section>}
 {guided&&stage>0?<button type="button" style={input} disabled={busy} onClick={()=>{setConfirm(false);setAcceptLimit(false);stepTo(stage-1);}}>BACK TO PREVIOUS TRAINING STEP</button>:null}
 </>}{error&&<p role="alert">{error}</p>}
 </section>;
}
export function AdaptiveAthleteToday({ledger,today,athlete,headHold,campHold,flag,onCommit,busy,onRest,onClock,onCancelClock,openSetup,view='today'}){
 const day=adaptiveCalendarDay(ledger,today),saved=ledger.checks?.[today],q=rhrCheck(flag),[answers,setAnswers]=useState(saved?.answers||Array(5).fill('')),[restriction,setRestriction]=useState(saved?.medicalRestriction??null),[show,setShow]=useState(false),[error,setError]=useState('');
 const effective=withRhr(answers,q),adult=Number.isInteger(athlete?.age)&&athlete.age>=18;
 const gate=resolveAthleteGate({ledger,date:today,answers:effective,medicalRestriction:restriction,headHold,campHold,adult,flag});
 const confirmed=saved&&saved.cleared===gate.cleared&&saved.level===gate.level&&saved.medicalRestriction===restriction&&saved.answers.every((x,i)=>x===effective[i]);
 const upcoming=['unplanned','programme-ended','coach-ended'].includes(day.status)?adaptiveUpcomingPlan(ledger,today):null;
 const actualGate=confirmed?gate:{cleared:false,level:'',reason:'Complete and save your readiness check first.'};
 const confirmCheck=async()=>{try{await onCommit(saveAthleteCheck(ledger,today,effective,restriction,gate));setError('');}catch(e){setError(e.message);}};
 const questions=[...CAMP_DAILY_CHECK.q,CHECK_ILL_Q];if(!q)questions[0]='Does ordinary movement feel unusually taxing today?';
 return <section style={stack} aria-label="Your flexible training day"><h2>{dateLabel(today)}</h2><p>{kind[day.trainingType]|| (day.status==='unplanned'?'Your new programme has not started yet.':day.status==='coach-ended'?'Your coach assignment has ended. Your training records are kept; choose your next plan.':'Your programme has ended.')}</p>
 {upcoming?<section aria-label="Upcoming programme preview" style={{background:C.raise,borderRadius:RAD.s,padding:12}}><h3>Programme starts {dateLabel(upcoming.start)}</h3><p>{upcoming.firstGym?'First gym workout: '+dateLabel(upcoming.firstGym.date)+'.':'No gym workout in the first seven days of this programme.'} This is a preview; today is not a scheduled workout.</p>{upcoming.days.map(d=><p key={d.date}>{dateLabel(d.date)} · {kind[d.trainingType]||'Not scheduled'}{d.session?' · '+d.session.plannedMinutes+' min':''}</p>)}</section>:null}
 {day.session&&<><p>{day.session.plannedMinutes} minutes · {day.session.blocks.length} training blocks</p>
 <fieldset style={stack}><legend>Readiness before training</legend>{questions.map((x,i)=><div key={i}><strong>{x}</strong><div style={{display:'flex',gap:8}}>{['y','n'].map(v=><button key={v} type="button" aria-label={x+' '+(v==='y'?'Yes':'No')} aria-pressed={effective[i]===v} style={{...input,background:effective[i]===v?soft(C.accent):C.raise}} disabled={i===0&&!!q} onClick={()=>setAnswers(a=>Array.from({length:5},(_,j)=>j===i?v:a[j]||''))}>{v==='y'?'Yes':'No'}</button>)}</div></div>)}
 <label>Any current medical restriction, injury preventing training, or unresolved head symptoms?<select style={input} value={restriction===null?'':restriction?'yes':'no'} onChange={e=>setRestriction(e.target.value===''?null:e.target.value==='yes')}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label>
 <button type="button" style={primary} disabled={busy||effective.length!==5||effective.some(x=>!['y','n'].includes(x))||restriction===null} onClick={confirmCheck}>SAVE READINESS CHECK</button><p role="status">{confirmed?gate.reason:'Save your check before training.'}</p></fieldset>
 <button type="button" style={input} onClick={()=>setShow(v=>!v)}>{show?'CLOSE WORKOUT':'OPEN WORKOUT'}</button>{show&&<AdaptiveWorkoutPanel ledger={ledger} session={day.session} athleteGate={actualGate} today={today} onChange={onCommit} saveBusy={busy} onRest={onRest} onClock={onClock} onCancelClock={onCancelClock} onClose={()=>setShow(false)}/>}</>}
 {view==='today'&&day.plan&&!upcoming?<section aria-label="Your training week">{adaptiveCalendarWeek(ledger,mondayOf(today)).map(d=><p key={d.date}>{dateLabel(d.date)} · {kind[d.trainingType]||d.status}</p>)}</section>:null}
 <button type="button" style={input} onClick={openSetup}>CHANGE FUTURE TRAINING PLAN</button>{error&&<p role="alert">{error}</p>}
 </section>;
}
function ShareCoachCompletion({record,controller}){
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 return <div style={{background:C.raise,borderRadius:RAD.s,padding:8}}><button type="button" style={input} disabled={busy} onClick={()=>setConfirm(x=>!x)}>{confirm?'CANCEL SHARING':'SHARE COMPLETION WITH COACH'}</button>{confirm?<><p>Share only that this exact planned session was completed. Your weights, reps, health answers, food and notes stay private.</p><button type="button" style={primary} disabled={busy} onClick={async()=>{setBusy(true);setNotice('');try{await controller.coachShareLocalCompletion({assignmentId:record.plan.coachSource.assignment,sessionId:record.id,confirmed:true});setNotice('Completion shared.');setConfirm(false);}catch{setNotice('Completion was not shared. The exact prescribed work and current coach access must be verified.');}finally{setBusy(false);}}}>CONFIRM SHARE COMPLETION</button></>:null}{notice&&<p role="status">{notice}</p>}</div>;
}
export function AdaptiveProgressPanel({ledger,today,coachController,onCommit}){
 const [notice,setNotice]=useState('');
 const records=Object.values(ledger.sessions).filter(r=>r.date<=today).sort((a,b)=>b.date.localeCompare(a.date));
 return <section style={stack} aria-label="Flexible training progress"><h2>Your training history</h2><p>{records.filter(r=>r.status==='completed').length} completed workouts · {records.filter(r=>r.status==='stopped').length} ended early</p>{records.map(r=>{
  const p=ledger.plans.find(x=>x.version===r.plan.version&&x.id===r.plan.id);
  const shareable=!!coachController?.coachLocalAvailable&&r.status==='completed'&&r.dose.actualDose==='normal'&&!!r.plan.coachSource&&!p?.coachEndedFrom;
  return <article key={r.id}><strong>{dateLabel(r.date)} · {r.status}</strong><p>Plan version {r.plan.version} · {r.dose.actualDose} dose · {Object.values(r.sets).filter(x=>x.completed).length} sets logged</p>{r.plan.coachSource?<p>Coach-assigned workout{p?.coachEndedFrom?' · access ended':''}</p>:null}{shareable?<ShareCoachCompletion record={r} controller={coachController}/>:null}{r.status==='started'&&p?.coachEndedFrom&&onCommit?<button type="button" style={input} onClick={async()=>{try{await onCommit(stopAdaptiveSession(ledger,r.id,'other'));setNotice('Partial workout kept.');}catch(e){setNotice(e.message);}}}>KEEP PARTIAL RECORD AND CLOSE</button>:null}</article>;
 })}{notice&&<p role="status">{notice}</p>}</section>;
}
