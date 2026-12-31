// Synthetic workout proof only. Uses the same app palette, rest clock,
// approved exercise clips and ledger as the eventual athlete workflow.
import React,{useState,useEffect} from 'react';
import {LiftTempoControls} from './lift-tempo-ui.jsx';
import {cancelActiveLiftTempo} from './lift-tempo.js';
import {C,FS,RAD,SP,soft} from './ui.jsx';
import {adaptiveCoachingCue,adaptiveEffortLabel} from './adaptive-coaching-cues.js';
import {loadStepKey,loadStepLabel,validLoadStep,rememberAdaptiveLoadStep,clearAdaptiveLoadStep} from './adaptive-load-steps.js';
import {WarmUpGuide,RampGuide} from './adaptive-preparation-ui.jsx';
import {ShowMe} from './showme.jsx';
import {markActualHRWorkoutStart,actualHRWorkoutStart} from "./native-workout-heart-rate.js";
import {useAutoWorkoutHR,WorkoutHeartRateSummary} from "./native-workout-heart-rate-ui.jsx";
import {NativeWorkoutSensors,stopNativeSensorsForWorkout} from './native-sensor-runtime.jsx';
import {ADAPTIVE_CATALOG,TEACHES,exerciseAvailable,LEGACY_BENCH_WARNING} from './adaptive-catalog.js';
import {TeachMe} from './youth-pathway/teach-ui.jsx';
import {learningNow,learningState,startLearning,endLearning,practiseInWorkout,practisedIn} from './adaptive-learning.js';
import {STUDIO_UNIFORM} from './studio-uniform.js';
import {beginAdaptiveSession,adaptivePreviousContext,adaptiveProgressionAdvice,logAdaptiveSet,undoAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,stopAdaptiveSession,completeAdaptiveSession} from './adaptive-ledger.js';
const stack={display:'grid',gap:SP.x3,fontSize:FS.body};
const button={width:'100%',fontFamily:'inherit',fontSize:'inherit',lineHeight:'inherit',fontWeight:'inherit',minHeight:48,borderRadius:RAD.s,border:'1px solid '+C.ring,padding:SP.x2,color:C.chalk,background:C.raise};
const primary={...button,background:C.accent,color:C.on,fontWeight:800};
const field={...button,boxSizing:'border-box'};
const num=v=>v===''?null:Number(v);
const label=(b)=>b.reps?b.reps.join('–')+' reps':b.holdSeconds?b.holdSeconds+' seconds':b.distanceM+' metres';
const readLabel={G:'Ready',Y:'Reduced day',R:'Recovery only',ill:'Ill / do not train'};
function SetEntry({block:b,index,actual,onSave,onUndo,onRest,readOnly,pairedRest=null,paired=false,tempoAllowed=false}){
 const [weight,setWeight]=useState(actual?.weight??''),[value,setValue]=useState(actual?.reps??actual?.seconds??actual?.distanceM??''),[rir,setRir]=useState(actual?.rir??'');
 const target=b.reps?'Reps':b.holdSeconds?'Seconds held':'Metres carried';
 const prefix=`${b.variant||b.library}, set ${index+1}`;
 return <fieldset style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:SP.x2}}><legend>Set {index+1} · {label(b)}{b.side==='four-directions'?' each of four directions':b.unilateral?' each side':''}</legend>
  {readOnly?<p>{actual?.completed?`Logged: ${actual.weight??'—'} kg · ${actual.reps??actual.seconds??actual.distanceM}`:'Not completed'}</p>:<div style={stack}>
   {b.unloaded?<p>Bodyweight only — no external load.</p>:b.reps&&<label>Weight (kg, optional){['pushup','ring-row','lunge','calf','deadbug','pullup','floor-calf'].includes(b.id)?' — enter 0 if bodyweight only':''}<input style={field} type="number" min="0" step="0.1" aria-label={prefix+' weight kg'} value={weight} onChange={e=>setWeight(e.target.value)}/></label>}
   <label>{target}{b.side==='four-directions'?' per direction (log the shortest hold)':b.unilateral?' per side (use the lower completed amount)':''}<input style={field} type="number" min="1" aria-label={prefix+' '+target} value={value} onChange={e=>setValue(e.target.value)}/></label>
   {b.effort?.method==='rir'&&<label>Reps left in reserve (optional)<input style={field} type="number" min="0" max="10" aria-label={prefix+' RIR'} value={rir} onChange={e=>setRir(e.target.value)}/></label>}
   {tempoAllowed&&!actual?.completed&&b.reps&&b.tempo?<LiftTempoControls allowed reps={b.reps} tempo={b.tempo} unilateral={b.unilateral}/>:null}
   <button type="button" style={actual?.completed?{...button,background:soft(C.accent)}:primary} onClick={()=>{cancelActiveLiftTempo();onSave({exerciseId:b.id,index,kg:num(weight),reps:b.reps?num(value):null,rir:num(rir),seconds:b.holdSeconds?num(value):null,distanceM:b.distanceM?num(value):null,completed:true})}}>{actual?.completed?'UPDATE LOGGED SET':'LOG SET'}</button>
   {actual?.completed&&onUndo?<button type="button" style={button} onClick={async()=>{if(await onUndo({exerciseId:b.id,index})){setWeight('');setValue('');setRir('');}}}>UNDO THIS SET</button>:null}
   {onRest&&(paired?pairedRest!==null:index<b.sets-1)&&<button style={button} type="button" onClick={()=>{cancelActiveLiftTempo();onRest(paired?pairedRest:b.alternateWith?Math.max(120,b.restSeconds):b.restSeconds)}}>START {paired?pairedRest:b.alternateWith?Math.max(120,b.restSeconds):b.restSeconds}S REST{paired&&pairedRest===60?' AND SWITCH':''}</button>}
   {onRest&&paired&&pairedRest===60&&<button style={button} type="button" onClick={()=>{cancelActiveLiftTempo();onRest(120)}}>START 120S REST IF STAYING ON THIS LIFT</button>}
  </div>}</fieldset>;
}
function PreviousExercise({ledger,block,date,readiness,readOnly,onRemember,onClear}){
 const key=loadStepKey(block.id),saved=key?ledger.loadSteps?.[key]:undefined;
 const [step,setStep]=useState(saved??''),[fixedLoad,setFixedLoad]=useState(false);
 useEffect(()=>{setStep(saved??'');},[saved,key]);
 const previous=adaptivePreviousContext(ledger,block.id,date);
 const {suggestion,benchmarkDate,context}=adaptiveProgressionAdvice(ledger,block.id,date,block,{readiness,increment:step===''?null:Number(step),fixedLoad});
 const contextText={
  'first-bodyweight':'No comparable set recorded yet. Start with comfortable controlled bodyweight reps, stop before technique changes and record what you actually complete.',
  'first-record':'Start with a light weight you can control. Warm up, then increase only in small steps until you can complete the planned reps and still have the requested reps left. Record the working weight, reps and effort.',
  'older-history':'Your matching history is older than two weeks. It is useful context, not a new load recommendation. Re-establish a comfortable working load for this dose.',
  'missing-log':'A scheduled exposure has no matching log. If you trained elsewhere, your history here is still incomplete. Re-establish a manageable load before progressing.',
  'newer-clean-other-dose':'You have completed this lift more recently with a different set and rep scheme. The older repeat is not a useful target. Warm up and choose a manageable load within today’s reps and reserve; no automatic increase is suggested.',
  'finished-before-stop':'You finished this lift before a recent session was cut short, and did more than the older record. The older repeat is not a useful target. Warm up and choose a manageable load within today’s reps and reserve; no automatic increase is suggested.',
  'different-plan':'This is a new programme. Start light, warm up in small steps and choose a weight that leaves the requested reps in hand. Your old record is for reference only.',
  'phase-change':'Your training phase changed. Start light and work up only to a weight that leaves the requested reps in hand today. Do not increase just because the phase changed.',
  'different-variant':'This exercise variation is different. Do not transfer the old weight. Start light and work up to today’s planned reps while keeping the requested reps in hand.',
  'different-dose':'Today’s sets, reps or rest differ from your last logged work. Start light and work up only while you can complete today’s reps with the requested reps left. Your previous record is a reference, not a starting-weight instruction.',
  'unsuccessful-different-dose':'The intervening prescription was not fully confirmed at the target effort. Re-establish today’s comfortable load before progressing.',
  'planned-recovery':'A planned recovery period separates these workouts. Today’s targets are different; start light and work up only to a comfortable load for today’s reps and effort.',
  'reduced-or-incomplete':'The last relevant session was reduced, recovery-only or incomplete. Re-establish a manageable working load; do not make up missed work.',
  'stopped-symptoms':'The previous session was stopped for pain or illness. Do not use it as a load benchmark; follow the clearance and readiness guidance before training.',
  'current-set-below-target':'Your logged set did not meet today’s reps or effort. Do not increase. Use an easier load if you can train comfortably, or stop if form or symptoms are a concern.',
  'unconfirmed-sets':'Your previous sets did not establish a reliable working weight. Start light, keep the requested reps in hand and log your actual weight, reps and effort. Do not force an increase.'
 }[context];
 if(!previous)return !readOnly&&contextText?<p aria-label="Starting load guidance">{contextText}</p>:null;
 const microStep=suggestion?.kg>0?Math.floor(suggestion.kg*5+1e-8)/100:0;
 const microAdvice=microStep>=0.01?` If the equipment safely allows it, confirm a change of ${microStep} kg or less (5% of this logged load, rounded down). Otherwise keep this load and review with a coach.`:' Otherwise keep this load and review a suitable alternative with a coach.';
 const description=suggestion&&({
  increase:`Suggested starting load: ${suggestion.kg} kg (small increase). Only if today's form and effort are appropriate.`,
  'trial-increase':`Two comparable top-range sessions support an optional first-set trial of ${suggestion.kg} kg. Rehearse with light weight first. Aim for ${suggestion.targetReps} controlled reps, stopping early and returning to your previous load if you cannot maintain the prescribed reserve or technique. Never force the increase.`,
  reduce:`Suggested starting load: ${suggestion.kg} kg (small reduction). Targets or effort were missed in two comparable sessions; stop if symptoms or form deteriorate.`,
  reps:`${suggestion.kg===0?'Keep the same bodyweight variation':'Keep '+suggestion.kg+' kg'} and aim to bring lower-rep sets toward ${suggestion.targetReps} comfortable reps, within the prescribed range. Do not force reps or shorten rest.`,
  'quality-reps':`Aim for ${suggestion.targetReps} comfortable controlled reps, without adding weight. Stop early if form changes.`,
  'quality-review':'Top-range bodyweight reps logged. Keep clean reps in reserve; follow the next planned rep range only when comfortable. Review a harder variation in a future plan, not an automatic weight increase.',
  'review-easier':'Targets or effort were missed in two comparable sessions. Choose an easier load or variation and review recovery; do not force a progression.',
  'bridge-reps':`Keep ${suggestion.kg} kg. If you still have the prescribed reserve and clean technique, try ${suggestion.targetReps} reps within this block's existing time. Do not shorten rests, add sets or force reps.${microAdvice}`,
  'bridge-tempo':`Keep ${suggestion.kg} kg and ${suggestion.targetReps} reps. Try deliberately controlled reps of about ${suggestion.secondsPerRep} seconds each, without sacrificing range, reserve or rest. If you already use this pace or it feels too demanding, repeat the comfortable version and review the next step; this is not automatic permission to add weight.`,
  'bridge-control':`Keep ${suggestion.kg} kg and aim for ${suggestion.targetReps} comfortable, consistent reps with better control and reserve. There is no room for extra reps or slower tempo in this block. If already comfortable, review a smaller available weight step or an alternative future plan; never force the ${suggestion.increment} kg jump.`,
  'repeat-recovery-interruption':`You completed your planned recovery work and had one missed or easier workout. Repeat the matching ready-day load of ${suggestion.kg} kg for up to ${suggestion.targetReps} controlled reps. Warm up first, keep today’s reserve, and use less or stop if needed. No increase today.`,
  'repeat-visit-size':`Your more recent session of this same lift supports today’s smaller or compatible dose. After warming up, repeat ${suggestion.kg} kg for up to ${suggestion.targetReps} controlled reps per set only while keeping the prescribed reserve. Use less if necessary. No increase today.`,
  'repeat-calibration':`Today’s work is no harder than the matching exercise you logged. After a light warm-up, you may repeat ${suggestion.kg} kg for up to ${suggestion.targetReps} reps per set. Use less if necessary and keep today’s requested reps in hand. Do not increase today.`,
  'repeat-interruption':`After one missed or easier workout, repeat your last matching ready-day load: ${suggestion.kg} kg for up to ${suggestion.targetReps} controlled reps per set. Warm up first; use less weight or stop if today's reserve or form is not there. Do not increase today.`,
  'boundary-rep':`After your completed planned recovery work, keep ${suggestion.kg} kg and aim for up to ${suggestion.targetReps} controlled reps per set. Only try the extra rep if you still have today’s prescribed reserve and clean form. Do not add weight, sets or shorten rest; repeat the previous reps or go easier if needed.`,
  'repeat-boundary':`Repeat ${suggestion.kg} kg for ${suggestion.targetReps} controlled reps per set at the prescribed reserve. This matches your last completed normal dose before the schedule or phase change. Do not increase today; use an easier load if needed.`,
  'repeat-top':`Repeat ${suggestion.kg} kg at the top of your planned rep range only while keeping the prescribed reserve. A second comparable session is needed before reviewing the larger weight change.${microAdvice}`,
  'review-step':`Keep ${suggestion.kg} kg for now. The confirmed ${suggestion.increment} kg jump is too large for the available evidence. Never force the bigger jump.${microAdvice}`,
  'fixed-repeat':`Only the current weight is available today. Repeat ${suggestion.kg} kg within the planned rep range with comfortable reserve; record another matching session before extending the range.`,
  'fixed-reps':`Keep ${suggestion.kg} kg. Try up to ${suggestion.targetReps} controlled reps only if the prescribed reserve remains and the existing time allows. Do not shorten rests or add sets.`,
  'fixed-review':`Keep ${suggestion.kg} kg and the prescribed rep range. The next additional reps or slower tempo cannot be justified within this dose. Review a different future exercise or available equipment with your coach; do not force more work.`,
  'confirm-step':`Top-range sets logged at ${suggestion.kg} kg. Confirm the smallest available change. Larger jumps need more evidence of comfortable performance; don't force a jump or guess the equipment step.`,
  hold:`Repeat or use an easier load/variation; last logged ${suggestion.kg} kg. Keep the prescribed effort and range; never force reps.`
 })[suggestion.kind];
 return <div aria-label="Previous exercise record" style={{background:C.raise,padding:8,borderRadius:RAD.s}}><strong>Last logged · {previous.date}</strong>{previous.variant&&previous.variant!==(block.variant??null)?<p>Previous variation: {previous.variant}. Historical record only; do not transfer that weight.</p>:null}<p>{previous.status} · {previous.dose} dose</p>{previous.sets.map(s=><p key={s.index}>Set {s.index+1}: {s.weight==null?'':s.weight+' kg · '}{s.reps!=null?s.reps+' reps':s.seconds!=null?s.seconds+'s':s.distanceM+'m'}</p>)}{description&&!readOnly?<>{benchmarkDate&&benchmarkDate!==previous.date?<p>Based on your matching ready-day record from {benchmarkDate}, not the latest logged session.</p>:null}<p>{description}</p></>:null}{!description&&contextText&&!readOnly?<p>{contextText}</p>:null}{!readOnly&&(fixedLoad||suggestion?.kg>0||suggestion?.kind==='review-easier')&&block.loadingIntent!=='primary-strength'&&block.effort?.method==='rir'&&!block.unloaded&&['strength','accessory'].includes(block.kind)&&(fixedLoad||previous.sets.every(s=>Number.isFinite(s.weight)&&s.weight>0))?<label style={{display:'flex',gap:8,minHeight:44,alignItems:'center'}}><input type="checkbox" aria-label={(block.variant||block.library)+": only this weight is available today"} checked={fixedLoad} onChange={e=>setFixedLoad(e.target.checked)}/>Only this weight is available today</label>:null}{suggestion&&!readOnly&&!fixedLoad&&['confirm-step','increase','trial-increase','bridge-reps','bridge-tempo','bridge-control','repeat-top','review-step','reduce','review-easier'].includes(suggestion.kind)&&block.effort?.method==='rir'&&!block.unloaded&&previous.sets.every(s=>s.weight>0)?<div><label>Smallest available weight change (kg, optional)<input type="number" min="0.01" step="0.01" value={step} onChange={e=>setStep(e.target.value)} style={field} aria-label={(block.variant||block.library)+' available weight increment kg'}/></label>{key&&onRemember?<><p>{saved!==undefined?'Saved for '+loadStepLabel(key)+'. Update it if the equipment changes.':'Save the actual smallest change for '+loadStepLabel(key)+' so you do not need to enter it next time.'}</p><button type="button" style={button} disabled={!validLoadStep(Number(step))||Number(step)===saved} onClick={()=>onRemember(Number(step))}>SAVE WEIGHT CHANGE</button>{saved!==undefined&&onClear?<button type="button" style={button} onClick={()=>onClear()}>FORGET SAVED CHANGE</button>:null}</>:null}</div>:null}</div>;
}
function TimedEntry({block:b,actual,onSave,readOnly}){
 const [seconds,setSeconds]=useState(actual?.seconds??'');
 return <div style={stack}><p>{b.intervals?`${b.intervals.count} intervals · ${b.intervals.workSeconds}s work / ${b.intervals.restSeconds}s recovery`:`${b.minutes} min planned`}</p>{readOnly?<p>{actual?.completed?`Logged ${actual.seconds}s`:'Not completed'}</p>:<><label>Actual seconds<input aria-label={b.library+' actual seconds'} type="number" style={field} min="1" value={seconds} onChange={e=>setSeconds(e.target.value)}/></label><button type="button" style={primary} onClick={()=>onSave({exerciseId:b.id,seconds:num(seconds),completed:true})}>{actual?.completed?'UPDATE LOGGED BLOCK':'LOG BLOCK'}</button></>}</div>;
}
function IntervalRow({block:b,index,actual,onSave,readOnly}){
 const [work,setWork]=useState(actual?.workSeconds??''),[recovery,setRecovery]=useState(actual?.recoverySeconds??'');
 const last=index===b.intervals.count-1,prefix=b.library+' interval '+(index+1);
 return <fieldset style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:SP.x2}}><legend>Interval {index+1} · {b.intervals.workSeconds}s work{last?' · last interval':' / '+b.intervals.restSeconds+'s recovery'}</legend>
 {readOnly?<p>{actual?.completed?actual.workSeconds+'s work'+(last?'':' · '+actual.recoverySeconds+'s recovery'):'Not logged'}</p>:<>
  <label>Actual work seconds<input type="number" min="1" step="1" aria-label={prefix+' work seconds'} style={field} value={work} onChange={e=>setWork(e.target.value)}/></label>
  {last?null:<label>Actual recovery seconds<input type="number" min="0" step="1" aria-label={prefix+' recovery seconds'} style={field} value={recovery} onChange={e=>setRecovery(e.target.value)}/></label>}
  <button type="button" style={primary} onClick={()=>onSave({exerciseId:b.id,index,workSeconds:num(work),recoverySeconds:last?0:num(recovery),completed:true})}>{actual?.completed?'UPDATE INTERVAL':'LOG INTERVAL'}</button>
 </>}
 </fieldset>;
}
function IntervalEntry({block,actual,onSave,readOnly}){
 return <div style={stack}><p>{block.intervals.count} intervals · {block.intervals.workSeconds}s work / {block.intervals.restSeconds}s recovery. Record what you really did; the clock does not log the intervals.</p>{actual&&(!actual.intervals||actual.legacyElapsed)?<p>Earlier elapsed-time log ({actual.legacyElapsed?.seconds??actual.seconds}s) is retained separately and does not verify individual intervals.</p>:null}
 {Array.from({length:block.intervals.count},(_,i)=><IntervalRow key={i} block={block} index={i} actual={actual?.intervals?.[i]} onSave={onSave} readOnly={readOnly}/>)}
 {actual?.intervals&&<p role="status">{Object.values(actual.intervals).filter(x=>x.completed).length} of {block.intervals.count} logged. {actual.completed?(actual.metPrescription?'Prescribed work and recovery recorded.':'Actual work differs from prescription and stays in your history.'):'Partial interval log.'}</p>}
 </div>;
}
// The saved dose is authoritative. Group only reciprocal upper-lift pairs,
// with the larger set count first so an unequal pair never ends with two
// consecutive sets of that lift on a 60-second switch timer.
export function adaptiveWorkoutGroups(blocks){
 const used=new Set(),groups=[];
 for(const b of blocks){
  if(used.has(b.id))continue;
  const partner=blocks.find(x=>x.id===b.alternateWith&&x.alternateWith===b.id);
  const paired=partner&&!used.has(partner.id)&&b.kind==='strength'&&partner.kind==='strength'&&b.pattern!==partner.pattern&&['push','pull'].includes(b.pattern)&&['push','pull'].includes(partner.pattern)&&Number.isInteger(b.sets)&&Number.isInteger(partner.sets)&&b.sets>0&&partner.sets>0;
  if(!paired){groups.push({blocks:[b],sequence:null});used.add(b.id);continue;}
  const pair=b.sets>=partner.sets?[b,partner]:[partner,b],sequence=[];
  for(let i=0;i<Math.max(...pair.map(x=>x.sets));i++)for(const lift of pair)if(i<lift.sets)sequence.push({block:lift,index:i});
  groups.push({blocks:pair,sequence});pair.forEach(x=>used.add(x.id));
 }
 return groups;
}
export function adaptiveWorkoutNextAction(groups,actual){
 const done=b=>practisedIn(actual,b.id)||(b.sets?Array.from({length:b.sets},(_,i)=>actual?.sets?.[b.id+':'+i]?.completed===true).every(Boolean):actual?.blocks?.[b.id]?.completed===true);
 for(const g of groups)if(g.sequence){const next=g.sequence.find(({block,index})=>!actual?.sets?.[block.id+':'+index]?.completed);if(next)return next;}
 else if(!done(g.blocks[0]))return {block:g.blocks[0],index:null};
 return undefined;
}
export function AdaptiveWorkoutPanel({ledger,session,onChange,onRest,onClose,saveBusy=false,athleteGate=null,headHold=true,today=null,onClock,onCancelClock}){
 const [readiness,setReadiness]=useState(''),[cleared,setCleared]=useState(false),[notice,setNotice]=useState(''),[clip,setClip]=useState(null),[teach,setTeach]=useState(null),[stop,setStop]=useState(''),[open,setOpen]=useState(null),[resumed,setResumed]=useState(false);
 const actual=ledger.sessions[session.id],closed=actual&&actual.status!=='started',real=athleteGate!==null;
 const archivedPlan=ledger.plans.find(p=>p.weeks.some(w=>w.sessions.some(s=>s.id===session.id)));
 const archivedGear=archivedPlan?.equipment||[];
 const catalogue=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
 const rank={G:0,Y:1,R:2},allowed=!real||athleteGate.cleared===true&&today===session.date&&rank[athleteGate.level]!==undefined&&(!actual||rank[athleteGate.level]<=rank[actual.readiness]&&(!athleteGate.returning||actual.dose.returningAfterBreak||actual.readiness==='R'));
 const writable=resumed&&allowed;
 useAutoWorkoutHR(session.id,real&&writable&&actual?.status==="started");
 const finishSensors=(completed=false)=>{if(real)stopNativeSensorsForWorkout(session.id,{completed,startMs:actualHRWorkoutStart(session.id),endMs:Date.now()}).then(result=>{if(!result.stopped)setNotice("Workout record saved. A sensor capture could not stop; open Measurements to stop it manually.");}).catch(()=>setNotice("Workout record saved. Check the sensor capture in Measurements."));};
 useEffect(()=>{if(real&&!allowed){onCancelClock?.(session.id);if(actual?.status==="started")finishSensors();}},[real,allowed,session.id,actual?.status]);
 const startClock=b=>{if(writable&&onClock?.(b,session.id)===false)setNotice('An existing timer is open. Finish or close it before starting another.');};
 const localBusy=React.useRef(false);const operate=async fn=>{if(localBusy.current||saveBusy)return false;localBusy.current=true;try{const next=fn(ledger);await onChange(next);setNotice('');return true;}catch(e){setNotice(e.message);return false;}finally{localBusy.current=false;}};
 const start=async()=>{if(real&&!allowed)return;const started=Date.now(),first=!actual;if(await operate(l=>beginAdaptiveSession(l,session.date,real?{today,readiness:athleteGate.level,cleared:athleteGate.cleared,medicalHold:!athleteGate.cleared,returningAfterBreak:athleteGate.returning===true}:{today:session.date,readiness,cleared}))){if(real&&first)markActualHRWorkoutStart(session.id,started);setResumed(true);}};
 const date=actual?.date||session.date;
 const blockDone=b=>practisedIn(actual,b.id)||(b.sets?Array.from({length:b.sets},(_,i)=>actual?.sets?.[b.id+':'+i]?.completed===true).every(Boolean):actual?.blocks?.[b.id]?.completed===true);
 const currentBlocks=actual?.dose.blocks||[];
 const groups=adaptiveWorkoutGroups(currentBlocks);
 const nextAction=adaptiveWorkoutNextAction(groups,actual);
 const done=currentBlocks.filter(blockDone).length,nextBlock=nextAction?.block;
 const pairingFor=b=>groups.find(g=>g.sequence&&g.blocks.some(x=>x.id===b.id));
 const pairedRestFor=(g,b,i)=>{if(!g?.sequence)return null;const at=g.sequence.findIndex(x=>x.block.id===b.id&&x.index===i),next=g.sequence[at+1];return next?next.block.id===b.id?120:60:null;};

 const nextRefs=React.useRef({});
 const openNext=()=>{if(!nextBlock||closed||!writable)return;setOpen(nextBlock.id);const article=nextRefs.current[nextBlock.id];article?.querySelector('h4')?.focus({preventScroll:true});article?.scrollIntoView?.({block:'start',behavior:'smooth'});};

 return <section style={stack} aria-label={real?"Adaptive workout":"Synthetic adaptive workout"}>
  <h3>{real?"Your workout":"Workout test"} · {date}</h3>{real?null:<p>Fictional training data only. This is not a clearance or a workout for a real athlete.</p>}
  <button type="button" style={button} onClick={onClose}>BACK TO PLAN</button>
  {real&&!closed&&(!actual||!writable)?<div style={stack}><p>{athleteGate.reason}{actual&&!allowed?" Stop and retain your earlier work if readiness worsened.":""}</p><button type="button" style={primary} disabled={!allowed||saveBusy} onClick={start}>{actual?"RESUME WORKOUT":"START WORKOUT"}</button></div>:null}
  {!real&&!closed&&(!actual||!resumed)?<div style={stack}><label>Simulated readiness<select style={field} value={readiness} onChange={e=>setReadiness(e.target.value)}><option value="">Choose readiness</option>{Object.entries(readLabel).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label><label><input type="checkbox" checked={cleared} onChange={e=>setCleared(e.target.checked)}/>Simulate clearance from the app safety pathway</label><button type="button" style={primary} disabled={!readiness||!cleared||saveBusy} onClick={start}>{actual?'RESUME TEST WORKOUT':'START TEST WORKOUT'}</button>{actual&&<p>Previous dose: {actual.dose.actualDose}. A worse readiness selection cannot resume the earlier dose.</p>}</div>:null}
  {actual&&<>{real&&closed?<WorkoutHeartRateSummary workoutId={session.id} startMs={actualHRWorkoutStart(session.id)}/>:null}{real?<NativeWorkoutSensors workoutId={session.id} workoutPhase={actual.status==="completed"?"completed":closed||!allowed?"closed":writable?"started":"unstarted"} exerciseId={nextBlock?.id} setIndex={nextAction?.index}/>:null}{!closed&&writable&&currentBlocks.length>0?<aside aria-label="Workout next action" style={{...stack,background:C.raise,border:'1px solid '+C.ring,borderRadius:RAD.m,padding:SP.x3}}><strong>{done} of {currentBlocks.length} exercises logged</strong>{nextBlock?<><p style={{margin:0}}>Next: <strong>{nextBlock.variant||nextBlock.library}{nextAction.index!==null?' · set '+(nextAction.index+1):''}</strong></p><p style={{margin:0}}>{nextBlock.sets&&learningNow(ledger,nextBlock.id)?'practice today, not sets':nextBlock.sets?nextBlock.sets+(nextBlock.sets===1?' set · ':' sets · ')+label(nextBlock):nextBlock.intervals?nextBlock.intervals.count+' intervals':nextBlock.minutes+' min'}{nextBlock.sets&&learningNow(ledger,nextBlock.id)?'':nextBlock.sets?pairingFor(nextBlock)?' · alternate with partner; 60s between lifts, 120s if staying on one lift':' · rest '+(nextBlock.alternateWith?Math.max(120,nextBlock.restSeconds):nextBlock.restSeconds)+'s':''}</p><button type="button" style={primary} onClick={openNext}>OPEN NEXT EXERCISE</button></>:<p style={{margin:0}}>All planned exercises are logged. Review your records and finish when ready.</p>}</aside>:null}<p role="status">Recorded dose: {actual.dose.actualDose} · {actual.status}</p>{actual.dose.note&&<p>{actual.dose.note}</p>}<WarmUpGuide session={actual.dose}/>{archivedPlan?.equipmentSchema!==2&&archivedGear.includes('bench')?<p role="note">{LEGACY_BENCH_WARNING}</p>:null}
   {groups.map(g=><section key={g.blocks.map(x=>x.id).join(':')} aria-label={g.sequence?'Alternating press and pull pair':undefined} style={g.sequence?{...stack,border:'1px solid '+C.ring,borderRadius:RAD.m,padding:SP.x2}:undefined}>{g.sequence&&<><h3>ALTERNATING PAIR</h3><p><strong>A: {g.blocks[0].variant||g.blocks[0].library}</strong> · {g.blocks[0].sets} sets<br/><strong>B: {g.blocks[1].variant||g.blocks[1].library}</strong> · {g.blocks[1].sets} sets</p><p>One set of A, rest 60 seconds, one set of B, rest 60 seconds, repeat in order. Start with A. If you stay on the same lift, rest at least 120 seconds. Rest longer if needed. Log each actual set; do not add missed sets.</p></>}{g.blocks.map(b=><article key={b.id} ref={el=>{if(el)nextRefs.current[b.id]=el;else delete nextRefs.current[b.id];}} style={{border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x3,scrollMarginTop:16}}><h4 tabIndex={-1}>{b.variant||b.library}</h4>{archivedPlan?.equipmentSchema!==2&&!exerciseAvailable(catalogue.get(b.id),archivedGear)?<p role="note">Older prescription: current equipment capability is unconfirmed. Only proceed if that exact safe setup is confirmed; otherwise stop and review the future programme. Historical records remain unchanged.</p>:null}{b.loadingIntent==='primary-strength'?<p>Primary strength work — use the prescribed preparation and full rest.</p>:b.loadingIntent==='secondary-strength'?<p>Moderate support exposure — do not match the heavier day’s load.</p>:null}{adaptiveEffortLabel(b)&&<p>{adaptiveEffortLabel(b)}</p>}{b.effort?.cue&&<p>{b.effort.cue}</p>}<p>{adaptiveCoachingCue(b,catalogue.get(b.id))}</p>{b.rampPrep?.length?<p>Before work sets: {b.rampPrep.reduce((n,r)=>n+r.seconds,0)}s preparation included. Open the set details for the steps.</p>:null}{b.sets&&<PreviousExercise key={b.id+session.date} ledger={ledger} block={b} date={session.date} readiness={actual.readiness} readOnly={closed||!writable} onRemember={step=>operate(l=>rememberAdaptiveLoadStep(l,b.id,step))} onClear={()=>operate(l=>clearAdaptiveLoadStep(l,b.id))}/>}{b.clip&&STUDIO_UNIFORM[b.clip]&&<button type="button" style={button} onClick={()=>setClip(b.clip)}>SHOW ME</button>}{TEACHES[b.id]&&!learningNow(ledger,b.id)?<button type="button" style={button} aria-expanded={teach===b.id} onClick={()=>setTeach(teach===b.id?null:b.id)}>{teach===b.id?'HIDE THE STEPS':'NEW TO YOU? TEACH ME'}</button>:null}{teach===b.id&&!learningNow(ledger,b.id)?<><TeachMe move={TEACHES[b.id]} title={b.variant||b.library} age={18} today={null} preview onBack={()=>setTeach(null)}/>{b.sets&&!closed&&!learningState(ledger,b.id)?<button type="button" style={primary} disabled={!writable||saveBusy} onClick={async()=>{if(await operate(l=>startLearning(l,[b.id],date)))setTeach(null);}}>TEACH ME THIS INSTEAD OF THE SETS</button>:null}</>:null}
    {b.sets&&!closed&&learningNow(ledger,b.id)||practisedIn(actual,b.id)?<div style={stack} aria-label={'Practice in place of the sets: '+(b.variant||b.library)}><p>{practisedIn(actual,b.id)?'Today was practice, so these sets stay shut.':'You’re learning this one, so today is practice, not the planned sets. They open when you’ve passed every step.'}</p>{learningNow(ledger,b.id)&&!closed?<TeachMe move={TEACHES[b.id]} title={b.variant||b.library} practices={ledger.learning[b.id].days} age={18} today={date} busy={saveBusy||!writable} onBack={null} onPractice={p=>operate(l=>practiseInWorkout(l,session.id,b.id,{good:p.good,watched:p.adult,headHold}))}/>:null}{!closed&&!practisedIn(actual,b.id)?<button type="button" style={button} disabled={!writable||saveBusy} onClick={()=>operate(l=>endLearning(l,[b.id],date))}>I KNOW THIS ONE AFTER ALL</button>:null}{!closed&&!practisedIn(actual,b.id)?<p>If you do know it, the app starts it again from a light weight. It won’t go by what you lifted before.</p>:null}</div>:null}
    {b.sets&&(practisedIn(actual,b.id)||!closed&&learningNow(ledger,b.id))?null:<button type="button" style={button} aria-expanded={open===b.id} onClick={()=>setOpen(open===b.id?null:b.id)}>{open===b.id?'HIDE DETAILS':b.sets?`LOG ${b.sets} SET${b.sets===1?'':'S'}`:b.intervals?'LOG INTERVALS':'LOG TIME'}</button>}
    {!b.sets&&onClock&&!closed&&<button type="button" style={button} disabled={!writable||saveBusy} onClick={()=>startClock(b)}>{b.intervals?'START INTERVAL CLOCK':'START WORK CLOCK'}</button>}
    {real&&!closed&&writable&&!b.sets&&(b.intervals||b.kind==='aerobic'||b.kind==='conditioning')?<WorkoutHeartRateSummary workoutId={session.id} blockId={b.id}/>:null}
    {open===b.id&&!(b.sets&&(practisedIn(actual,b.id)||!closed&&learningNow(ledger,b.id)))&&(b.sets?<div style={stack}><RampGuide block={b}/>{Array.from({length:b.sets},(_,i)=><SetEntry key={b.id+':'+i} block={b} index={i} actual={actual.sets[b.id+':'+i]} onSave={entry=>operate(l=>logAdaptiveSet(l,session.id,entry))} onUndo={entry=>operate(l=>undoAdaptiveSet(l,session.id,entry))} onRest={onRest?seconds=>real?onRest(seconds,session.id):onRest(seconds):null} paired={!!g.sequence} pairedRest={pairedRestFor(g,b,i)} tempoAllowed={real&&writable&&!closed&&!saveBusy&&['G','Y'].includes(actual.readiness)&&['G','Y'].includes(athleteGate.level)&&(!g.sequence||nextAction?.block.id===b.id&&nextAction.index===i)&&!Array.from({length:i},(_,j)=>actual.sets[b.id+':'+j]?.completed===true).includes(false)} readOnly={closed||!writable}/>)}</div> : b.intervals?<IntervalEntry key={b.id} block={b} actual={actual.blocks[b.id]} onSave={entry=>operate(l=>logAdaptiveInterval(l,session.id,entry))} readOnly={closed||!writable}/>:<TimedEntry key={b.id} block={b} actual={actual.blocks[b.id]} onSave={entry=>operate(l=>logAdaptiveBlock(l,session.id,entry))} readOnly={closed||!writable}/>)}</article>)}</section>)}
   <p>Cool down: {actual.dose.coolDownMinutes} minutes.</p>
   {!closed&&<><button type="button" style={primary} disabled={!writable||saveBusy} onClick={async()=>{cancelActiveLiftTempo();if(await operate(l=>completeAdaptiveSession(l,session.id))){onCancelClock?.(session.id);finishSensors(true);}}}>{real?"FINISH WORKOUT":"FINISH TEST WORKOUT"}</button><label>End early and keep records<select style={field} value={stop} onChange={e=>setStop(e.target.value)}><option value="">Choose reason</option>{['fatigue','pain','illness','time','other'].map(x=><option key={x} value={x}>{x}</option>)}</select></label><button type="button" style={button} disabled={!stop||saveBusy} onClick={async()=>{cancelActiveLiftTempo();if(await operate(l=>stopAdaptiveSession(l,session.id,stop))){onCancelClock?.(session.id);finishSensors();}}}>STOP AND KEEP PARTIAL RECORD</button></>}
  </>}
  {notice&&<p role="alert">{notice}</p>}
  {clip&&<ShowMe fig={{id:clip}} onClose={()=>setClip(null)}/>}
 </section>;
}
