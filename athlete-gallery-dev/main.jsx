// Synthetic-only actual athlete components, no network or real records.
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {FONTS,applyTheme,bdy,C,Lab,Note} from '../src/ui.jsx';
import {AdaptiveAthleteSetup} from '../src/adaptive-athlete-ui.jsx';
import {AdaptiveWorkoutPanel} from '../src/adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession} from '../src/adaptive-ledger.js';
const date='2026-12-28';
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','outdoor-route','medball','wall','space','legcurl','pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready'];
const base={id:'gallery-fixture',version:1,start:date,age:30,experience:'new',days:['mon','wed','fri'],minutes:30,priority:'balanced',equipment:['dumbbells','space'],combat:{},combatMinutes:{}};
const j2={...base,experience:'experienced',priority:'strength',days:['mon','tue','thu','sat'],minutes:{mon:60,tue:90,thu:60,sat:90},equipment:full};
const j3={...base,experience:'some',priority:'power',days:['mon','wed','fri'],minutes:60,equipment:full,combat:{thu:'hard',tue:'moderate',sat:'light'},combatMinutes:{thu:60,tue:30,sat:30}};
const j4={...base,experience:'experienced',priority:'power',days:['mon','wed','sat'],minutes:{mon:45,wed:60,sat:60},equipment:full,combat:{tue:'hard',thu:'hard',mon:'moderate',fri:'light',sun:'moderate'},combatMinutes:{tue:60,thu:60,mon:30,fri:30,sun:30}};
const j5={...base,experience:'some',priority:'power',days:['mon','thu','sat'],minutes:45,equipment:['dumbbells','bench-adjustable','space','landing-ready','fast-stand-ready'],combat:{tue:'hard',fri:'hard'},combatMinutes:{tue:60,fri:60}};
const j6={...base,experience:'some',priority:'balanced',days:['mon','wed','sat'],minutes:90,equipment:full,combat:{tue:'hard',thu:'hard',sat:'moderate'},combatMinutes:{tue:90,thu:90,sat:60}};
// Cycle 8 (Claude): hard on Tuesday, Thursday and Saturday, gym on Wednesday, Friday and Sunday. Friday sits between two hard days.
const j7={...base,experience:'some',priority:'balanced',days:['wed','fri','sun'],minutes:60,equipment:full,combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90}};
// Cycle 9 (Claude): two short gym visits, one of them on a hard sparring day, dumbbells only.
const j8={...base,experience:'some',priority:'strength',days:['mon','thu'],minutes:45,equipment:['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'],combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const make=raw=>appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:date,confirmed:true});
function Setup({raw}){const [l,setL]=useState(()=>make(raw));return <AdaptiveAthleteSetup ledger={l} athlete={{age:raw.age,experience:raw.experience}} today={date} blocked={false} guided onCommit={setL}/>;}
function Workout(){const [l,setL]=useState(()=>make(base));const session=l.plans[0].weeks[0].sessions[0];return <AdaptiveWorkoutPanel ledger={l} session={session} onChange={setL} onRest={()=>{}} onClose={()=>{}} athleteGate={{cleared:true,level:'G',reason:'Ready for the planned session'}} today={date}/>;}
function PairedWorkout(){
 const [fixture]=useState(()=>{for(const equipment of [j8.equipment,full])for(const days of [['mon','sat'],['mon','wed'],['wed','sat'],['fri','sun']])for(const minutes of [30,45,60]){
  const l=make({...j8,id:'gallery-pair',days,minutes,equipment});const session=l.plans[0].weeks.flatMap(w=>w.sessions).find(s=>s.blocks.some(x=>x.alternateWith));if(session)return {l,session};
 }throw Error('Expected a real alternated upper-body prescription');});
 const [l,setL]=useState(fixture.l),session=fixture.session;
 return <AdaptiveWorkoutPanel ledger={l} session={session} onChange={setL} onRest={()=>{}} onClose={()=>{}} athleteGate={{cleared:true,level:'G',reason:'Ready for the planned session'}} today={session.date}/>;
}
function ProgressionWorkout({afterRecovery=false}){
 const raw={...base,id:'gallery-progression',experience:'some',priority:'strength',days:['mon'],minutes:60,equipment:['dumbbells','bench-adjustable','space']};
 const today=afterRecovery?'2027-01-25':'2027-01-11';
 const [l,setL]=useState(()=>{let ledger=make(raw);for(const earlier of (afterRecovery?['2026-12-28','2027-01-04','2027-01-11','2027-01-18']:['2026-12-28','2027-01-04'])){
  ledger=beginAdaptiveSession(ledger,earlier,{today:earlier,readiness:'G',cleared:true});const session=adaptiveDay(ledger,earlier).session;
  for(const b of session.blocks)if(b.sets){for(let i=0;i<b.sets;i++)ledger=logAdaptiveSet(ledger,session.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:20,reps:b.reps?.[1]??null,rir:5,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else ledger=logAdaptiveBlock(ledger,session.id,{exerciseId:b.id,seconds:60,completed:true});
  ledger=completeAdaptiveSession(ledger,session.id);
 }return ledger;});
 const session=adaptiveDay(l,today).session;
 return <AdaptiveWorkoutPanel ledger={l} session={session} onChange={setL} onRest={()=>{}} onClose={()=>{}} athleteGate={{cleared:true,level:'G',reason:'Ready for planned session'}} today={today}/>;
}
const preview=[['click','CONTINUE'],['click','CONTINUE'],['click','PREVIEW MY PLAN']];
const SCENES={
 'J1-home':['Home athlete: actual 30-minute plan preview',<Setup raw={base}/>,preview],
 'J2-trained':['Trained athlete: actual long-session plan preview',<Setup raw={j2}/>,preview],
 'J3-fighter':['Amateur fighter: known combat workload',<Setup raw={j3}/>,preview],
 'J4-fighter':['Competitive fighter: two hard sparring days',<Setup raw={j4}/>,preview],
 'J5-limited':['Restricted fighter: disclosed unavailable power',<Setup raw={j5}/>,preview],
 'J5-option':['Restricted fighter: optional alternate date preview',<Setup raw={j5}/>,[...preview,['click','PREVIEW ALTERNATIVE GYM DAY']]],
 'J6-fighter-compare':['Congested fighter: compare a better optional gym day',<Setup raw={j6}/>,[...preview,['click','CHECK AN ALTERNATIVE GYM DAY']]],
 'J6-fighter-preview':['Congested fighter: explicit alternative preview, no save',<Setup raw={j6}/>,[...preview,['click','CHECK AN ALTERNATIVE GYM DAY'],['click','I CAN TRAIN THAT DAY — PREVIEW']]],
 'J7-three-hard-offer':['Three hard sparring days: the offer to move lifting to a more suitable day',<Setup raw={j7}/>,preview],
 'J7-three-hard-preview':['Three hard sparring days: lifting moved in the preview, no save',<Setup raw={j7}/>,[...preview,['click','I CAN LIFT ON SUNDAY — PREVIEW']]],
 'J8-sparring-day-offer':['Gym visit on a sparring day: the offer of another day, with what it gives up',<Setup raw={j8}/>,[...preview,['click','CHECK AN ALTERNATIVE GYM DAY']]],
 'J8-sparring-day-preview':['Gym visit on a sparring day: the other day in the preview, no save',<Setup raw={j8}/>,[...preview,['click','CHECK AN ALTERNATIVE GYM DAY'],['click','I CAN TRAIN THAT DAY — PREVIEW']]],
 'workout-next':['Workout: next incomplete exercise and progress',<Workout/>,[['click','START WORKOUT'],['wait','OPEN NEXT EXERCISE']]],
 'workout-log':['Workout: opening the next exercise and logging',<Workout/>,[['click','START WORKOUT'],['click','OPEN NEXT EXERCISE']]],
 'workout-pair':['Workout: alternated press and pull, separate set logs and actual rest options',<PairedWorkout/>,[['click','START WORKOUT'],['waitText','ALTERNATING PAIR']]],
 'progression-fixed':['Fixed-weight athlete: same-load progression, no invented increment',<ProgressionWorkout/>,[['click','START WORKOUT'],['waitText','Only this weight is available today'],['check','GOBLET SQUAT: only this weight is available today']]],
 'progression-return':['Recovery transition: previous record but no automatic increase',<ProgressionWorkout afterRecovery/>,[['click','START WORKOUT'],['waitText','A planned recovery period separates these workouts.'],['waitText','Repeat 20 kg for 10 controlled reps per set']]]
};
const q=new URLSearchParams(location.search),name=q.get('scene'),theme=q.get('theme')==='light'?'light':'dark',zoom=q.get('zoom')==='1.32'?1.32:1;
applyTheme(theme,'fighter');window.__SCENES__=Object.fromEntries(Object.entries(SCENES).map(([k,[title,,steps]])=>[k,{title,steps}]));
function Page(){const scene=SCENES[name];return <div className="o8-root" style={{...bdy,background:C.ink,minHeight:'100vh',color:C.chalk,'--o8-zoom':zoom}}><style>{FONTS}</style><div data-gallery-scene={name||'index'} style={{maxWidth:640,margin:'0 auto',padding:'10px 20px 12px'}}>{scene?scene[1]:<><Lab>Athlete screen gallery</Lab><Note>Development only. Invented data.</Note></>}</div></div>;}
createRoot(document.getElementById('root')).render(<Page/>);
