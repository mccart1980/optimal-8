import {ShareCoachPerformance} from './coach-performance-share-ui.jsx';
import {exerciseTitle,doseLine,effortShort} from './exercise-how.js';
import {HelpLink} from './help-ui.jsx';
import {HealthScreenPanel} from './adaptive-health-screen-ui.jsx';
import {healthScreenAllowsPlan} from './adaptive-health-screen.js';
import React,{useState,useEffect,useRef,useMemo} from 'react';
import {C,FS,RAD,SP,soft} from './ui.jsx';
import {PRIORITIES,WEEKDAYS,MINUTES} from './adaptive-schedule.js';
import {adaptiveActiveFrom} from './adaptive-plan-identity.js';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {selectableEquipmentIds,preferenceIds,equipmentLabel,LEGACY_BENCH_WARNING,isChoiceId,nextPlanChoices} from './adaptive-catalog.js';
import {NewToYou} from './adaptive-new-to-you.jsx';
import {TeachMe,LearnCheck} from './youth-pathway/teach-ui.jsx';
import {ADAPTIVE_CATALOG,TEACHES} from './adaptive-catalog.js';
import {learningIds,startLearning,endLearning,practiseOn,okPractice,stopPractice,practiceShut} from './adaptive-learning.js';
import {focusDelivery,focusGoalUnavailable} from './adaptive-focus-delivery.js';
import {alternativePowerDay} from './adaptive-availability-option.js';
import {GymDayOffer,PowerDayOffer,LiftAfterHardDayOffer} from './adaptive-day-offer-ui.jsx';
import {AdaptiveFocusSummary} from './adaptive-focus-summary-ui.jsx';
import {appendAdaptivePlan,stopAdaptiveSession} from './adaptive-ledger.js';
import {adaptiveCalendarDay,adaptiveCalendarWeek,adaptiveUpcomingPlan} from './adaptive-calendar.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {KeptStandIn} from './adaptive-stand-in-kept-ui.jsx';
import {resumeState} from './adaptive-resume.js';
import {ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {dayWhy} from './adaptive-day-why.js';
import {planFinished,lastWeekOfPlan,planWeek,nextPlanStart} from './adaptive-plan-finished.js';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {gymWeek,progressLines} from './adaptive-session-wins.js';
import {useAdaptiveReview,AdaptiveReview} from './adaptive-week-review-ui.jsx';
import {shortSessionDone} from './adaptive-short-session.js';
import {resolveAthleteGate,saveAthleteCheck,activeReturnPeriod,daysSinceRecordedTraining} from './adaptive-athlete-check.js';
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const gears=selectableEquipmentIds,kitOnly=xs=>xs.filter(x=>!isChoiceId(x)),choicesOnly=xs=>xs.filter(isChoiceId);
const kind={'gym-and-sport':'Gym + combat training',gym:'Gym training',sport:'Combat training',rest:'Rest day'};
const stack={display:'grid',gap:SP.x3,fontSize:FS.body,lineHeight:1.45,minWidth:0,overflowWrap:'anywhere'};
const input={width:'100%',boxSizing:'border-box',minHeight:48,padding:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.s,color:C.chalk,background:C.raise,font:'inherit'};
const primary={...input,background:C.accent,color:C.on,fontWeight:800};
const plusDays=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const dateLabel=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const mondayOf=t=>{const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);};
const nextMonday=t=>{const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+(8-d.getUTCDay())%7);return d.toISOString().slice(0,10);};
const toggle=(xs,x)=>xs.includes(x)?xs.filter(y=>y!==x):[...xs,x];
// (1 January 2027) the one choice that is asked where it applies, beside the sport days, and not in the general list
const SPARRING_DAY_CHOICE='sparring-day-strength';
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
// Why the new programmes are not open to this athlete yet, one plain reason at a time. The rule itself is unchanged.
export function setupHolds({athlete,blocked,holds}){
 const h=holds||{camp:!!blocked,head:false},out=[];
 if(h.camp)out.push('A fight camp is booked in your record. The new programmes stay locked while it is there. Your camp programme carries on as normal. After the fight, open Settings, then Season, and set “Fight booked?” to No.');
 if(h.head)out.push('A head injury check is still open. Settle it above, and follow medical advice, before starting a new programme.');
 if(blocked&&!h.camp&&!h.head)out.push('A fight or medical restriction is open in your record. Resolve it before starting a new programme.');
 if(!Number.isInteger(athlete?.age))out.push('Add your age in Athlete profile. The new programmes need it.');
 else if(athlete.age<18)out.push('The new programmes are for adults aged 18 and over.');
 if(!['new','some','experienced'].includes(athlete?.experience))out.push('Add your training experience in Athlete profile.');
 return out;
}
export function AdaptiveAthleteSetup({ledger,athlete,physiqueGoal,today,blocked,holds=null,onProfile=null,onCommit,busy=false,guided=false,finalOptions=null,onStageChange}){
 const prior=ledger.plans.at(-1),old=prior?.profile;
 const [screening,setScreening]=useState(ledger.screening||null),[screenPending,setScreenPending]=useState(false);const screened=!screenPending&&healthScreenAllowsPlan(screening,today);
 const [selected,setDays]=useState(old?.days||[]),[minutes,setMinutes]=useState(old?.minutes?.[old.days[0]]||45),[differentTime,setDifferentTime]=useState(!!old&&new Set(Object.values(old.minutes)).size>1),[dayMinutes,setDayMinutes]=useState(old?.minutes||{}),[priority,setPriority]=useState(old?.priority||'balanced'),[gear,setGear]=useState(nextPlanChoices(prior?.equipment||[])),[combat,setCombat]=useState(old?.combat||{}),[combatMinutes,setCombatMinutes]=useState(old?.combatMinutes||{}),[start,setStart]=useState(nextMonday(prior&&adaptiveActiveFrom(prior)>=today?new Date(new Date(adaptiveActiveFrom(prior)+'T12:00:00Z').getTime()+86400000).toISOString().slice(0,10):today)),[preview,setPreview]=useState(null),[confirm,setConfirm]=useState(false),[acceptLimit,setAcceptLimit]=useState(false),[error,setError]=useState('');
 const [stage,setStage]=useState(0),[customGear,setCustomGear]=useState(false),[sportDetails,setSportDetails]=useState(Object.values(old?.combat||{}).some(v=>v!=='none')),[sportsConfirmed,setSportsConfirmed]=useState(!!old),[gearConfirmed,setGearConfirmed]=useState(!!prior&&prior.equipmentSchema===2&&!prior.equipment?.includes('bench'));
 // When the step changes, the button that was pressed leaves the screen. Focus goes to the line that names the new
 // step, so a screen reader or a keyboard carries on from there instead of losing its place.
 const stepLine=useRef(null),stepped=useRef(false);
 const stepTo=n=>{stepped.current=true;setStage(n);onStageChange?.();};
 useEffect(()=>{if(guided&&stepped.current){stepped.current=false;stepLine.current?.focus?.();}},[stage]);
 // a changed plan is a new plan: say so before they change one day and find themselves in week 1
 const running=prior?planWeek(ledger,today):null;
 const delivery=focusDelivery(preview),goalUnavailable=focusGoalUnavailable(preview);
 // Someone who sets up on a Wednesday need not wait for Monday. A first programme may start in the week that is already
 // running: the plan is the same dated 12 weeks, and the days that have gone simply have no record. Never offered once
 // there is a programme or any workout in that week, so nothing already recorded can be rewritten.
 const thisMonday=mondayOf(today),nextGymDay=WEEKDAYS.map((d,i)=>[d,plusDays(thisMonday,i)]).find(([d,date])=>date>=today&&selected.includes(d))?.[1]||null;
 const thisWeekOpen=!prior&&today!==thisMonday&&!Object.values(ledger.sessions).some(s=>s.date>=thisMonday);
 // Said under CONFIRM while it cannot be pressed, so nobody is left tapping a button that does nothing.
 const waitingFor=!preview?'':goalUnavailable?'This goal has no matching training with your current choices. Change your equipment or priority first.':!screened?'Complete the health check above first.':delivery?.limited&&!acceptLimit?'Tick “Accept this limited training emphasis” above first.':!confirm?'Tick “Use this plan” above to confirm.':'';
 const startsThisWeek=thisWeekOpen&&!!nextGymDay&&start===thisMonday;
 // liftAfter: the athlete has previewed the three-hard-day lifting move (Cycle 8). It is their choice for this preview
 // only: any other change of choices, or a fresh preview, starts again from the week the app lays out.
 const [liftAfter,setLiftAfter]=useState(false),[learn,setLearn]=useState(()=>learningIds(ledger));
 const change=fn=>v=>{fn(v);setPreview(null);setConfirm(false);setAcceptLimit(false);setError('');setLiftAfter(false);};
 const raw=()=>({id:prior?.id||'athlete-local',version:(prior?.version||0)+1,start,age:athlete?.age,experience:athlete?.experience,days:selected,minutes:differentTime?Object.fromEntries(selected.map(d=>[d,dayMinutes[d]||minutes])):minutes,priority,equipment:gear,combat,combatMinutes:Object.fromEntries(WEEKDAYS.map(d=>[d,(combat[d]||'none')==='none'?0:combatMinutes[d]??null])),physiqueFocus:physiqueGoal?.goal==='performance'?[]:physiqueGoal?.focus||[],competingSoon:blocked,...(liftAfter?{liftAfterHardDay:true}:{})});
 const withoutLiftMove=()=>{const input=raw();delete input.liftAfterHardDay;return input;};
 const previewLiftMove=on=>{try{const input=withoutLiftMove(),p=createAdaptivePrescription(on?{...input,liftAfterHardDay:true}:input);setLiftAfter(on&&p.liftAfterHardDay===true);setPreview(p);setConfirm(false);setAcceptLimit(false);setError('');}catch(e){setError(e.message);}};
 const dayOption=useMemo(()=>preview&&goalUnavailable?alternativePowerDay(raw(),preview):null,[preview,goalUnavailable]);
 const previewDayOption=(choice=dayOption)=>{if(!choice?.days)return;try{const next={...withoutLiftMove(),days:choice.days,minutes:differentTime?choice.minutes:minutes};const p=createAdaptivePrescription(next);setLiftAfter(false);setDays(choice.days);setDayMinutes({...dayMinutes,...choice.minutes});setPreview(p);setConfirm(false);setAcceptLimit(false);setError('');}catch(e){setError(e.message);}};
 const eligible=Number.isInteger(athlete?.age)&&athlete.age>=18&&['new','some','experienced'].includes(athlete.experience)&&!blocked;
 // From the preview: swap or leave out one exercise, and see the plan without it straight away. If the plan can't be built, nothing changes.
 const chooseExercise=next=>{try{const p=createAdaptivePrescription({...withoutLiftMove(),equipment:next});setGear(next);setLiftAfter(false);setPreview(p);setConfirm(false);setAcceptLimit(false);setError('');return p;}catch(e){setError(e.message);return null;}};
 const generate=()=>{try{if(!eligible)throw Error('Complete an adult athlete profile and resolve any fight-camp or safety restriction first.');if(!gearConfirmed)throw Error('Confirm the equipment you can actually use.');if(thisWeekOpen&&start===thisMonday&&!startsThisWeek)throw Error('None of your gym days are left this week. Choose next Monday to start.');setLiftAfter(false);setPreview(createAdaptivePrescription(withoutLiftMove()));setConfirm(false);setAcceptLimit(false);setError('');if(guided)stepTo(3);}catch(e){setError(e.message);setPreview(null);}};
 const apply=async()=>{try{if(!eligible||!screened||!preview||!confirm||goalUnavailable||(delivery?.limited&&!acceptLimit))throw Error('Review and confirm the programme first.');const input=raw();if(JSON.stringify(createAdaptivePrescription(input))!==JSON.stringify(preview)){setPreview(null);setConfirm(false);if(guided)stepTo(2);throw Error('The plan inputs changed. Preview the updated programme before confirming.');}const known=learningIds(ledger).filter(id=>!learn.includes(id)),base=known.length?endLearning(ledger,known,today):ledger,taught=learn.length?startLearning(base,learn,today):base,next=appendAdaptivePlan({...taught,screening},input,{today:startsThisWeek?thisMonday:today,confirmed:true});await onCommit(next);setPreview(null);setConfirm(false);}catch(e){setError(e.message);}};
 return <section style={stack} aria-label="Flexible training setup"><h2>{guided&&eligible?['Your training week','Your focus and kit','Your sport','Your plan'][stage]:'Your week, your training'}</h2>{guided?null:<p>Your earlier programme and records are kept.</p>}{running?<p role="note" data-testid="plan-restarts" style={{color:C.chalk}}>You’re in week {running.week} of {running.weeks}. A changed plan starts a new {running.weeks} weeks, from week 1.</p>:null}
 {guided&&eligible?<p role="status" ref={stepLine} tabIndex={-1}>{'Step '+(stage+1)+' of 4'}</p>:null}
 {!eligible?<div role="alert" style={{...stack,background:soft(C.warn),borderRadius:RAD.m,padding:SP.x4}}><strong>Not open yet</strong>{setupHolds({athlete,blocked,holds}).map(x=><p key={x} style={{color:C.chalk}}>{x}</p>)}{onProfile&&!(Number.isInteger(athlete?.age)&&athlete.age<18)&&(!Number.isInteger(athlete?.age)||!['new','some','experienced'].includes(athlete?.experience))?<button type="button" style={primary} onClick={onProfile}>OPEN ATHLETE PROFILE</button>:null}</div>:<>
 {(!guided||stage===0)&&<>
 <fieldset><legend>Which days can you train? A gym, home or outside all count.</legend><div style={{display:'flex',flexWrap:'wrap',gap:SP.x2}}>{WEEKDAYS.map((d,i)=><button type="button" key={d} aria-pressed={selected.includes(d)} style={{...input,width:'auto',background:selected.includes(d)?soft(C.accent):C.raise}} disabled={!selected.includes(d)&&selected.length===6} onClick={()=>change(setDays)(toggle(selected,d))}>{days[i]}</button>)}</div><p>{selected.length} days selected (1–6)</p></fieldset>
 <label>Time for each session<select style={input} value={minutes} onChange={e=>change(setMinutes)(Number(e.target.value))}>{MINUTES.map(x=><option key={x} value={x}>{x} minutes</option>)}</select></label>
 <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={differentTime} onChange={e=>change(setDifferentTime)(e.target.checked)}/>Different lengths on different days</label>
 {differentTime&&<fieldset><legend>Time on each selected day</legend>{WEEKDAYS.filter(d=>selected.includes(d)).map(d=><label key={d} style={{display:'block',marginBottom:8}}>{days[WEEKDAYS.indexOf(d)]} gym time<select style={input} value={dayMinutes[d]||minutes} onChange={e=>change(setDayMinutes)({...dayMinutes,[d]:Number(e.target.value)})}>{MINUTES.map(x=><option key={x} value={x}>{x} minutes</option>)}</select></label>)}</fieldset>}
 </>}
 {(!guided||stage===1)&&<>
 <label>Main training priority<select style={input} value={priority} onChange={e=>change(setPriority)(e.target.value)}>{PRIORITIES.map(x=><option key={x} value={x}>{({balanced:'Balanced performance',strength:'Strength',power:'Explosive power',engine:'Engine / conditioning',physique:'Physique'})[x]}</option>)}</select></label>
 <fieldset><legend>Equipment you can use</legend><p>Choose what you really have. A flat bench isn’t an incline bench. For cardio, tick a safe route, a bike or a treadmill.</p><div style={{display:"flex",flexWrap:"wrap",gap:8}}>
 <button type="button" style={{...input,width:"auto"}} onClick={()=>{change(setGear)(["dumbbells","bench-flat",...choicesOnly(gear)]);setGearConfirmed(true);}}>DUMBBELLS + FLAT BENCH</button>
 <button type="button" style={{...input,width:"auto"}} onClick={()=>{change(setGear)(["dumbbells","bench-adjustable",...choicesOnly(gear)]);setGearConfirmed(true);}}>DUMBBELLS + ADJUSTABLE BENCH</button>
 <button type="button" style={{...input,width:"auto"}} onClick={()=>{change(setGear)(["dumbbells","bench-adjustable","barbell","rack","cable","bike","treadmill",...choicesOnly(gear)]);setCustomGear(true);setGearConfirmed(false);}}>FULL GYM — REVIEW EQUIPMENT</button></div>
 <button type="button" style={{...input,width:'auto'}} onClick={()=>{change(setGear)(choicesOnly(gear));setGearConfirmed(true);}}>BODYWEIGHT ONLY</button>
 {guided?<button type="button" style={{...input,width:'auto'}} aria-expanded={customGear} onClick={()=>setCustomGear(v=>!v)}>{customGear?'HIDE INDIVIDUAL EQUIPMENT':'CUSTOMISE EQUIPMENT'}</button>:null}
 <p>{kitOnly(gear).map(equipmentLabel).join(' · ')||'No equipment selected'}</p>
 {gear.includes('bench')?<p>{LEGACY_BENCH_WARNING} <button type="button" style={input} onClick={()=>{change(setGear)(gear.filter(x=>x!=='bench'));setGearConfirmed(false);}}>CLEAR UNKNOWN BENCH</button></p>:null}
 {guided?(customGear?<>{gears.map(x=><label key={x} style={{display:'block',minHeight:44}}><input type="checkbox" checked={gear.includes(x)} onChange={()=>{const next=toggle(gear,x);change(setGear)(['bench-flat','bench-adjustable'].includes(x)&&next.includes(x)?next.filter(e=>e!=='bench'):next);setGearConfirmed(false);}}/> {equipmentLabel(x)}</label>)}</>:null):<details data-testid="gear-list" open={customGear} onToggle={e=>{if(e.currentTarget.open!==customGear)setCustomGear(e.currentTarget.open);}}><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer',fontWeight:700,color:C.accent}}>Tick individual equipment</summary>{gears.map(x=><label key={x} style={{display:'block',minHeight:44}}><input type="checkbox" checked={gear.includes(x)} onChange={()=>{const next=toggle(gear,x);change(setGear)(['bench-flat','bench-adjustable'].includes(x)&&next.includes(x)?next.filter(e=>e!=='bench'):next);setGearConfirmed(false);}}/> {equipmentLabel(x)}</label>)}</details>}
 <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={gearConfirmed} onChange={e=>{change(setGearConfirmed)(e.target.checked);}}/>I confirm the selected equipment is available (none is also valid)</label>
 </fieldset>
 <fieldset><legend>What suits you</legend><p>Having the kit doesn’t mean you have to use it. Tick anything that isn’t for you, and the plan builds around it.</p>
 {preferenceIds.filter(x=>x!==SPARRING_DAY_CHOICE).map(x=><label key={x} style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={gear.includes(x)} onChange={()=>{const next=toggle(gear,x);change(setGear)(x==='run-first'?next.filter(e=>e!=='skip-running'):x==='skip-running'?next.filter(e=>e!=='run-first'):next);}}/>{equipmentLabel(x)}</label>)}
 </fieldset>
 </>}
 {(!guided||stage===2)&&<>
 <fieldset><legend>Your sport and the training you already do</legend><p>Any sport counts: fighting, football, running, anything. Put in your own runs and rides too, so the plan works round them. If you don’t know how long, leave it as “Not sure yet” and the plan stays careful. Nothing heavy goes on a hard day.</p><p>If your days move, put in a usual week. On a day something hard comes up, say so in the checks and that session gets lighter.</p>{guided?<><button type="button" style={input} aria-pressed={sportsConfirmed&&!sportDetails&&Object.values(combat).every(v=>v==='none')} onClick={()=>{change(setCombat)({});setCombatMinutes({});setSportDetails(false);setSportsConfirmed(true);}}>NO SPORT OR OTHER TRAINING</button><button type="button" style={input} aria-expanded={sportDetails} onClick={()=>{setSportDetails(v=>!v);setSportsConfirmed(true);}}>{sportDetails?'HIDE MY SPORT DAYS':'CHOOSE MY SPORT DAYS'}</button></>:null}{(!guided||sportDetails)&&WEEKDAYS.map((d,i)=><div key={d}><label style={{display:'block'}}>{days[i]}<select style={input} value={combat[d]||'none'} onChange={e=>change(setCombat)({...combat,[d]:e.target.value})}>{[['none','None'],['light','Light / skills'],['moderate','Moderate'],['hard','Hard: sparring, a match or a race']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>{(combat[d]||'none')!=='none'&&<label style={{display:'block'}}>Minutes on {days[i]}<select style={input} value={combatMinutes[d]??''} onChange={e=>change(setCombatMinutes)({...combatMinutes,[d]:e.target.value?Number(e.target.value):null})}><option value="">Not sure yet</option>{[15,30,45,60,75,90,120,150,180,240].map(x=><option key={x} value={x}>{x} min</option>)}</select></label>}</div>)}</fieldset>
 {selected.length>0&&selected.every(d=>combat[d]==='hard')?<p role="alert">All the days you chose are hard days in your sport. Pick another day if you can. {gear.includes(SPARRING_DAY_CHOICE)?'These days are used for recovery, and for the small strength dose you chose where it fits. Never for heavy or explosive work.':'These days can only be used for recovery, not strength or explosive work.'}</p>:null}
 {selected.some(d=>combat[d]==='hard')||gear.includes(SPARRING_DAY_CHOICE)?<fieldset data-testid="sparring-day-question"><legend>A gym day on a hard sparring day</legend><p>On that day the plan gives you easy cardio and mobility only. If it is the only day you can lift, you can choose a small strength dose instead: up to two easy sets each of a leg lift, a press and a pull, stopping well short of your limit. Leave at least six hours between it and sparring. It is left out when the day before or after is also a hard day, in a recovery week, and on a red morning.</p>
 <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={gear.includes(SPARRING_DAY_CHOICE)} onChange={()=>change(setGear)(toggle(gear,SPARRING_DAY_CHOICE))}/>Give me the small strength dose on a hard sparring day</label></fieldset>:null}
 {thisWeekOpen&&nextGymDay?<fieldset><legend>When do you want to start?</legend><div style={{display:'grid',gap:SP.x2}}><button type="button" style={{...input,background:startsThisWeek?soft(C.accent):C.raise}} aria-pressed={startsThisWeek} onClick={()=>change(setStart)(thisMonday)}>THIS WEEK · first gym day {nextGymDay===today?'today':dateLabel(nextGymDay)}</button><button type="button" style={{...input,background:start===nextMonday(today)?soft(C.accent):C.raise}} aria-pressed={start===nextMonday(today)} onClick={()=>change(setStart)(nextMonday(today))}>NEXT WEEK · {dateLabel(nextMonday(today))}</button></div>{startsThisWeek?<p>Days that have already gone this week stay blank. Don’t try to make them up.</p>:null}</fieldset>:null}
 <label>Start Monday<input type="date" min={startsThisWeek?thisMonday:today} style={input} value={start} onChange={e=>change(setStart)(e.target.value)}/></label>
 {guided&&!sportsConfirmed?<p>Choose one of the two options above to carry on.</p>:guided&&sportDetails&&!Object.values(combat).some(v=>v!=='none')?<p>Choose at least one sport day, or choose no sport.</p>:null}
 <button type="button" style={primary} disabled={!selected.length||busy||!gearConfirmed||(guided&&(!sportsConfirmed||(sportDetails&&!Object.values(combat).some(v=>v!=='none'))))} onClick={generate}>PREVIEW MY PLAN</button>
 </>}
 {guided&&stage<2?<button type="button" style={primary} disabled={busy||(stage===0&&!selected.length)||(stage===1&&!gearConfirmed)} onClick={()=>stepTo(stage+1)}>CONTINUE</button>:null}
 {preview&&(!guided||stage===3)&&<section style={stack} aria-label="Your training preview"><h3>Week 1 of 12</h3><p>{selected.length} gym {selected.length===1?'day':'days'} · {priority==='power'?'Explosive power':priority==='engine'?'Engine / conditioning':priority==='balanced'?'Balanced performance':priority}</p>{!kitOnly(preview.equipment).length?<p>No equipment: bodyweight only.</p>:null}{choicesOnly(preview.equipment).length?<p>Your choices: {choicesOnly(preview.equipment).map(equipmentLabel).join(' · ')}.</p>:null}{delivery?<aside aria-label={delivery.kind==='power'?'Power training delivery':'Training emphasis delivery'} style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:12,background:C.raise}}><strong>{delivery.kind==='power'?(delivery.limited?'Important: your power goal is not yet met':'Your actual explosive power work'):(delivery.limited?'Important: this training emphasis is limited':'Your actual training emphasis')}</strong><AdaptiveFocusSummary plan={preview} delivery={delivery}/>{goalUnavailable?<><p role="alert">This goal has no matching training under your current choices. Choose different equipment or time, or start with a balanced foundation.</p><PowerDayOffer option={dayOption} raw={raw} preview={preview} busy={busy} onPreview={previewDayOption}/><button type="button" disabled={busy} style={input} onClick={()=>{change(setPriority)('balanced');if(guided)stepTo(1);}}>CHOOSE BALANCED FOUNDATION</button></>:null}{delivery.limited?<>{guided?<button type="button" disabled={busy} style={input} onClick={()=>{setPreview(null);setConfirm(false);setAcceptLimit(false);stepTo(1);}}>EDIT EQUIPMENT OR PRIORITY</button>:<p>Adjust your choices above and preview again.</p>}{!goalUnavailable?<label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={acceptLimit} disabled={busy} onChange={e=>setAcceptLimit(e.target.checked)}/>Accept this limited training emphasis</label>:null}</>:null}</aside>:null}{goalUnavailable?null:<GymDayOffer raw={withoutLiftMove} preview={liftAfter?null:preview} busy={busy} onPreview={previewDayOption} onError={setError}/>}{goalUnavailable?null:<LiftAfterHardDayOffer raw={withoutLiftMove} preview={preview} busy={busy} onPreview={previewLiftMove}/>}{(notes=>notes.length?<details><summary style={{padding:'11px 0',cursor:'pointer'}}>Notes on this plan ({notes.length})</summary>{notes.map(w=><p key={w}>{w}</p>)}</details>:null)(preview.warnings.filter(w=>w!==delivery?.text))}{WEEKDAYS.map((d,i)=>{const s=preview.weeks[0].sessions.find(x=>x.day===d),sport=preview.profile.combat[d];return <article key={d} style={{background:C.raise,padding:12,borderRadius:RAD.s}}><strong>{dateLabel(plusDays(preview.effective,i))} · {s?s.plannedMinutes+' min gym':sport!=='none'?'Sport only':'Rest'}</strong>{sport!=='none'?<p>Your sport: {({light:'Light / skills',moderate:'Moderate',hard:'Hard'})[sport]}{preview.profile.combatMinutes?.[d]!=null?' · '+preview.profile.combatMinutes[d]+' min':' · duration unknown'}</p>:null}{s?<><p>{s.blocks.map(exerciseTitle).join(' · ')}</p><details><summary aria-label={'Sets, reps and timings for '+dateLabel(plusDays(preview.effective,i))} style={{padding:'11px 0',cursor:'pointer'}}>Sets, reps and timings</summary><p>Warm up {s.warmUpMinutes} min · set up {s.setupBufferMinutes} min · cool down {s.coolDownMinutes} min</p>{s.blocks.map(b=><p key={b.id}><strong>{exerciseTitle(b)}</strong><br/>{doseLine(b)}{effortShort(b)?' · '+effortShort(b).charAt(0).toLowerCase()+effortShort(b).slice(1):''}</p>)}{s.warnings.map(w=><p key={w}>{w}</p>)}</details></>:null}</article>;})}<NewToYou preview={preview} gear={gear} busy={busy} onChoose={chooseExercise} learning={learn} onLearn={x=>{setLearn(x);setConfirm(false);}}/><HealthScreenPanel screen={screening} today={today} busy={busy} onPending={value=>{setScreenPending(value);setConfirm(false);}} onSave={async result=>{setScreening(result);setConfirm(false);}}/>{finalOptions?<fieldset disabled={busy}><legend>Make it yours (optional)</legend>{finalOptions}</fieldset>:null}<label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>Use this plan from {dateLabel(preview.effective)}. Keep my previous records.</label><button type="button" style={primary} disabled={!screened||!confirm||busy||goalUnavailable||(delivery?.limited&&!acceptLimit)} onClick={apply}>CONFIRM PROGRAMME</button>{waitingFor?<p role="status">{waitingFor}</p>:null}</section>}
 {guided&&stage>0?<button type="button" style={input} disabled={busy} onClick={()=>{setConfirm(false);setAcceptLimit(false);stepTo(stage-1);}}>BACK TO PREVIOUS TRAINING STEP</button>:null}
 </>}{error&&<p role="alert">{error}</p>}
 </section>;
}
// Practice on a day with no workout. Closed by the same things that close a workout: a head-knock check, the health screen, pain or illness.
const KNOCK='This closes your programme and all practice until a doctor has given you the all-clear. It can’t be undone here.';
function LearningCard({ledger,today,headHold,busy,onCommit,onHeadKnock}){
 const ids=learningIds(ledger),[at,setAt]=useState(null),[error,setError]=useState('');
 if(!ids.length||headHold||!healthScreenAllowsPlan(ledger.screening,today))return null;
 const shut=practiceShut(ledger,today,{headHold:!!headHold}),asked=ledger.practiceCheck?.date===today||!!ledger.checks?.[today],commit=async next=>{try{await onCommit(next);setError('');}catch(e){setError(e.message);}},name=id=>ADAPTIVE_CATALOG.find(e=>e.id===id)?.name||id;
 return <section style={{...stack,background:C.raise,borderRadius:RAD.m,padding:SP.x4}} aria-label="Learning now"><strong>Learning now</strong><p>Ten easy minutes on a day like this gets you there sooner. It’s practice, not a workout.</p>
  {shut&&asked?<p role="status">{shut} The app asks again tomorrow.</p>:shut?<LearnCheck busy={busy} knockSay={KNOCK} onAnswer={async x=>{if(x==='ok')return commit(okPractice(ledger,today));if(x==='head')onHeadKnock?.();await commit(stopPractice(ledger,today,x));}}/>:ids.map(id=>at===id?<TeachMe key={id} move={TEACHES[id]} title={name(id)} practices={ledger.learning[id].days} age={18} today={today} busy={busy} onBack={()=>setAt(null)} onPractice={p=>{try{return commit(practiseOn(ledger,id,{date:today,good:p.good,watched:p.adult,headHold:!!headHold}));}catch(e){setError(e.message);}}}/>:<button key={id} type="button" style={input} onClick={()=>setAt(id)}>{name(id)}</button>)}{error?<p role="alert">{error}</p>:null}</section>;
}
// One question, one line, two buttons.
function Ask({text,value,onAnswer}){
 return <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'flex-end',gap:'8px '+SP.x3+'px',padding:'8px 0',borderTop:'1px solid '+C.line}}><span style={{flex:'1 1 150px',minWidth:0,lineHeight:1.35}}>{text}</span><span style={{display:'flex',gap:6,flexShrink:0}}>{['n','y'].map(v=><button key={v} type="button" aria-label={text+' '+(v==='y'?'Yes':'No')} aria-pressed={value===v} style={{...input,width:52,padding:0,textAlign:'center',fontWeight:value===v?800:600,background:value===v?v==='y'?soft(C.warn):soft(C.accent):C.raise,borderColor:value===v?v==='y'?C.warn:C.accent:C.line}} onClick={()=>onAnswer(v)}>{v==='y'?'Yes':'No'}</button>)}</span></div>;
}
const QUESTIONS=['Does everyday movement feel harder than usual?','Did you sleep badly?','Are your muscles unusually sore or heavy?','Are you unusually tired or run down?','Are you ill, feverish or unwell?'];
const RESTRICTION='Any medical restriction, injury that stops you training, or head symptoms that haven’t cleared?',PAIN='Any new, sharp or worsening pain in a joint, muscle or tendon?';
const short={'gym-and-sport':'Both',gym:'Gym',sport:'Sport',rest:'Rest'},quiet={...input,border:'none',background:'transparent',color:C.accent,fontWeight:700};
export function AdaptiveAthleteToday({ledger,today,athlete,headHold,campHold,flag,onCommit,busy,onRest,onClock,onCancelClock,openSetup,onTrain=null,onPreviousProgramme=null,onHeadKnock=null,view='today',morningPanel=null,morningFirst=false}){
 const [checksOpen,setChecksOpen]=useState(false);
 const day=adaptiveCalendarDay(ledger,today),saved=ledger.checks?.[today],[answers,setAnswers]=useState(saved?.answers||Array(5).fill('')),[restriction,setRestriction]=useState(saved?.medicalRestriction??null),[pain,setPain]=useState(saved?.painConcern??null),[returning,setReturning]=useState(saved?.returningAfterBreak===true),[breakWeeks,setBreakWeeks]=useState(saved?.returningBreakWeeks||1),[sportChange,setSportChange]=useState(saved?.sportChange||''),[screenPending,setScreenPending]=useState(false),[show,setShow]=useState(false),[error,setError]=useState('');
 const returnPeriod=activeReturnPeriod(ledger,today),recordedGap=daysSinceRecordedTraining(ledger,today);
 const effective=answers,adult=Number.isInteger(athlete?.age)&&athlete.age>=18;
 const gateFor=(a,r,p)=>resolveAthleteGate({ledger,date:today,answers:a,medicalRestriction:r,painConcern:p,returningAfterBreak:returning,headHold,campHold,adult,sportChange});
 const gate=gateFor(effective,restriction,pain);
 const confirmed=saved&&saved.cleared===gate.cleared&&saved.level===gate.level&&saved.medicalRestriction===restriction&&saved.painConcern===pain&&pain!==null&&saved.returningAfterBreak===returning&&(saved.sportChange||'')===sportChange&&(!returning||(saved.returningBreakWeeks||1)===breakWeeks)&&saved.answers.every((x,i)=>x===effective[i]);
 const upcoming=['unplanned','programme-ended','coach-ended'].includes(day.status)?adaptiveUpcomingPlan(ledger,today):null;
 const actualGate=screenPending?{cleared:false,level:'',reason:'Finish reviewing your health questions before training.'}:confirmed?{...gate,held:!gate.cleared}:{cleared:false,level:'',reason:!gate.cleared&&gate.reason&&effective.every(Boolean)?gate.reason:'Answer the readiness questions first.'};
 const checksDone=confirmed&&gate.cleared&&!screenPending,untouched=!effective.some(Boolean)&&restriction===null&&pain===null&&!sportChange;
 const save=async(a,r,p,g)=>{try{await onCommit(saveAthleteCheck(ledger,today,a,r,g,p,returning,breakWeeks,sportChange));setChecksOpen(false);setError('');}catch(e){setError(e.message);}};
 const noneApply=()=>{const a=Array(5).fill('n');setAnswers(a);setRestriction(false);setPain(false);save(a,false,false,gateFor(a,false,false));};
 const training=view==='train'||show,record=day.record;
 const week=day.plan&&!upcoming?adaptiveCalendarWeek(ledger,mondayOf(today)):[];
 const nextGym=week.find(d=>d.date>today&&/gym/.test(d.trainingType||''));
 // First when it needs answering; a quiet line under the questions once it's clear.
 const healthFirst=!healthScreenAllowsPlan(ledger.screening,today)||ledger.screening?.status!=='no-concerns';
  const health=<HealthScreenPanel screen={ledger.screening} today={today} busy={busy} onPending={setScreenPending} onSave={async result=>onCommit({...ledger,screening:result})}/>;
 // why today looks like this, from the saved plan (adaptive-day-why.js); nothing once the day is finished
 const open=!record||record.status==='started',wholePlan=day.session?ledger.plans.find(p=>p.weeks.some(w=>w.sessions.some(x=>x.id===day.session.id))):null,resume=resumeState({gate:actualGate,record,date:today,today}),onHold=!!(headHold||campHold)||actualGate.held===true||confirmed&&record?.status==='started'&&!resume.allowed,eased=record?record.dose.actualDose!=='normal':!!gate?.level&&gate.level!=='G',why=wholePlan&&open?dayWhy(wholePlan,day.session,{eased,held:onHold,planWide:!training,liftsToday:record?record.dose.blocks.some(b=>['strength','accessory'].includes(b.kind)):gate?.level!=='R'}):[];
 // what is shown is today's own session: once it has started, the one that was started, with its own time and list
 const shownBlocks=record?record.dose.blocks:day.session?.blocks||[],shownTime=record?record.dose.plannedMinutes+' min':(day.session?.plannedMinutes||0)+(eased?' min planned':' min'),shown=shownTime+' · '+shownBlocks.length+(shownBlocks.length===1?' exercise':' exercises');
 const whyLines=why.length?<div data-testid="day-why" role="note" style={{display:'grid',gap:4,background:C.raise,borderRadius:RAD.s,padding:'10px 12px',color:C.chalk,margin:SP.x2+'px 0'}}>{why.map(t=><p key={t} style={{margin:0}}>{t}</p>)}</div>:null;
 // the end of a plan is said as a finish, with the next step on the page
 const finished=day.status==='programme-ended'?planFinished(ledger,today):null,lastWeek=view==='today'&&!finished&&lastWeekOfPlan(ledger,today),newPlanFrom=view==='today'?nextPlanStart(ledger,today):null;
 const headline=kind[day.trainingType]||(day.status==='unplanned'?'Your new programme has not started yet':day.status==='coach-ended'?'Your coach assignment has ended':finished?'Your '+finished.weeks+' weeks are done':'Your programme has ended');
 return <section style={stack} aria-label="Your flexible training day">
 {campHold&&onPreviousProgramme?<div role="alert" style={{...stack,background:soft(C.warn),borderRadius:RAD.m,padding:SP.x4}}><strong>A fight camp is booked</strong><p style={{color:C.chalk}}>This programme stays locked while the fight is booked. Its records are safe.</p><button type="button" style={primary} onClick={onPreviousProgramme}>OPEN MY CAMP PROGRAMME</button></div>:null}
 {day.session&&training?<>
  <p style={{color:C.chalk}}><strong>{headline}</strong> · {shown}</p>{whyLines}
  {/* The questions fold into one line once they're answered, so the exercises are what you see. */}
  {checksDone&&!checksOpen?<div style={{display:'flex',alignItems:'center',gap:SP.x2,background:gate.level==='G'?C.raise:soft(C.warn),borderRadius:RAD.m,padding:'6px 6px 6px 12px'}}><p role="status" style={{flex:1,minWidth:0}}>{onHold?'Today’s check is saved.':gate.reason}</p><button type="button" aria-label="REVIEW MY CHECKS" style={{...quiet,width:'auto',flexShrink:0}} onClick={()=>setChecksOpen(true)}>Change</button></div>:headHold||campHold?null:<div style={stack}>
  <div style={{order:healthFirst?0:2}}>{health}</div>
  <fieldset style={{order:1}}><legend>Readiness before training</legend>
   {recordedGap!=null&&recordedGap>=7&&!returnPeriod&&!saved?.returningAfterBreak?<p role="note" style={{color:C.chalk}}>Nothing logged here for {recordedGap} days. If you’ve had a break from training, tick the box below first.</p>:null}
   {QUESTIONS.map((x,i)=><Ask key={i} text={x} value={effective[i]} onAnswer={v=>setAnswers(a=>Array.from({length:5},(_,j)=>j===i?v:a[j]||''))}/>)}
   <Ask text={RESTRICTION} value={restriction===null?'':restriction?'y':'n'} onAnswer={v=>setRestriction(v==='y')}/>
   <Ask text={PAIN} value={pain===null?'':pain?'y':'n'} onAnswer={v=>setPain(v==='y')}/>
   <label style={{display:'block',padding:'10px 0',borderTop:'1px solid '+C.line}}>Anything hard in your sport that isn’t in your plan?<select style={input} value={sportChange} onChange={e=>setSportChange(e.target.value)}><option value="">No, it’s as planned</option><option value="near">Yes, within two days either side</option><option value="today">Yes, today</option></select></label>
   <label style={{display:'flex',alignItems:'center',gap:10,minHeight:48,borderTop:'1px solid '+C.line}}><input type="checkbox" checked={returning||!!returnPeriod} disabled={!!returnPeriod||saved?.returningAfterBreak===true} onChange={e=>setReturning(e.target.checked)}/>Starting back after 7 or more days away from training</label>
   {returning&&!returnPeriod?<label>How long were you away?<select style={input} value={breakWeeks} disabled={saved?.returningAfterBreak===true} onChange={e=>setBreakWeeks(Number(e.target.value))}><option value={1}>7–13 days · one lighter week</option><option value={2}>14–27 days · two lighter weeks</option><option value={4}>28 days or more · four lighter weeks</option></select></label>:null}
   {returnPeriod?<p>{returnPeriod.awaitingRecordedWork&&today>returnPeriod.end?'You haven’t logged enough lighter workouts yet, so the lighter plan carries on. Trained elsewhere? Ask your coach.':'Lighter weeks until '+dateLabel(returnPeriod.end)+'. No power, intervals or weight increases yet.'}</p>:null}
   {returning||returnPeriod?<p>If you were off with an injury, illness or a medical restriction, follow your doctor’s or physio’s advice instead.</p>:null}
   <div style={{marginTop:SP.x3}}>{untouched?<button type="button" style={{...primary,minHeight:56}} disabled={busy||screenPending} onClick={noneApply}>NONE OF THESE APPLY TODAY</button>:<button type="button" style={{...primary,minHeight:56}} disabled={busy||screenPending||effective.length!==5||effective.some(x=>!['y','n'].includes(x))||restriction===null||pain===null} onClick={()=>save(effective,restriction,pain,gate)}>SAVE READINESS CHECK</button>}</div>
   {confirmed?null:!untouched&&(effective.some(x=>!x)||restriction===null||pain===null)?<p role="status" style={{marginTop:10}}>Answer every question to carry on.</p>:null}</fieldset>{checksDone?<button type="button" style={{...quiet,order:3}} onClick={()=>setChecksOpen(false)}>HIDE MY CHECKS</button>:null}</div>}
  <AdaptiveWorkoutPanel ledger={ledger} session={day.session} athleteGate={actualGate} headHold={!!(headHold||campHold)} today={today} adult={adult} age={athlete?.age} onChange={onCommit} saveBusy={busy} onRest={onRest} onClock={onClock} onCancelClock={onCancelClock} onClose={null}/>
 </>:day.session?<article data-testid="today-session" style={{border:'1px solid '+C.accent,padding:SP.x4}}>
   <p style={{color:C.accent,fontWeight:700}}>{headline}</p>
   <h2 style={{marginTop:2}}>{shown}</h2>
   <p>{shownBlocks.map(exerciseTitle).join(' · ')}</p>{whyLines}{onHold&&open&&!campHold?<p role="note" data-testid="today-hold" style={{color:C.chalk,background:soft(C.warn),borderRadius:RAD.s,padding:'10px 12px'}}>{(headHold?gate.reason:resume.reason)||'Training is on hold today.'}{record?' What you’ve logged is kept.':''}</p>:null}
   {record&&record.status!=='started'?<p role="status"><strong>{record.status==='completed'?'✓ Done':shortSessionDone(record)?'✓ Short session done':'Ended early. Your sets are kept'}</strong>{record.status==='completed'||shortSessionDone(record)?(w=>w&&w.done>=1?' · gym day '+Math.min(w.done,w.planned)+' of '+w.planned+' this week':null)(gymWeek(ledger,today)):null}</p>:null}
   <button type="button" style={{...(record&&(record.status!=='started'||!resume.allowed)?input:primary),minHeight:56,fontSize:FS.lead,marginTop:SP.x3}} onClick={()=>onTrain?onTrain():setShow(true)}>{record&&record.status==='started'?resume.allowed?'CARRY ON':'REVIEW WORKOUT':'OPEN WORKOUT'}</button>
  </article>:<article style={{padding:SP.x4}}><h2>{headline}</h2>{day.trainingType==='rest'?<p>Rest is part of the plan. Eat well and take it easy.</p>:day.trainingType==='sport'?<p>Your sport is today’s training. Nothing to do in the gym.</p>:day.status==='coach-ended'?<p>Your training records are kept. Choose your next plan.</p>:null}{finished?<div data-testid="plan-finished" style={{display:'grid',gap:SP.x2}}>{finished.trained?<p>You trained on {finished.trained} of {finished.planned} planned gym days.</p>:null}<p>Everything you logged is kept. Lifts you have done before still show what you lifted last.</p>{finished.chosen?null:<button type="button" style={{...primary,minHeight:56,fontSize:FS.lead,marginTop:SP.x2}} onClick={openSetup}>CHOOSE MY NEXT PLAN</button>}</div>:null}{nextGym?<p>Next gym day: {dateLabel(nextGym.date)}</p>:null}</article>}
 {upcoming?<section aria-label="Upcoming programme preview" style={{background:C.raise,borderRadius:RAD.s,padding:12}}><h3>Programme starts {dateLabel(upcoming.start)}</h3><p>{upcoming.firstGym?'First gym workout: '+dateLabel(upcoming.firstGym.date)+'.':'No gym workout in the first seven days of this programme.'}</p>{upcoming.days.map(d=><p key={d.date}>{dateLabel(d.date)} · {kind[d.trainingType]||'Not scheduled'}{d.session?' · '+d.session.plannedMinutes+' min':''}</p>)}</section>:null}
 {adult&&day.plan&&!day.session?<LearningCard ledger={ledger} today={today} headHold={headHold||campHold} busy={busy} onCommit={onCommit} onHeadKnock={onHeadKnock}/>:null}
 {view==='today'&&adult&&morningPanel?<details data-testid="adaptive-morning" open={morningFirst||undefined} style={{border:'1px solid '+C.line,borderRadius:RAD.m,background:C.card,padding:'6px 14px'}}><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer',fontWeight:800}}>Morning heart rate and HRV</summary>{morningPanel}<HelpLink topic="morning" label="How the morning check works"/></details>:null}
 {view==='today'&&week.length?<section aria-label="Your training week"><div className="o8-week" style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:4}}>{week.map(d=>{const on=d.date===today,gym=/gym/.test(d.trainingType||''),did=d.record?.status==='completed'||shortSessionDone(d.record)||ledger.sessions&&Object.values(ledger.sessions).some(x=>x.date===d.date&&x.status==='completed');return <div key={d.date} role="img" aria-label={dateLabel(d.date)+' · '+(kind[d.trainingType]||d.status)+(did?', done':'')+(on?', today':'')} style={{textAlign:'center',padding:'8px 0',borderRadius:RAD.s,background:on?soft(C.accent):'transparent',border:'1px solid '+(on?C.accent:'transparent'),fontSize:FS.micro,lineHeight:1.4,color:gym?C.chalk:C.ash}}><div style={{color:C.ash}}>{new Date(d.date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'})}</div><div style={{fontWeight:gym?800:500}}>{did?'✓':short[d.trainingType]||'–'}</div></div>;})}</div></section>:null}
 {newPlanFrom?<p role="note" data-testid="new-plan-from" style={{color:C.chalk}}>Your new plan starts {dateLabel(newPlanFrom)}. Until then, carry on with this one.</p>:null}
 {lastWeek?<p role="note" data-testid="plan-last-week" style={{color:C.chalk}}>This is the last week of your plan. You can choose the next one any day now.</p>:null}
 {(view==='today'||!day.session)&&!(finished&&!finished.chosen)?<button type="button" aria-label="CHANGE FUTURE TRAINING PLAN" style={quiet} onClick={openSetup}>Change my training plan</button>:null}{error&&<p role="alert">{error}</p>}
 </section>;
}
function ShareCoachCompletion({record,controller}){
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 return <div style={{background:C.raise,borderRadius:RAD.s,padding:8}}><button type="button" style={input} disabled={busy} onClick={()=>setConfirm(x=>!x)}>{confirm?'CANCEL SHARING':'SHARE COMPLETION WITH COACH'}</button>{confirm?<><p>Share only that this exact planned session was completed. Your weights, reps, health answers, food and notes stay private.</p><button type="button" style={primary} disabled={busy} onClick={async()=>{setBusy(true);setNotice('');try{await controller.coachShareLocalCompletion({assignmentId:record.plan.coachSource.assignment,sessionId:record.id,confirmed:true});setNotice('Completion shared.');setConfirm(false);}catch{setNotice('Completion was not shared. The exact prescribed work and current coach access must be verified.');}finally{setBusy(false);}}}>CONFIRM SHARE COMPLETION</button></>:null}{notice&&<p role="status">{notice}</p>}</div>;
}
const setsSaid=n=>n+(n===1?' set':' sets')+' logged';
// The athlete's own numbers from one saved workout, exactly as logged. Nothing is worked out or compared here.
export function loggedLines(record){
 return (record?.dose?.blocks||[]).map(b=>{
  const name=exerciseTitle(b);
  if(b.sets){const sets=Array.from({length:b.sets},(_,i)=>record.sets?.[b.id+':'+i]).filter(x=>x?.completed);
   return {id:b.id,name,text:sets.map(x=>(x.weight?x.weight+' kg × ':'')+(x.reps!=null?x.reps+' reps':x.seconds!=null?x.seconds+'s':x.distanceM!=null?x.distanceM+' m':'done')).join(', ')};}
  const w=record.blocks?.[b.id],n=w?.intervals?Object.values(w.intervals).filter(x=>x.completed).length:0;
  return {id:b.id,name,text:n?n+' of '+b.intervals.count+' intervals':w?.completed&&w.seconds?Math.round(w.seconds/60*10)/10+' min':''};
 }).filter(x=>x.text);
}
// A cardio day has no sets to count, so it says what was done instead of "0 sets logged".
export function workSaid(record){
 const n=Object.values(record.sets||{}).filter(x=>x.completed).length,other=n?[]:loggedLines(record);
 return other.length?other.map(x=>x.name+' · '+x.text).join(' · '):setsSaid(n);
}
export function AdaptiveProgressPanel({ledger,today,coachController,onCommit,adult=false}){
 const [notice,setNotice]=useState('');
 const review=useAdaptiveReview(ledger,today,adult);
 const records=Object.values(ledger.sessions).filter(r=>r.date<=today).sort((a,b)=>b.date.localeCompare(a.date));
 return <section style={stack} aria-label="Flexible training progress"><AdaptiveReview focus={review.focus} week={review.week}/><h2>Your workouts</h2>{records.length?<p>{records.filter(r=>r.status==='completed').length} finished{records.some(shortSessionDone)?' · '+records.filter(shortSessionDone).length+' short':''} · {records.filter(r=>r.status==='stopped'&&!shortSessionDone(r)).length} ended early</p>:<p>Nothing yet. Your first workout will show here.</p>}{progressLines(ledger,today).filter(x=>!(review.week&&x.k==='week')).map(x=><p key={x.k}>{x.text}</p>)}{records.map(r=>{
  const p=ledger.plans.find(x=>x.version===r.plan.version&&x.id===r.plan.id);
  const shareable=!!coachController?.coachLocalAvailable&&r.status==='completed'&&r.dose.actualDose==='normal'&&!!r.plan.coachSource&&!p?.coachEndedFrom;
  const shareResults=!!coachController?.coachLocalAvailable&&!!coachController.coachShareLocalPerformance&&['completed','stopped'].includes(r.status)&&r.dose.actualDose==='normal'&&!!r.plan.coachSource&&!p?.coachEndedFrom;
  return <article key={r.id}><strong>{dateLabel(r.date)} · {shortSessionDone(r)?'Short session finished':({completed:'Finished',stopped:'Ended early',started:'Not finished'})[r.status]||r.status}</strong><p>{workSaid(r)}{r.dose.actualDose==='recovery'?' · recovery session':r.dose.actualDose==='reduced'?' · easier session':''}</p>{loggedLines(r).length?<details><summary style={{minHeight:44,cursor:'pointer'}}>What you logged</summary>{loggedLines(r).map(x=><p key={x.id}><strong>{x.name}</strong> · {x.text}</p>)}</details>:null}{r.standIn!==undefined||r.swaps?<KeptStandIn record={r} ledger={ledger}/>:null}{r.plan.coachSource?<p>Coach-assigned workout{p?.coachEndedFrom?' · access ended':''}</p>:null}{shareable?<ShareCoachCompletion record={r} controller={coachController}/>:null}{shareResults?<ShareCoachPerformance record={r} controller={coachController}/>:null}{r.status==='started'&&p?.coachEndedFrom&&onCommit?<button type="button" style={input} onClick={async()=>{try{await onCommit(stopAdaptiveSession(ledger,r.id,'other'));setNotice('Partial workout kept.');}catch(e){setNotice(e.message);}}}>KEEP PARTIAL RECORD AND CLOSE</button>:null}</article>;
 })}{notice&&<p role="status">{notice}</p>}</section>;
}
