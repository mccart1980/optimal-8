// Synthetic workout proof only. Uses the same app palette, rest clock,
// approved exercise clips and ledger as the eventual athlete workflow.
import React,{useState,useEffect,useRef} from 'react';
import './adaptive-set-glance.css';
import {LiftTempoControls} from './lift-tempo-ui.jsx';
import {cancelActiveLiftTempo} from './lift-tempo.js';
import {C,FS,RAD,SP,soft,Icon,Meter} from './ui.jsx';
import {HelpLink} from './help-ui.jsx';
import {WorkoutMonitorLine} from './workout-monitor-line.jsx';
import {Still} from './gym.jsx';
import {hasThumb} from './thumbs.js';
import {exerciseTitle,exerciseSteps,exerciseAsk,exerciseClip,dayNote,effortShort,doseLine,clock} from './exercise-how.js';
import {adaptiveCoachingCue} from './adaptive-coaching-cues.js';
import {loadStepKey,loadStepLabel,validLoadStep,rememberAdaptiveLoadStep,clearAdaptiveLoadStep} from './adaptive-load-steps.js';
import {WarmUpGuide,RampGuide} from './adaptive-preparation-ui.jsx';
import {ShowMe} from './showme.jsx';
import {StudioInline} from './studio-preview.jsx';
import {markActualHRWorkoutStart,actualHRWorkoutStart} from "./native-workout-heart-rate.js";
import {adaptiveClockStart,adaptiveClockBounds,validAdaptiveClockPair,stampAdaptiveClockStart,stampAdaptiveClockEnd} from "./adaptive-workout-clock.js";
import {useAutoWorkoutHR,useMonitoredWorkoutHR,WorkoutHeartRateSummary} from "./native-workout-heart-rate-ui.jsx";
import {NativeWorkoutSensors,stopNativeSensorsForWorkout} from './native-sensor-runtime.jsx';
import {ADAPTIVE_CATALOG,TEACHES,exerciseAvailable,LEGACY_BENCH_WARNING} from './adaptive-catalog.js';
import {TeachMe} from './youth-pathway/teach-ui.jsx';
import {learningNow,learningState,startLearning,endLearning,practiseInWorkout,practisedIn} from './adaptive-learning.js';
import {STUDIO_UNIFORM} from './studio-uniform.js';
import {SessionFinish} from './adaptive-session-wins-ui.jsx';
import {nextAdaptiveVisit} from './adult-session-display.js';
import {dayHelp} from './adaptive-day-help.js';
import {KeptStandIn} from './adaptive-stand-in-kept-ui.jsx';
import {resumeState} from './adaptive-resume.js';
import {lastNormalSession,fullButDifferent} from './adaptive-last-normal.js';
import {markAdaptiveShort,clearAdaptiveShort,finishAdaptiveShort,swapAdaptiveBlockToday,unswapAdaptiveBlockToday} from './adaptive-records.js';
import {kitSwapFor,plannedLiftView,standInDayBefore,kitSwapCreation,KIT_SWAP_KINDS,KIT_SWAPS_MOST} from './adaptive-kit-swap.js';
import {shortPlan,shortSessionDone} from './adaptive-short-session.js';
import {beginAdaptiveSession,adaptivePreviousContext,adaptiveProgressionAdvice,logAdaptiveSet,undoAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,stopAdaptiveSession,completeAdaptiveSession} from './adaptive-ledger.js';
const stack={display:'grid',gap:SP.x3,fontSize:FS.body};
const button={width:'100%',fontFamily:'inherit',fontSize:'inherit',lineHeight:'inherit',fontWeight:'inherit',minHeight:48,borderRadius:RAD.s,border:'1px solid '+C.ring,padding:SP.x2,color:C.chalk,background:C.raise};
const primary={...button,background:C.accent,color:C.on,fontWeight:800};
const field={...button,boxSizing:'border-box'};
const num=v=>v===''?null:Number(v);
const readLabel={G:'Ready',Y:'Reduced day',R:'Recovery only',ill:'Ill / do not train'};
const small={fontSize:FS.meta,color:C.ash,lineHeight:1.4,margin:0};
const cell={...field,padding:'0 6px',textAlign:'center',fontSize:FS.body,fontWeight:700,marginTop:4,minWidth:0};
const quiet={...button,border:'none',background:'transparent',color:C.accent,fontWeight:700,fontSize:FS.meta,width:'auto',padding:'0 8px'};
const gapFor=b=>b.alternateWith?Math.max(120,b.restSeconds):b.restSeconds;
const shown=x=>[Number.isFinite(x?.weight)?x.weight+' kg':null,x?.reps!=null?x.reps+' reps':x?.seconds!=null?x.seconds+' s':x?.distanceM!=null?x.distanceM+' m':null].filter(Boolean).join(' × ')||'Done';
// One set is one row: what you lifted, how many, how many were left in you, and LOG. A weight already logged on the set before
// is offered for the next one; nothing is saved until LOG is pressed.
function SetEntry({block:b,index,actual,carry=null,onSave,onUndo,onRest,readOnly,restDue=false,pairedRest=null,paired=false,partner=null,tempoAllowed=false,pending=false}){
 const [weight,setWeight]=useState(actual?.weight??''),[touched,setTouched]=useState(false),[value,setValue]=useState(actual?.reps??actual?.seconds??actual?.distanceM??''),[rir,setRir]=useState(actual?.rir??'');
 const target=b.reps?'Reps':b.holdSeconds?'Seconds held':'Metres carried',unit=b.reps?'Reps':b.holdSeconds?'Seconds':'Metres';
 const prefix=`${exerciseTitle(b)}, set ${index+1}`,done=actual?.completed===true,loaded=!b.unloaded&&!!b.reps,kg=touched||done||weight!==''?weight:carry??'';
 const clearedWeight=loaded&&touched&&String(kg).trim()==='';
 const aim=b.reps?(b.reps[0]===b.reps[1]?b.reps[0]:b.reps.join('–')):b.holdSeconds||b.distanceM,side=b.side==='four-directions'?' each way':b.unilateral||b.side==='each'?' each side':'';
 const cells=[loaded,true,b.effort?.method==='rir'].filter(Boolean).length,rest=paired?pairedRest:gapFor(b);
 return <fieldset data-set-done={done?'1':undefined} className="o8-adaptive-glance-set" style={{border:'1px solid '+(done?C.doneEdge:C.line),borderRadius:RAD.s,padding:'10px 10px 12px'}}><legend><span>Set {index+1} · Today’s target</span><strong>{aim} {unit.toLowerCase()}{side}{done?' ✓':''}</strong></legend>
  {readOnly?<p className="o8-adaptive-glance-actual">{done?shown(actual):'Not done'}</p>:<div style={{display:'grid',gap:SP.x2}}>
   {done?<div className="o8-adaptive-glance-record"><span>Recorded</span><strong data-testid="adaptive-recorded-set">{shown(actual)}</strong></div>:null}
   <div className="o8-adaptive-glance-entry" data-testid="adaptive-actual-entry">{done?'Actual numbers · edit if needed':'Enter actual numbers'}</div>
   {clearedWeight?<p role="status">Enter the actual weight (0 kg or more).</p>:null}
   <div className="o8-adaptive-glance-inputs" style={{display:'grid',gridTemplateColumns:`repeat(${cells},minmax(0,1fr))`,gap:6,alignItems:'end'}}>
    {loaded?<label style={{fontSize:FS.micro}}>kg<input style={cell} type="number" inputMode="decimal" min="0" step="0.1" placeholder="0" aria-label={prefix+' weight kg'} value={kg} onChange={e=>{setTouched(true);setWeight(e.target.value)}}/></label>:null}
    <label style={{fontSize:FS.micro}}>{unit}<input style={cell} type="number" inputMode="numeric" min="1" placeholder={String(aim)} aria-label={prefix+' '+target} value={value} onChange={e=>setValue(e.target.value)}/></label>
    {b.effort?.method==='rir'?<label style={{fontSize:FS.micro}}>Reps left<input style={cell} type="number" inputMode="numeric" min="0" max="10" placeholder="–" aria-label={prefix+' reps left in you, RIR'} value={rir} onChange={e=>setRir(e.target.value)}/></label>:null}
    <button className="o8-adaptive-glance-log" type="button" aria-label={done?'UPDATE LOGGED SET':'LOG SET'} style={{...(done?{...button,background:soft(C.accent)}:primary),fontSize:FS.body,padding:'0 8px',fontWeight:800}} disabled={pending||clearedWeight} onClick={async()=>{cancelActiveLiftTempo();if(await onSave({exerciseId:b.id,index,kg:loaded?num(String(kg)):null,reps:b.reps?num(value):null,rir:num(rir),seconds:b.holdSeconds?num(value):null,distanceM:b.distanceM?num(value):null,completed:true}))setWeight(kg)}}>{done?'UPDATE LOGGED SET':'LOG SET'}</button>
   </div>
   {tempoAllowed&&!done&&b.reps&&b.tempo?<LiftTempoControls allowed reps={b.reps} tempo={b.tempo} unilateral={b.unilateral}/>:null}
   {done&&(onUndo||onRest&&restDue&&rest)?<div className="o8-adaptive-glance-actions" style={{display:'flex',gap:SP.x2,justifyContent:'flex-end'}}>
    {onRest&&restDue&&rest?<button style={{...primary,display:'flex',alignItems:'center',justifyContent:'center',gap:8,flex:1,width:'auto'}} type="button" disabled={pending} onClick={()=>{cancelActiveLiftTempo();onRest(rest,paired&&rest===60)}}><Icon n="timer" size={20}/>START REST · {clock(rest)}{paired&&rest===60&&partner?', THEN '+partner.toUpperCase():''}</button>:null}
    {onUndo?<button type="button" disabled={pending} aria-label="UNDO THIS SET" style={{...quiet,border:'1px solid '+C.line}} onClick={async()=>{if(await onUndo({exerciseId:b.id,index})){setWeight('');setTouched(false);setValue('');setRir('');}}}>UNDO SET</button>:null}
   </div>:null}
   {onRest&&restDue&&paired&&rest===60?<button style={quiet} type="button" disabled={pending} onClick={()=>{cancelActiveLiftTempo();onRest(120)}}>STAYING ON THIS LIFT? REST 2:00</button>:null}
  </div>}</fieldset>;
}
// Today's weight in a few words. The full reasoning stays one tap away, word for word.
const todayShort=x=>({increase:`try ${x.kg} kg`,'trial-increase':`try ${x.kg} kg on your first set, ${x.targetReps} reps`,reduce:`go down to ${x.kg} kg`,reps:(x.kg?`stay at ${x.kg} kg`:'same movement')+`, aim for ${x.targetReps} reps`,'quality-reps':`aim for ${x.targetReps} controlled reps`,'quality-review':'same again, clean reps','review-easier':'go lighter than last time',
 'bridge-reps':`stay at ${x.kg} kg, try ${x.targetReps} reps`,'bridge-tempo':`stay at ${x.kg} kg and slow each rep down`,'bridge-control':`stay at ${x.kg} kg, ${x.targetReps} better reps`,'boundary-rep':`stay at ${x.kg} kg, up to ${x.targetReps} reps`,
 'fixed-repeat':`${x.kg} kg again`,'fixed-reps':`stay at ${x.kg} kg, up to ${x.targetReps} reps`,'fixed-review':`stay at ${x.kg} kg`,'review-step':`stay at ${x.kg} kg`,'confirm-step':`${x.kg} kg. You may be ready for more`,hold:`${x.kg} kg again, or go easier`}[x.kind]||(x.kg?`${x.kg} kg again`:'same again'));
const startShort={'stand-in':'Stand-in for today. Start light and find today’s weight.','first-bodyweight':'First time. Start with a few easy reps.','first-record':'First time. Start light and build up in small steps.','stopped-symptoms':'Last time you stopped for pain or illness. Start from light.','current-set-below-target':'That set fell short. Don’t go up. Use less if you need to.','reduced-or-incomplete':'Last time was a lighter or shorter session. Find a manageable weight.'};
const dayOf=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const setsLine=sets=>{const w=[...new Set(sets.map(s=>s.weight??null))],n=sets.map(s=>s.reps??(s.seconds!=null?s.seconds+' s':s.distanceM+' m'));return w.length===1?(Number.isFinite(w[0])?w[0]+' kg × ':'')+n.join(', '):sets.map((s,i)=>(Number.isFinite(s.weight)?s.weight+' kg × ':'')+n[i]).join(' · ');};
function PreviousExercise({ledger,block,date,readiness,readOnly,onRemember,onClear,standIn=false}){
 const key=loadStepKey(block.id),saved=key?ledger.loadSteps?.[key]:undefined;
 const [draft,setDraft]=useState(saved??''),[fixedLoad,setFixedLoad]=useState(false);
 // What is being typed is a draft. Advice only ever uses the saved step, so a half-typed 2.5 is never read as 2,
 // and the box can't be taken away by the advice while they type in it.
 const savedHere=React.useRef(false),summary=React.useRef(null),draftStep=draft===''?null:Number(draft),draftGood=draftStep!==null&&validLoadStep(draftStep);
 const priorStep=React.useRef({saved,key});
 // The initial state already reflects the saved value. A late first effect
 // must not reset a weight increment the athlete has just typed.
 useEffect(()=>{const previous=priorStep.current;priorStep.current={saved,key};if(previous.key!==key||!Object.is(previous.saved,saved)){setDraft(saved??'');if(savedHere.current){savedHere.current=false;summary.current?.focus({preventScroll:true});}}},[saved,key]);
 const previous=adaptivePreviousContext(ledger,block.id,date);
 // A stand-in for today (kit taken) is never given a weight: no number is carried over from any other exercise or day.
 const {suggestion,benchmarkDate,context:reason,guide}=standIn?{suggestion:null,benchmarkDate:null,context:'stand-in'}:adaptiveProgressionAdvice(plannedLiftView(ledger,block.id),block.id,date,block,{readiness,increment:saved??null,fixedLoad});
 // "Last time was a lighter or shorter session" is only said when it was. A full session with other sets or reps is that.
 const context=reason==='reduced-or-incomplete'&&fullButDifferent(ledger,previous,block)?'different-dose':reason;
 // Cycle 10 guides: a plain repeat after rest, a ceiling for a recovery week, or how to find a first weight. Never progression.
 const guideShort=guide&&({'return-repeat':`${guide.kg} kg again, up to ${guide.targetReps} reps`,'return-repeat-amber':`${guide.kg} kg again, up to ${guide.targetReps} reps`,'recovery-load':`recovery week, no more than ${guide.kg} kg, up to ${guide.targetReps} reps`,'limit-after-amber':`no more than ${guide.kg} kg, up to ${guide.targetReps} reps`,'limit-after-rest':`no more than ${guide.kg} kg, up to ${guide.targetReps} reps`,'limit-after-stop':`no more than ${guide.kg} kg, up to ${guide.targetReps} reps`,'limit-after-eased-and-rest':`no more than ${guide.kg} kg, up to ${guide.targetReps} reps`,
  calibrate:`find your weight: ${guide.reps?.[0]} to ${guide.reps?.[1]} reps with ${guide.reserve?.[0]} to ${guide.reserve?.[1]} left`})[guide.kind];
 const guideText=guide&&({
  'return-repeat':`Since your last full session of this lift you have only had rest: a missed session or your planned lighter week. Repeat that session from ${guide.benchmarkDate?dayOf(guide.benchmarkDate):'last time'}: ${guide.kg} kg for up to ${guide.targetReps} controlled reps per set. Warm up first. Use less weight or stop if today’s reserve or form is not there. Do not increase today.`,
  'return-repeat-amber':`Your last session of this lift was an eased amber day, and you finished all of it. Today is green, so go back to your last full session${guide.benchmarkDate?' from '+dayOf(guide.benchmarkDate):''}: ${guide.kg} kg for up to ${guide.targetReps} controlled reps per set. Warm up first. Use less weight or stop if today’s reserve or form is not there. Do not increase today.`,
  'recovery-load':`This is a planned recovery week. Keep it clearly lighter than your last full session (${guide.benchmarkKg} kg${guide.benchmarkDate?' on '+dayOf(guide.benchmarkDate):''}): no more than ${guide.kg} kg, for up to ${guide.targetReps} reps per set, with ${block.effort?.min} to ${block.effort?.max} reps left.${guide.acrossAmberDays?` You have had an eased amber day on this lift since then, so ${guide.kg} kg is the most you lift today, not a target: go lighter if today’s reserve or form is not there.`:''} Do not add weight, sets or reps this week. This lighter week does not change your normal weight.`,
  'limit-after-amber':`Since you last did today’s sets in full${guide.benchmarkDate?' ('+dayOf(guide.benchmarkDate)+')':''} you have had ${guide.acrossAmberDays>1?guide.acrossAmberDays+' eased amber days':'an eased amber day'} on this lift, and you finished all of that eased work. Today is green. The most to lift today is the weight from that day: ${guide.kg} kg, for up to ${guide.targetReps} controlled reps per set. That is a limit, not a target: warm up first, and use less weight or stop if today’s reserve or form is not there. Do not go above it today.`,
  'limit-after-rest':`You have missed sessions since you last did today’s sets in full${guide.benchmarkDate?' ('+dayOf(guide.benchmarkDate)+')':''}. Today is green. The most to lift today is the weight from that day: ${guide.kg} kg, for up to ${guide.targetReps} controlled reps per set. That is a limit, not a target: warm up first, build up to it, and use less weight or stop if today’s reserve or form is not there. Do not go above it today.`,
  'limit-after-stop':`Since you last did today’s sets in full${guide.benchmarkDate?' ('+dayOf(guide.benchmarkDate)+')':''} ${guide.acrossStoppedSessions>1?guide.acrossStoppedSessions+' sessions with this lift were':'a session with this lift was'} cut short for time or tiredness after you had finished the lift${guide.acrossAmberDays?`, and you have had ${guide.acrossAmberDays>1?guide.acrossAmberDays+' eased amber days':'an eased amber day'} on it`:''}. Today is green. The most to lift today is the weight from that day: ${guide.kg} kg, for up to ${guide.targetReps} controlled reps per set. That is a limit, not a target: warm up first, and use less weight or stop if today’s reserve or form is not there. Do not go above it today.`,
  'limit-after-eased-and-rest':`Since you last did today’s sets in full${guide.benchmarkDate?' ('+dayOf(guide.benchmarkDate)+')':''} you have had eased or shortened work on this lift, and missed sessions or a lighter week as well. Today is green. The most to lift today is the weight from that day: ${guide.kg} kg, for up to ${guide.targetReps} controlled reps per set. That is a limit, not a target: warm up first, build up to it, and use less weight or stop if today’s reserve or form is not there. Do not go above it today.`,
  calibrate:guide.reps&&guide.reserve?`Warm up, then start with a weight you are sure you could lift ${guide.reps[1]+guide.reserve[1]+4} times or more. Do ${guide.reps[0]} reps. If you could have done more than ${guide.reserve[1]} extra, add one small step for the next set. Stop adding once a set leaves ${guide.reserve[0]} to ${guide.reserve[1]} in hand. Log the weight, the reps and the reps you had left: next time the app builds from them.`:null
 })[guide.kind];
 const contextText={
  'first-bodyweight':'No comparable set recorded yet. Start with comfortable controlled bodyweight reps, stop before technique changes and record what you actually complete.',
  'first-record':'Start with a light weight you can control. Warm up, then increase only in small steps until you can complete the planned reps and still have the requested reps left. Record the working weight, reps and effort.',
  'older-history':'Your matching history is older than two weeks. It is useful context, not a new load recommendation. Re-establish a comfortable working load for this dose.',
  'missing-log':'A scheduled exposure has no matching log. If you trained elsewhere, your history here is still incomplete. Re-establish a manageable load before progressing.',
  'newer-clean-other-dose':'You have completed this lift more recently with a different set and rep scheme. The older repeat is not a useful target. Warm up and choose a manageable load within today’s reps and reserve; no automatic increase is suggested.',
  'finished-before-stop':'You finished this lift before a recent session was cut short, and did more than the older record. The older repeat is not a useful target. Warm up and choose a manageable load within today’s reps and reserve; no automatic increase is suggested.',
  'different-plan':'This is a new programme. Start light, warm up in small steps and choose a weight that leaves the requested reps in hand. Your old record is for reference only.',
  'phase-change':'Your training phase changed. Start light and work up only to a weight that leaves the requested reps in hand today. Do not increase just because the phase changed.',
  'stand-in':'This stands in for the planned exercise today only. Do not carry a weight over from another exercise. Start light and build up to a weight that leaves the reps asked for in hand. Your sets are saved under this exercise.',
  'different-variant':'This exercise variation is different. Do not transfer the old weight. Start light and work up to today’s planned reps while keeping the requested reps in hand.',
  'different-dose':'Today’s sets, reps or rest differ from your last logged work. Start light and work up only while you can complete today’s reps with the requested reps left. Your previous record is a reference, not a starting-weight instruction.',
  'unsuccessful-different-dose':'The intervening prescription was not fully confirmed at the target effort. Re-establish today’s comfortable load before progressing.',
  'planned-recovery':'A planned recovery period separates these workouts. Today’s targets are different; start light and work up only to a comfortable load for today’s reps and effort.',
  'reduced-or-incomplete':'The last relevant session was reduced, recovery-only or incomplete. Re-establish a manageable working load; do not make up missed work.',
  'stopped-symptoms':'The previous session was stopped for pain or illness. Do not use it as a load benchmark; follow the clearance and readiness guidance before training.',
  'current-set-below-target':'Your logged set did not meet today’s reps or effort. Do not increase. Use an easier load if you can train comfortably, or stop if form or symptoms are a concern.',
  'unconfirmed-sets':'Your previous sets did not establish a reliable working weight. Start light, keep the requested reps in hand and log your actual weight, reps and effort. Do not force an increase.'
 }[context];
 const why={minHeight:44,padding:'11px 0',cursor:'pointer',color:C.accent,fontSize:FS.meta};
 if(!previous)return !readOnly?<div className="o8-adaptive-glance-history" aria-label="Starting load guidance"><div className="o8-adaptive-glance-prior" data-testid="adaptive-prior-record"><span>Previous</span><p>No previous record for this exercise</p></div>{(contextText||guideText)?<><p className="o8-adaptive-glance-advice" style={{color:C.chalk}}><strong data-testid={guideShort?'load-guide':undefined}>{guideShort?'First time. '+guideShort[0].toUpperCase()+guideShort.slice(1)+'.':startShort[context]||'Start light and find today’s weight.'}</strong></p><details><summary style={why}>How to find your weight</summary><p>{guideText||contextText}</p></details></>:null}</div>:null;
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
  'confirm-step':`You did every rep at ${suggestion.kg} kg with enough left. Tell the app the smallest weight you can add and it works out today’s weight. Until then, stay at ${suggestion.kg} kg. A big jump needs two good sessions first.`,
  hold:`Repeat or use an easier load/variation; last logged ${suggestion.kg} kg. Keep the prescribed effort and range; never force reps.`
 })[suggestion.kind];
 const askStep=suggestion&&!readOnly&&!fixedLoad&&['confirm-step','increase','trial-increase','bridge-reps','bridge-tempo','bridge-control','repeat-top','review-step','reduce','review-easier'].includes(suggestion.kind)&&block.effort?.method==='rir'&&!block.unloaded&&previous.sets.every(s=>s.weight>0);
 // Only where no weight is given today: the full session before the lighter one, so the light weight isn't all they see.
 const full=!readOnly&&!standIn&&!suggestion&&(!guide||guide.kind==='calibrate')&&['planned-recovery','reduced-or-incomplete','phase-change','different-plan','different-dose','older-history','missing-log'].includes(context)?lastNormalSession(ledger,block,date):null;
 return <div className="o8-adaptive-glance-history" aria-label="Previous exercise record" style={{background:C.raise,padding:'10px 12px 0',borderRadius:RAD.s}}>
  <div className="o8-adaptive-glance-prior" data-testid="adaptive-prior-record"><span>Previous record</span><p>Last time · {dayOf(previous.date)} · {setsLine(previous.sets)}</p></div>
  {full?<p data-testid="last-full-session">That was a lighter day. Last full session · {dayOf(full.date)} · {setsLine(full.sets)}. That’s your record, not a target for today.</p>:null}
  {!readOnly&&!standIn&&standInDayBefore(ledger,block.id,date)?<p data-testid="after-stand-in">You used a stand-in for this on {dayOf(standInDayBefore(ledger,block.id,date))}, so it does not go up today.</p>:null}
  {!readOnly&&(suggestion||contextText||guideText)?<p className="o8-adaptive-glance-advice" style={{color:C.chalk,marginTop:4}}><strong data-testid={!suggestion&&guideShort?'load-guide':undefined}>{suggestion?'Today: '+todayShort(suggestion):guideShort?'Today: '+guideShort:startShort[context]||'Start light and find today’s weight.'}</strong></p>:null}
  <details open={suggestion?.kind==='confirm-step'&&saved===undefined&&!readOnly||undefined}><summary ref={summary} style={why}>{readOnly?'The record':'Why, and change it'}</summary><div style={{display:'grid',gap:SP.x2,paddingBottom:12}}>
   {description&&!readOnly?<>{benchmarkDate&&benchmarkDate!==previous.date?<p>Based on your matching ready-day record from {dayOf(benchmarkDate)}, not the latest logged session.</p>:null}<p>{description}</p></>:null}
   {!description&&guideText&&!readOnly?<p>{guideText}</p>:null}
   {!description&&!guideText&&contextText&&!readOnly?<p>{contextText}</p>:null}
   {previous.variant&&previous.variant!==(block.variant??null)?<p>Previous variation: {previous.variant}. Historical record only; do not transfer that weight.</p>:null}
   <p>{previous.status} · {previous.dose} dose</p>{previous.sets.map(s=><p key={s.index}>Set {s.index+1}: {s.weight==null?'':s.weight+' kg · '}{s.reps!=null?s.reps+' reps':s.seconds!=null?s.seconds+'s':s.distanceM+'m'}</p>)}
   {!readOnly&&(fixedLoad||suggestion?.kg>0||suggestion?.kind==='review-easier')&&block.loadingIntent!=='primary-strength'&&block.effort?.method==='rir'&&!block.unloaded&&['strength','accessory'].includes(block.kind)&&(fixedLoad||previous.sets.every(s=>Number.isFinite(s.weight)&&s.weight>0))?<label style={{display:'flex',gap:8,minHeight:44,alignItems:'center'}}><input type="checkbox" aria-label={exerciseTitle(block)+": only this weight is available today"} checked={fixedLoad} onChange={e=>setFixedLoad(e.target.checked)}/>I only have this weight today</label>:null}
   {askStep?<div><label>Smallest weight you can add (kg)<input type="number" inputMode="decimal" min="0.01" step="0.01" value={draft} onChange={e=>setDraft(e.target.value)} style={field} aria-label={exerciseTitle(block)+' available weight increment kg'}/></label>{draftStep!==null&&!draftGood?<p role="status">Use a number from 0.01 to 50, like 2.5.</p>:null}{key&&onRemember?<><p>{saved!==undefined?'Saved for '+loadStepLabel(key)+'. Update it if the equipment changes.':'Save it for '+loadStepLabel(key)+' and you won’t be asked again.'}</p><button type="button" style={button} disabled={!draftGood||draftStep===saved} onClick={()=>{savedHere.current=true;onRemember(draftStep);}}>SAVE WEIGHT CHANGE</button>{saved!==undefined&&onClear?<button type="button" style={quiet} onClick={()=>onClear()}>FORGET SAVED CHANGE</button>:null}</>:null}</div>:null}
  </div></details></div>;
}
// Cardio and other timed work: one tap when it went as planned, or the minutes you really did.
function TimedEntry({block:b,actual,onSave,readOnly,pending}){
 const [minutes,setMinutes]=useState(actual?.seconds!=null?String(actual.seconds/60):'');
 useEffect(()=>{setMinutes(actual?.seconds!=null?String(actual.seconds/60):'')},[actual?.seconds]);
 if(readOnly)return <p>{actual?.completed?`Logged ${Math.round(actual.seconds/6)/10} min`:'Not done'}</p>;
 return <div style={stack}>{actual?.completed?<p role="status" style={{color:C.chalk}}><strong>✓ {Math.round(actual.seconds/6)/10} min logged</strong></p>:<button type="button" style={primary} disabled={pending} onClick={()=>onSave({exerciseId:b.id,seconds:Math.round(b.minutes*60),completed:true})}>DONE · {b.minutes} MIN AS PLANNED</button>}
  <details><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer',color:C.accent,fontSize:FS.meta}}>{actual?.completed?'Change it':'Did a different time?'}</summary><div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto',gap:SP.x2,alignItems:'end'}}><label style={{fontSize:FS.micro}}>Minutes you did<input aria-label={exerciseTitle(b)+' minutes done'} type="number" inputMode="decimal" style={cell} min="1" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><button type="button" style={{...button,width:'auto',padding:'0 16px'}} disabled={pending||!(Number(minutes)>0)||!Number.isFinite(Number(minutes))||Math.round(Number(minutes)*60)>7200} onClick={()=>onSave({exerciseId:b.id,seconds:Math.round(Number(minutes)*60),completed:true})}>{actual?.completed?'UPDATE LOGGED BLOCK':'LOG BLOCK'}</button></div></details></div>;
}
function IntervalRow({block:b,index,actual,onSave,readOnly,pending}){
 const [work,setWork]=useState(actual?.workSeconds??''),[recovery,setRecovery]=useState(actual?.recoverySeconds??'');
 useEffect(()=>{setWork(actual?.workSeconds??'');setRecovery(actual?.recoverySeconds??'');},[actual?.workSeconds,actual?.recoverySeconds]);
 const last=index===b.intervals.count-1,prefix=exerciseTitle(b)+' interval '+(index+1),done=actual?.completed===true;
 return <fieldset style={{border:'1px solid '+(done?C.doneEdge:C.line),borderRadius:RAD.s,padding:'10px 10px 12px'}}><legend style={{fontSize:FS.meta}}>Interval {index+1} · {clock(b.intervals.workSeconds)}{last?', the last one':' then '+clock(b.intervals.restSeconds)+' easy'}{done?' ✓':''}</legend>
 {readOnly?<p>{done?actual.workSeconds+' s work'+(last?'':' · '+actual.recoverySeconds+' s easy'):'Not logged'}</p>:<div style={{display:'grid',gridTemplateColumns:`repeat(${last?1:2},minmax(0,1fr)) minmax(72px,auto)`,gap:6,alignItems:'end'}}>
  <label style={{fontSize:FS.micro}}>Work, seconds<input type="number" inputMode="numeric" min="1" step="1" placeholder={String(b.intervals.workSeconds)} aria-label={prefix+' work seconds'} style={cell} value={work} onChange={e=>setWork(e.target.value)}/></label>
  {last?null:<label style={{fontSize:FS.micro}}>Easy, seconds<input type="number" inputMode="numeric" min="0" step="1" placeholder={String(b.intervals.restSeconds)} aria-label={prefix+' recovery seconds'} style={cell} value={recovery} onChange={e=>setRecovery(e.target.value)}/></label>}
  <button type="button" disabled={pending} aria-label={done?'UPDATE INTERVAL':'LOG INTERVAL'} style={{...(done?{...button,background:soft(C.accent)}:primary),fontSize:FS.meta,padding:'0 8px',fontWeight:800}} onClick={()=>onSave({exerciseId:b.id,index,workSeconds:num(work),recoverySeconds:last?0:num(recovery),completed:true})}>{done?'UPDATE':'LOG'}</button>
 </div>}
 </fieldset>;
}
function IntervalEntry({block,actual,onSave,onSaveAll,readOnly,pending}){
 const n=block.intervals.count,done=Object.values(actual?.intervals||{}).filter(x=>x.completed).length;
 return <div style={stack}>{actual&&(!actual.intervals||actual.legacyElapsed)?<p>Earlier elapsed-time log ({actual.legacyElapsed?.seconds??actual.seconds}s) is kept separately and does not count as individual intervals.</p>:null}
 {!readOnly&&onSaveAll&&done===0?<button type="button" style={primary} disabled={pending} onClick={onSaveAll}>DONE · ALL {n} AS PLANNED</button>:null}
 {done?<p role="status" style={{color:C.chalk}}><strong>{done} of {n} logged.</strong>{actual.completed&&!actual.metPrescription?' Different from the plan. Your real numbers are kept.':''}</p>:null}
 <details open={readOnly||done>0||undefined}><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer',color:C.accent,fontSize:FS.meta}}>{done?'Each interval':'Something different? Log each one'}</summary><div style={{display:'grid',gap:SP.x2}}>
 {Array.from({length:n},(_,i)=><IntervalRow key={i} block={block} index={i} actual={actual?.intervals?.[i]} onSave={onSave} readOnly={readOnly} pending={pending}/>)}</div></details>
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
// An exercise opened while the workout is on hold: what was logged, to read. No steps, no lead-in sets, no weights to use.
function HeldDetails({block:b,actual}){
 const w=actual.blocks?.[b.id],done=w?.intervals?Object.values(w.intervals).filter(x=>x.completed).length:0;
 const lines=b.sets?Array.from({length:b.sets},(_,i)=>actual.sets?.[b.id+':'+i]).map((x,i)=>x?.completed?'Set '+(i+1)+': '+(Number.isFinite(x.weight)?x.weight+' kg × ':'')+(x.reps!=null?x.reps+' reps':x.seconds!=null?x.seconds+'s':x.distanceM!=null?x.distanceM+' m':'done'):null).filter(Boolean):done?[done+' of '+b.intervals.count+' intervals']:w?.completed&&w.seconds?[Math.round(w.seconds/60*10)/10+' min']:[];
 return <div data-testid="held-details" style={{...stack,marginTop:SP.x3}}>{practisedIn(actual,b.id)?<p>You practised this one.</p>:lines.length?lines.map(t=><p key={t} style={{color:C.chalk}}>{t}</p>):<p>Nothing logged.</p>}</div>;
}
// The short session's time, said for what it covers: the estimate is the warm-up and the exercises. Changing kit and
// the cool-down come on top, by the plan's own minutes for them.
const afterMinutes=dose=>(Number(dose?.coolDownMinutes)||0)+(Number(dose?.setupBufferMinutes)||0);
const shortTime=(minutes,after)=>'About '+minutes+' minutes of warm-up and exercises'+(after>0?', plus up to '+after+' to change kit and cool down.':'.');
// A workout started or resumed in this run of the app stays open when the athlete looks at another tab and comes back.
// Closing the app forgets it, so the next opening asks again. The safety gate (`allowed`) is still read on every draw.
const runs=new WeakMap();
const resumedThisRun=()=>{const store=globalThis.window?.storage;if(!store||typeof store!=='object')return null;let ids=runs.get(store);if(!ids){ids=new Set();runs.set(store,ids);}return ids;};
export function AdaptiveWorkoutPanel({ledger,session,onChange,onRest,onClose,saveBusy=false,athleteGate=null,headHold=true,today=null,onClock,onCancelClock,adult=false,age=null}){
 const [readiness,setReadiness]=useState(''),[cleared,setCleared]=useState(false),[notice,setNotice]=useState(''),[clip,setClip]=useState(null),[teach,setTeach]=useState(null),[stop,setStop]=useState(''),[open,setOpen]=useState(null),[wantShort,setWantShort]=useState(false),[kit,setKit]=useState(null),[resumed,setResumedState]=useState(()=>athleteGate!==null&&!!resumedThisRun()?.has(session.id));
 const setResumed=on=>{if(athleteGate!==null){if(on)resumedThisRun()?.add(session.id);else resumedThisRun()?.delete(session.id);}setResumedState(on);};
 const actual=ledger.sessions[session.id],closed=actual&&actual.status!=='started',real=athleteGate!==null;
 const resultRef=useRef(null),priorResult=useRef({id:session.id,status:actual?.status});
 useEffect(()=>{const prev=priorResult.current;priorResult.current={id:session.id,status:actual?.status};if(real&&prev.id===session.id&&prev.status==='started'&&closed){const result=resultRef.current;if(result){const root=result.closest('.o8-root'),header=root?.querySelector('header'),zoom=Number(root&&getComputedStyle(root).zoom)||1;const top=header?.getBoundingClientRect().bottom??0;result.style.scrollMarginTop=((Math.max(0,top)+4)/zoom)+'px';result.scrollIntoView?.({block:'start',behavior:'auto'});result.focus({preventScroll:true});}}},[real,session.id,actual?.status,closed]);
 const archivedPlan=ledger.plans.find(p=>p.weeks.some(w=>w.sessions.some(s=>s.id===session.id)));
 const archivedGear=archivedPlan?.equipment||[];
 const catalogue=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
 const resume=real?resumeState({gate:athleteGate,record:actual,date:session.date,today}):{allowed:true,reason:''},allowed=resume.allowed;
 // started, and it may not go on: the records stay open to read, and nothing on the screen tells the athlete to train
 const onHold=real&&!!actual&&!closed&&!allowed;
 const writable=resumed&&allowed;
 const observedStart=adaptiveClockStart(actual),freshStart=observedStart!==null&&actualHRWorkoutStart(session.id)===observedStart;
 const closedBounds=adaptiveClockBounds(actual);
 // Resume may reuse an active native capture, not silently create a new one.
 useAutoWorkoutHR(session.id,real&&writable&&actual?.status==="started"&&freshStart);
 const monitoredWorkoutHR=useMonitoredWorkoutHR(session.id,real&&!!actual&&!closed&&writable,!closed&&writable);
 const finishSensors=(completed=false,endMs=Date.now())=>{const valid=validAdaptiveClockPair(observedStart,endMs);if(real)stopNativeSensorsForWorkout(session.id,{completed,startMs:valid?observedStart:null,endMs:valid?endMs:null}).then(result=>{if(!result.stopped)setNotice("Workout record saved. A sensor capture could not stop; open Measurements to stop it manually.");}).catch(()=>setNotice("Workout record saved. Check the sensor capture in Measurements."));};
 useEffect(()=>{if(real&&!allowed){onCancelClock?.(session.id);if(actual?.status==="started")finishSensors();}},[real,allowed,session.id,actual?.status]);
 const startClock=b=>{if(writable&&onClock?.(b,session.id)===false)setNotice('An existing timer is open. Finish or close it before starting another.');};
 const localBusy=React.useRef(false),[writePending,setWritePending]=useState(false);const pending=writePending||saveBusy;
 const operate=async fn=>{if(localBusy.current||saveBusy){setNotice('Previous change is still saving. Please try again.');return false;}localBusy.current=true;setWritePending(true);try{const next=fn(ledger);if(await onChange(next)===false)throw Error('Change was not saved. Please try again.');setNotice('');return true;}catch(e){setNotice(e.message);return false;}finally{localBusy.current=false;setWritePending(false);}};
 const start=async()=>{if(real&&!allowed)return;const started=Date.now(),first=!actual;let origin=null;
  if(await operate(l=>{const next=beginAdaptiveSession(l,session.date,real?{today,readiness:athleteGate.level,cleared:athleteGate.cleared,medicalHold:!athleteGate.cleared,returningAfterBreak:athleteGate.returning===true}:{today:session.date,readiness,cleared});
   if(!real||!first)return next;
   // the short session, chosen before the start: marked in the same save, so there is never a started workout without its mark
   let begun=next;if(wantShort){try{begun=markAdaptiveShort(next,session.id);}catch{begun=next;}}
   const stamped=stampAdaptiveClockStart(begun,session.id,started);origin=adaptiveClockStart(stamped.sessions[session.id]);return stamped;
  })){if(real&&first&&origin===started)markActualHRWorkoutStart(session.id,origin);setResumed(true);}
 };
 const date=actual?.date||session.date;
 const blockDone=b=>practisedIn(actual,b.id)||(b.sets?Array.from({length:b.sets},(_,i)=>actual?.sets?.[b.id+':'+i]?.completed===true).every(Boolean):actual?.blocks?.[b.id]?.completed===true);
 const allBlocks=actual?.dose.blocks||[];
 // THE SHORT SESSION: the first exercises of the day's own dose. An abandoned one shows the whole list, like any stop.
 const shortMark=actual?.short&&shortPlan(actual.dose,actual.short.minutes)?.keep===actual.short.keep?shortPlan(actual.dose,actual.short.minutes):null;
 const shortDone=shortSessionDone(actual),shortView=!!shortMark&&(!closed||shortDone);
 const currentBlocks=shortView?allBlocks.slice(0,shortMark.keep):allBlocks;
 const namesOf=ids=>ids.map(id=>exerciseTitle(allBlocks.find(b=>b.id===id)||{id})).join(', ');
 // Before the start: what the short session would hold today, from the dose the start itself would save.
 const shortOffer=React.useMemo(()=>{if(actual||!real||!allowed)return null;try{const dose=beginAdaptiveSession(ledger,session.date,{today,readiness:athleteGate.level,cleared:athleteGate.cleared,medicalHold:!athleteGate.cleared,returningAfterBreak:athleteGate.returning===true}).sessions[session.id].dose,plan=shortPlan(dose);return plan?{...plan,after:afterMinutes(dose),names:plan.kept.map(id=>exerciseTitle(dose.blocks.find(b=>b.id===id))).join(', ')}:null;}catch{return null;}},[ledger,session.id,session.date,actual,real,allowed,today,athleteGate?.level,athleteGate?.cleared,athleteGate?.returning]);
 const groups=adaptiveWorkoutGroups(currentBlocks);
 const nextAction=adaptiveWorkoutNextAction(groups,actual);
 const done=currentBlocks.filter(blockDone).length,nextBlock=nextAction?.block;
 const pairingFor=b=>groups.find(g=>g.sequence&&g.blocks.some(x=>x.id===b.id));
 const pairedRestFor=(g,b,i)=>{if(!g?.sequence)return null;const at=g.sequence.findIndex(x=>x.block.id===b.id&&x.index===i),next=g.sequence[at+1];return next?next.block.id===b.id?120:60:null;};

 // In a pair, a rest is due after a logged set while the pair's own next set is still to do, whatever else is unfinished.
 const restDueInPair=(g,b,i)=>{const at=g.sequence.findIndex(x=>x.block.id===b.id&&x.index===i),next=g.sequence[at+1];return !!next&&actual?.sets?.[next.block.id+':'+next.index]?.completed!==true;};
 const nextRefs=React.useRef({});
 const goTo=b=>{const el=nextRefs.current[b.id];el?.querySelector('h4')?.focus({preventScroll:true});el?.scrollIntoView?.({block:'start',behavior:'smooth'});};
 const openNext=()=>{if(!nextBlock||closed||!writable)return;setOpen(nextBlock.id);const b=nextBlock;setTimeout(()=>goTo(b),0);};
 // The exercise you're on opens itself when the workout starts or resumes. After that nothing opens or closes on its own.
 useEffect(()=>{if(writable&&!closed&&nextBlock)setOpen(o=>o===null?nextBlock.id:o);},[writable,closed]);
 // A pair is worked back and forth, so both halves open together.
 const isOpen=b=>open===b.id||!!pairingFor(b)?.blocks.some(x=>x.id===open);
 const total=currentBlocks.length,anyLogged=!!actual&&(Object.keys(actual.sets||{}).length>0||Object.keys(actual.blocks||{}).length>0);
 // `to`: the other half of a pair, when the rest ends with a switch to it
 const swap=(seconds,to)=>{const started=real?onRest(seconds,session.id):onRest(seconds);if(to&&started!==false)setTimeout(()=>goTo(to),0);};
 const card={border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x3,scrollMarginTop:96};
 // KIT TAKEN (adaptive-kit-swap.js). The planned exercise a card stands in for, if any; and whether a card may ask.
 const standInFor=b=>{const x=(actual?.swaps||[]).find(y=>y.to===b.id);return x?session.blocks.find(y=>y.id===x.from)||{id:x.from}:null;};
 const canSwap=(b,logged)=>kitSwapCreation.on&&real&&!closed&&!!actual&&actual.standIn===undefined&&Number.isInteger(age)&&age>=18&&actual.dose.actualDose==='normal'&&!actual.short&&!!b.sets&&logged===0&&KIT_SWAP_KINDS.includes(b.kind)&&!standInFor(b)&&(actual.swaps||[]).length<KIT_SWAPS_MOST&&!learningNow(ledger,b.id)&&!practisedIn(actual,b.id);
 const exercise=(g,b)=>{
  const on=isOpen(b),learning=!!learningNow(ledger,b.id),practised=practisedIn(actual,b.id),done=blockDone(b),clipId=exerciseClip(b),clip=clipId&&STUDIO_UNIFORM[clipId]?clipId:null,title=exerciseTitle(b),std=catalogue.get(b.id)?.cue||adaptiveCoachingCue({id:b.id,kind:b.kind},{}),steps=exerciseSteps(b),ask=exerciseAsk(b),today=dayNote(b,std),n=b.sets?Array.from({length:b.sets},(_,i)=>actual.sets?.[b.id+':'+i]?.completed===true).filter(Boolean).length:0,effort=effortShort(b);
  const pair=g.sequence,other=pair?g.blocks.find(x=>x.id!==b.id):null,shut=b.sets&&(practised||!closed&&learning);
  const setsOf=b.sets?Array.from({length:b.sets},(_,i)=>actual.sets[b.id+':'+i]):[],carryFor=i=>{const previous=setsOf.slice(0,i).reverse().find(x=>x?.completed);return Number.isFinite(previous?.weight)?previous.weight:null;};
  return <article key={b.id} data-exercise={b.id} data-done={done?'1':undefined} ref={el=>{if(el)nextRefs.current[b.id]=el;else delete nextRefs.current[b.id];}} style={card}>
   <div className="o8-adaptive-exercise-head" style={{display:'flex',alignItems:'center',gap:SP.x3,position:'relative'}}>
    {clip?(open===b.id&&!closed&&writable&&!shut&&!onHold&&!done?<div className="o8-adaptive-active-film" style={{flexShrink:0}}><StudioInline key={clip} fig={{id:clip,flip:false}} size={56} fallback={hasThumb(clip)?<Still fig={{id:clip}} size={56}/>:null}/></div>:hasThumb(clip)?<Still fig={{id:clip}} size={on?56:48}/>:null):null}
    <div style={{flex:1,minWidth:0}}><h4 tabIndex={-1} style={{outline:'none',overflowWrap:'anywhere'}}>{title}</h4><p style={{...small,marginTop:2,color:on?C.chalk:C.ash,fontSize:on?FS.body:FS.meta,fontWeight:on?700:400}}>{learning&&!done?'Practice today, not sets':doseLine(b,{rest:pair?60:null})+(standInFor(b)?' · in place of '+exerciseTitle(standInFor(b)):'')}</p></div>
    {done?<span style={{color:C.accent,display:'flex'}} role="img" aria-label="Done"><Icon n="check" size={24} w={3}/></span>:null}
    {shut?null:<button type="button" aria-expanded={on} aria-label={on?'HIDE DETAILS':onHold?'SEE DETAILS':b.sets?`LOG ${b.sets} SET${b.sets===1?'':'S'}`:b.intervals?'LOG INTERVALS':'LOG TIME'} className="o8-open-exercise" style={{...button,width:'auto',minWidth:48,padding:'0 10px',flexShrink:0,fontWeight:800,fontSize:FS.meta,display:'flex',alignItems:'center',justifyContent:'center',gap:4,border:'none',background:'transparent',color:C.accent}} onClick={()=>setOpen(on?'':b.id)}>{!on&&n&&!done?n+' of '+b.sets:null}<Icon n={on?'up':'down'} size={22} w={2.6}/></button>}
   </div>
   {!on&&!shut?null:onHold?<HeldDetails block={b} actual={actual}/>:<div style={{...stack,marginTop:SP.x3}}>
    {archivedPlan?.equipmentSchema!==2&&!exerciseAvailable(catalogue.get(b.id),archivedGear)?<p role="note">Older prescription: current equipment capability is unconfirmed. Only proceed if that exact safe setup is confirmed; otherwise stop and review the future programme. Historical records remain unchanged.</p>:null}
    {ask?<p role="note" style={{color:C.chalk,background:soft(C.warn),borderRadius:RAD.s,padding:'10px 12px'}}>{ask}</p>:null}
    {effort&&!learning?<div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:44}}><p style={{color:C.accent,fontWeight:700}}>{effort}</p><HelpLink topic={b.effort?.method==='talk'?'easy':'effort'}/></div>:null}
    {b.loadingIntent==='secondary-strength'?<p>Lighter day for this lift. Don’t match your heavy day.</p>:null}
    {clip||TEACHES[b.id]&&!learning?<div style={{display:'flex',gap:SP.x2}}>{clip?<button type="button" style={{...button,display:'flex',alignItems:'center',justifyContent:'center',gap:8,fontWeight:800}} onClick={()=>setClip(clip)}><Icon n="play" size={18}/>SHOW ME</button>:null}{TEACHES[b.id]&&!learning?<button type="button" style={{...button,fontWeight:800}} aria-expanded={teach===b.id} onClick={()=>setTeach(teach===b.id?null:b.id)}>{teach===b.id?'HIDE THE STEPS':'TEACH ME'}</button>:null}</div>:null}
    {teach===b.id&&!learning?<><TeachMe move={TEACHES[b.id]} title={title} age={18} today={null} preview onBack={()=>setTeach(null)}/>{b.sets&&!closed&&!learningState(ledger,b.id)?<button type="button" style={primary} disabled={!writable||saveBusy} onClick={async()=>{if(await operate(l=>startLearning(l,[b.id],date)))setTeach(null);}}>TEACH ME THIS INSTEAD OF THE SETS</button>:null}</>:null}
    {b.sets&&!closed&&learning||practised?<div style={stack} aria-label={'Practice in place of the sets: '+title}><p>{practised?'Today was practice, so these sets stay shut.':'You’re learning this one, so today is practice, not the planned sets. They open when you’ve passed every step.'}</p>{learning&&!closed?<TeachMe move={TEACHES[b.id]} title={title} practices={ledger.learning[b.id].days} age={18} today={date} busy={saveBusy||!writable} onBack={null} onPractice={p=>operate(l=>practiseInWorkout(l,session.id,b.id,{good:p.good,watched:p.adult,headHold}))}/>:null}{!closed&&!practised?<button type="button" style={button} disabled={!writable||saveBusy} onClick={()=>operate(l=>endLearning(l,[b.id],date))}>I KNOW THIS ONE AFTER ALL</button>:null}{!closed&&!practised?<p>If you do know it, the app starts it again from a light weight. It won’t go by what you lifted before.</p>:null}</div>:null}
    {standInFor(b)?<div role="note" data-testid="stand-in-note" style={{display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.s,padding:'10px 12px',color:C.chalk}}><p style={{margin:0}}><strong>Today only, in place of {exerciseTitle(standInFor(b))}.</strong> Your plan has not changed.</p>{!closed&&n===0?<button type="button" style={button} disabled={!writable||saveBusy} onClick={()=>operate(l=>unswapAdaptiveBlockToday(l,session.id,b.id))}>{'BACK TO '+exerciseTitle(standInFor(b)).toUpperCase()}</button>:null}</div>:null}
    {canSwap(b,n)?kit?.id===b.id?<div role="group" aria-label={'Kit taken: '+title} data-testid="kit-taken" style={{display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.s,padding:'10px 12px',color:C.chalk}}>
      {kit.to?<><p style={{margin:0}}><strong>Use {exerciseTitle(kit.to)} today instead?</strong> The same kind of work: {doseLine(kit.to)}. Start light: the app gives no weight for a stand-in. Today only. Your plan does not change, and these sets are saved under {exerciseTitle(kit.to)}.</p><button type="button" style={primary} disabled={!writable||saveBusy} onClick={async()=>{const to=kit.to;if(await operate(l=>swapAdaptiveBlockToday(l,session.id,b.id,to))){setKit(null);setOpen(to.id);}}}>{'USE '+exerciseTitle(kit.to).toUpperCase()+' TODAY'}</button></>
       :<p style={{margin:0}}><strong>The app has no safe stand-in for this one today.</strong> Do another exercise from today’s list and come back to it. If it never comes free, finish the rest, then use “Stopping early”, just below.</p>}
      <button type="button" style={button} onClick={()=>setKit(null)}>{'KEEP '+title.toUpperCase()}</button></div>
     :<button type="button" style={quiet} data-testid="kit-taken-ask" disabled={!writable||saveBusy} onClick={()=>setKit({id:b.id,to:kitSwapFor(archivedPlan,session.date,b.id,age)})}>Kit taken?</button>:null}
    {shut?null:<>
     {!clip&&!['aerobic','interval','conditioning'].includes(b.kind)?<p data-testid="adaptive-no-video" style={{...small,margin:0}}>No video for this exercise yet.{!closed&&writable&&!onHold&&!done?' Follow the coaching instructions.':''}</p>:null}
     {steps?<ul aria-label="How to do it" style={{margin:0,paddingLeft:20,display:'grid',gap:4,lineHeight:1.4,color:C.chalk}}>{steps.map(x=><li key={x}>{x}</li>)}</ul>:null}{today?<p style={{color:C.chalk}}>{today}</p>:null}
     {b.sets?<PreviousExercise key={b.id+session.date} ledger={ledger} block={b} date={session.date} readiness={actual.readiness} readOnly={closed||!writable} standIn={!!standInFor(b)} onRemember={step=>operate(l=>rememberAdaptiveLoadStep(l,b.id,step))} onClear={()=>operate(l=>clearAdaptiveLoadStep(l,b.id))}/>:null}
     {b.sets&&!n&&!closed?<RampGuide block={b}/>:null}
     {!b.sets&&onClock&&!closed?<button type="button" style={{...(done?button:primary),display:'flex',alignItems:'center',justifyContent:'center',gap:8}} disabled={!writable||saveBusy} onClick={()=>startClock(b)}><Icon n="timer" size={20}/>{b.intervals?'START INTERVAL CLOCK':'START WORK CLOCK'}</button>:null}
     {b.sets?<div style={{display:'grid',gap:SP.x2}}>{setsOf.map((x,i)=><SetEntry key={b.id+':'+i} block={b} index={i} actual={x} carry={carryFor(i)} pending={pending} onSave={entry=>operate(l=>logAdaptiveSet(l,session.id,entry))} onUndo={entry=>operate(l=>undoAdaptiveSet(l,session.id,entry))} onRest={onRest?(seconds,moving)=>swap(seconds,moving?other:null):null} restDue={x?.completed===true&&(pair?restDueInPair(g,b,i):i<b.sets-1&&!setsOf[i+1]?.completed)} paired={!!pair} partner={other?exerciseTitle(other):null} pairedRest={pairedRestFor(g,b,i)} tempoAllowed={real&&writable&&!closed&&!saveBusy&&['G','Y'].includes(actual.readiness)&&['G','Y'].includes(athleteGate.level)&&(!pair||nextAction?.block.id===b.id&&nextAction.index===i)&&!Array.from({length:i},(_,j)=>actual.sets[b.id+':'+j]?.completed===true).includes(false)} readOnly={closed||!writable}/>)}</div>
      :b.intervals?<IntervalEntry pending={pending} key={b.id} block={b} actual={actual.blocks[b.id]} onSave={entry=>operate(l=>logAdaptiveInterval(l,session.id,entry))} onSaveAll={()=>operate(l=>Array.from({length:b.intervals.count},(_,i)=>i).reduce((acc,i)=>logAdaptiveInterval(acc,session.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true}),l))} readOnly={closed||!writable}/>
      :<TimedEntry pending={pending} key={b.id} block={b} actual={actual.blocks[b.id]} onSave={entry=>operate(l=>logAdaptiveBlock(l,session.id,entry))} readOnly={closed||!writable}/>}
     {real&&!closed&&writable&&!b.sets&&(b.intervals||b.kind==='aerobic'||b.kind==='conditioning')?<WorkoutHeartRateSummary workoutId={session.id} blockId={b.id} monitored={monitoredWorkoutHR}/>:null}
     {!closed&&writable&&done&&nextBlock&&nextBlock.id!==b.id&&!g.blocks.some(x=>x.id===nextBlock.id)?<button type="button" style={primary} onClick={openNext}>NEXT EXERCISE · {exerciseTitle(nextBlock).toUpperCase()}</button>:null}
    </>}
   </div>}
  </article>;};

 return <section style={stack} aria-label={real?"Adaptive workout":"Synthetic adaptive workout"}>
  {real?null:<><h3>Workout test · {date}</h3><p>Fictional training data only. This is not a clearance or a workout for a real athlete.</p></>}
  {pending?<p role="status">Saving your workout change…</p>:null}
  {onClose?<button type="button" style={button} onClick={onClose}>BACK TO PLAN</button>:null}
  {real&&!closed&&(!actual||!writable)?<div style={stack}>{allowed?null:<p role={athleteGate.held||actual?"alert":undefined} style={{color:C.chalk}}>{resume.reason}{!actual?"":resume.unanswered?" What you’ve logged is kept.":" Stop here. What you’ve logged is kept, and you can look at it below."}</p>}{!actual&&shortOffer?<label data-testid="short-choice" style={{display:'flex',alignItems:'flex-start',gap:SP.x3,minHeight:48,padding:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.s,color:C.chalk}}><input type="checkbox" checked={wantShort} onChange={e=>setWantShort(e.target.checked)} style={{width:24,height:24,flexShrink:0,marginTop:2}}/><span><strong>Short on time? Do the short session.</strong> Your warm-up, then {shortOffer.names}. {shortTime(shortOffer.minutes,shortOffer.after)} The rest is left for another day.</span></label>:null}{onHold?null:<button type="button" style={{...primary,minHeight:60,fontSize:FS.lead}} disabled={!allowed||saveBusy} onClick={start}>{actual?"RESUME WORKOUT":wantShort&&shortOffer?"START SHORT SESSION":"START WORKOUT"}</button>}</div>:null}
  {!real&&!closed&&(!actual||!resumed)?<div style={stack}><label>Simulated readiness<select style={field} value={readiness} onChange={e=>setReadiness(e.target.value)}><option value="">Choose readiness</option>{Object.entries(readLabel).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label><label><input type="checkbox" checked={cleared} onChange={e=>setCleared(e.target.checked)}/>Simulate clearance from the app safety pathway</label><button type="button" style={primary} disabled={!readiness||!cleared||saveBusy} onClick={start}>{actual?'RESUME TEST WORKOUT':'START TEST WORKOUT'}</button>{actual&&<p>Previous dose: {actual.dose.actualDose}. A worse readiness selection cannot resume the earlier dose.</p>}</div>:null}
  {actual&&<>
   {!closed&&writable&&total>0?<aside aria-label="Workout next action" style={{display:'grid',gap:SP.x2}}><div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'baseline'}}><strong>{done} of {total} exercises logged</strong>{nextBlock?<span className={isOpen(nextBlock)?'o8-sr':undefined} style={isOpen(nextBlock)?undefined:{...small,textAlign:'right'}}>Next: <strong style={{color:C.chalk}}>{exerciseTitle(nextBlock)}{nextAction.index!==null&&pairingFor(nextBlock)?' · set '+(nextAction.index+1):''}</strong></span>:null}</div><Meter v={done/total} h={6} label="Exercises done"/>{nextBlock?!isOpen(nextBlock)?<button type="button" style={primary} onClick={openNext}>OPEN NEXT EXERCISE</button>:null:<p>That’s everything. Finish when you’re ready.</p>}</aside>:null}
   {shortView&&!closed&&!onHold?<div role="status" data-testid="short-banner" style={{display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.m,padding:SP.x3,color:C.chalk}}><p style={{margin:0}}><strong>Short session.</strong> Your warm-up, then {namesOf(shortMark.kept)}. {shortTime(shortMark.minutes,afterMinutes(actual.dose))}</p><p style={{margin:0}}>Left for another day: {namesOf(shortMark.left)}.</p>{writable?<button type="button" style={button} disabled={saveBusy} onClick={()=>operate(l=>clearAdaptiveShort(l,session.id))}>I HAVE TIME FOR ALL OF IT</button>:null}</div>:null}
   {real?<WorkoutMonitorLine active={!closed&&writable} workoutId={session.id}/>:null}
   {closed?<SessionFinish ledger={ledger} record={actual} adult={adult} done={done} total={total} shortDone={shortDone} next={real?nextAdaptiveVisit(ledger,actual.date):null} resultRef={resultRef}/>:null}
   {actual.standIn!==undefined||actual.swaps?<KeptStandIn record={actual} ledger={ledger}/>:null}
   {closed&&shortDone?<p data-testid="short-left">Left for another day: {namesOf(shortMark.left)}.</p>:null}
   {actual.dose.actualDose!=='normal'?<p role="status" style={{color:C.chalk,background:soft(C.warn),borderRadius:RAD.s,padding:'10px 12px'}}><strong>{actual.dose.actualDose==='recovery'?'Recovery session today.':'Easier session today.'}</strong> {actual.dose.note}</p>:actual.dose.note?<p>{actual.dose.note}</p>:null}
   {real&&closed?<WorkoutHeartRateSummary workoutId={session.id} startMs={closedBounds?.startMs??null} endMs={closedBounds?.endMs??null}/>:null}
   {archivedPlan?.equipmentSchema!==2&&archivedGear.includes('bench')?<p role="note">{LEGACY_BENCH_WARNING}</p>:null}
   {!closed&&!onHold?<details key={anyLogged?'later':'first'} open={!anyLogged||undefined} style={{...card,background:C.card}}><summary style={{fontWeight:800,minHeight:44,padding:'10px 0',boxSizing:'border-box',cursor:'pointer'}}>Warm-up · {actual.dose.warmUpMinutes} min</summary><WarmUpGuide session={actual.dose} steps/></details>:null}
   {groups.map(g=>g.sequence?<section key={g.blocks.map(x=>x.id).join(':')} aria-label="Alternating press and pull pair" style={{...stack,border:'1px solid '+C.ring,borderRadius:RAD.m,padding:SP.x2}}><div style={{padding:'4px 4px 0'}}><h3>{onHold?'These two are a pair':'Do these two as a pair'}</h3>{onHold?null:<p style={{marginTop:4}}>One set of the first, rest 1 minute, one set of the second, rest 1 minute. Repeat. If you stay on the same lift, rest at least 2 minutes. If your reps drop, rest longer.</p>}</div>{g.blocks.map(b=>exercise(g,b))}</section>:exercise(g,g.blocks[0]))}
   {!closed&&!onHold?<p>Then cool down for {actual.dose.coolDownMinutes} minutes.</p>:null}
   {!closed&&<>{onHold?null:<button type="button" style={{...(nextBlock?button:primary),minHeight:56,fontWeight:800}} disabled={!writable||saveBusy} onClick={async()=>{cancelActiveLiftTempo();const endMs=Date.now();if(await operate(l=>{const next=shortView?finishAdaptiveShort(l,session.id):completeAdaptiveSession(l,session.id);return real?stampAdaptiveClockEnd(next,session.id,endMs):next;})){onCancelClock?.(session.id);finishSensors(!shortView,endMs);}}}>{shortView?"FINISH SHORT SESSION":real?"FINISH WORKOUT":"FINISH TEST WORKOUT"}</button>}{notice&&<p role="alert">{notice}</p>}
   {writable&&<details data-testid="day-help"><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer'}}>Day not going to plan?</summary><div style={stack}>{dayHelp(actual.dose).map(x=><div key={x.k} style={{display:'grid',gap:SP.x1}}><strong style={{color:C.chalk}}>{x.title}</strong>{x.lines.map((t,i)=><p key={i} style={{margin:0}}>{t}</p>)}</div>)}</div></details>}
   <details key={onHold?'hold':'early'} open={onHold&&!resume.unanswered||undefined}><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer'}}>{onHold?'Close this workout and keep what you did':'Stopping early?'}</summary><div style={stack}><label>End early and keep records<select style={field} value={stop} onChange={e=>setStop(e.target.value)}><option value="">Choose reason</option>{[['fatigue','Too tired'],['pain','Pain'],['illness','Feeling ill'],['time','Out of time'],['other','Something else']].map(([x,t])=><option key={x} value={x}>{t}</option>)}</select></label>{stop==='pain'||stop==='illness'?<p role="note" style={{color:C.chalk}}>{stop==='pain'?'Don’t train through it. If it’s sharp or getting worse, or still there in two weeks, see a physio.':'Rest, fluids and food. Chest pain, fainting or severe breathlessness needs urgent medical help.'}</p>:null}<button type="button" style={button} disabled={!stop||saveBusy} onClick={async()=>{cancelActiveLiftTempo();const endMs=Date.now();if(await operate(l=>{const next=stopAdaptiveSession(l,session.id,stop);return real?stampAdaptiveClockEnd(next,session.id,endMs):next;})){onCancelClock?.(session.id);finishSensors(false,endMs);}}}>STOP AND KEEP PARTIAL RECORD</button></div></details></>}
   {real?<details><summary style={{minHeight:44,padding:'11px 0',cursor:'pointer'}}>Heart rate and bar speed</summary><NativeWorkoutSensors workoutId={session.id} workoutPhase={actual.status==="completed"?"completed":closed||!allowed?"closed":writable?"started":"unstarted"} exerciseId={nextBlock?.id} setIndex={nextAction?.index}/></details>:null}
  </>}
  {notice&&(closed||!actual)?<p role="alert">{notice}</p>:null}
  {clip&&<ShowMe fig={{id:clip}} onClose={()=>setClip(null)}/>}
 </section>;
}
