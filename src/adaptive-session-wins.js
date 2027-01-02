// AFTER A WORKOUT: what the athlete's own saved record can truthfully say back (market-research priority 1).
// Why: people drop a training app in the first weeks, and being shown what you did is the best-supported way an app
// helps (feedback ranks first among app techniques; days trained in the first 28 days is the strongest early sign of
// who is still training a year on). Sources are listed in docs/evidence/market-research-first-week-wins.md.
//
// Every line is read from the record. Nothing here changes a weight, a plan or a readiness answer.
// Boundaries, each held by a test:
//  - a lift is only said to be "up from last time" when the app offered a weight for it that day and the athlete
//    stayed at or under that weight and its reps, in a normal session finished, against a normal finished session
//    of the same form of the lift. Going over the app's number is never called progress;
//  - weights and totals are shown to adults only. Under 18 the lines are about turning up and finishing;
//  - a session stopped for pain or illness gets no lines at all;
//  - no streaks, no "you missed", no count of days not done.
import {adaptiveCalendarWeek} from './adaptive-calendar.js';
import {adaptivePreviousContext,adaptiveProgressionAdvice,sessionMetInFull,savedDoseIsThePrescribedOne} from './adaptive-ledger.js';
import {loadStepKey} from './adaptive-load-steps.js';
import {exerciseTitle} from './exercise-how.js';

const SAME=1e-9;
const mondayOf=t=>{const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);};
const dayOf=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const kgSay=n=>Number(Number(n).toFixed(2)).toLocaleString('en-GB');
const lifted=x=>!!x&&x.completed===true&&Number.isFinite(x.weight)&&x.weight>0&&Number.isInteger(x.reps)&&x.reps>0;
// the heaviest finished set, and among equals the one with most reps
const top=rows=>(rows||[]).filter(lifted).sort((a,b)=>b.weight-a.weight||b.reps-a.reps)[0]||null;
// Only explicit normal progression is eligible for an "Up" message. A safety
// ceiling, return, repeat, trial or hold is not progress, even if a top set rose.
const positive=new Set(['increase','reps']);
const ordinary=(ledger,r)=>r?.readiness==='G'&&r.dose?.actualDose==='normal'&&r.dose.phase!=='recovery'&&!r.dose.returningAfterBreak&&sessionMetInFull(r)&&savedDoseIsThePrescribedOne(ledger,r);
const inside=(b,rows,maxKg=Infinity,maxReps=b?.reps?.[1])=>!!b&&!b.unloaded&&Number.isInteger(b.sets)&&b.sets>0&&Array.isArray(b.reps)&&b.effort?.method==='rir'&&Number.isFinite(b.effort.min)&&Number.isFinite(maxReps)&&rows.length===b.sets&&rows.every((x,i)=>x.exerciseId===b.id&&x.index===i&&lifted(x)&&x.weight<=maxKg+SAME&&x.reps>=b.reps[0]&&x.reps<=maxReps&&Number.isFinite(x.rir)&&x.rir>=b.effort.min);

// Anything finished in the record: a set, a timed block or one interval. A day with this counts as a day trained.
export const trainedIn=r=>!!r&&(Object.values(r.sets||{}).some(x=>x.completed===true)||Object.values(r.blocks||{}).some(x=>x.completed===true||Object.values(x.intervals||{}).some(i=>i.completed===true)));

// Gym days in the Monday-to-Sunday week that holds `date`: how many the plan has, and on how many something was done.
export function gymWeek(ledger,date){
 try{
  const days=adaptiveCalendarWeek(ledger,mondayOf(date)),planned=days.filter(d=>d.session).length;
  return planned?{planned,done:days.filter(d=>d.session&&trainedIn(d.record)).length}:null;
 }catch{return null;}
}
// Different dates, up to and including `today`, on which something was done.
export const gymDaysTrained=(ledger,today)=>new Set(Object.values(ledger?.sessions||{}).filter(r=>r.date<=today&&trainedIn(r)).map(r=>r.date)).size;

export function liftRead(ledger,record,b,{compare=true}={}){
 if(!ledger||!record||!b?.sets||['pain','illness'].includes(record.stopReason))return null;
 const rows=Object.values(record.sets||{}).filter(x=>x.exerciseId===b.id&&x.completed===true);
 if(!rows.length)return null;
 const none={first:false,inside:false,now:top(rows),was:null,wasDate:null};
 const earlier=Object.values(ledger.sessions||{}).filter(x=>x.date<record.date);
 if(!earlier.some(x=>Object.values(x.sets||{}).some(s=>s.exerciseId===b.id&&s.completed===true)))return {...none,first:true};
 // Kit taken: a stand-in is started light on purpose. Its sets earn no "up from last time", and they are never the
 // "last time" a later session of that exercise is said to be up from (the previous record is checked below).
 const standIn=r=>Array.isArray(r?.swaps)&&r.swaps.some(x=>x.to===b.id);
 if(standIn(record))return none;
 if(!compare||!ordinary(ledger,record))return none;
  let prev=null,advice=null;
  try{prev=adaptivePreviousContext(ledger,b.id,record.date);advice=adaptiveProgressionAdvice(ledger,b.id,record.date,b,{readiness:record.readiness,increment:ledger.loadSteps?.[loadStepKey(b.id)]??null});}catch{return none;}
  if(!prev||prev.status!=='completed'||prev.dose!=='normal'||(prev.variant??null)!==(b.variant??null)||advice?.benchmarkDate!==prev.date)return none;
  const offered=advice?.suggestion;
  if(!offered||!positive.has(offered.kind)||!Number.isFinite(offered.kg)||offered.kg<=0)return none;
  const previous=earlier.find(x=>x.date===prev.date&&x.dose?.blocks?.some(q=>q.id===b.id));
  const beforeBlock=previous?.dose?.blocks?.find(q=>q.id===b.id);
  if(!ordinary(ledger,previous)||standIn(previous)||(beforeBlock?.variant??null)!==(b.variant??null)||beforeBlock?.sets!==b.sets)return none;
  const currentRows=Object.values(record.sets||{}).filter(x=>x.exerciseId===b.id).sort((a,b)=>a.index-b.index);
  const priorRows=Object.values(previous.sets||{}).filter(x=>x.exerciseId===b.id).sort((a,b)=>a.index-b.index);
  // Check every prescribed set, not just the heaviest one. The prescription's
  // upper rep bound still applies when an increase has no separate rep target.
  const maxReps=Math.min(b.reps?.[1]??NaN,Number.isInteger(offered.targetReps)?offered.targetReps:Infinity);
  if(!inside(b,currentRows,offered.kg,maxReps)||!inside(beforeBlock,priorRows))return none;
  if(currentRows.some((x,i)=>x.weight<priorRows[i].weight-SAME||Math.abs(x.weight-priorRows[i].weight)<=SAME&&x.reps<priorRows[i].reps))return none;
  const now=top(currentRows),was=top(priorRows);
  if(!now||!was)return none;
 return {first:false,inside:true,now,was,wasDate:prev.date};
}
export const moreThan=(now,was)=>!!now&&!!was&&(now.weight>was.weight+SAME||Math.abs(now.weight-was.weight)<=SAME&&now.reps>was.reps);

export function sessionWins(ledger,record,{adult=false}={}){
 if(!ledger||!record||!['completed','stopped'].includes(record.status))return null;
 if(['pain','illness'].includes(record.stopReason)||!trainedIn(record))return null;
 const all=Object.values(record.sets||{}).filter(x=>x.completed===true),sets=all.length;
 const totalKg=adult?Math.round(all.filter(lifted).reduce((n,x)=>n+x.weight*x.reps,0)):0;
 const first=[],up=[];
 for(const b of record.dose?.blocks||[]){
  const r=liftRead(ledger,record,b,{compare:adult});if(!r)continue;
  if(r.first){first.push(exerciseTitle(b));continue;}
  if(adult&&r.inside&&moreThan(r.now,r.was))up.push({id:b.id,name:exerciseTitle(b),kg:r.now.weight,reps:r.now.reps,wasKg:r.was.weight,wasReps:r.was.reps,wasDate:r.wasDate});
 }
 return {status:record.status,week:gymWeek(ledger,record.date),sets,totalKg,first,up};
}

// The words. One plain sentence a line; the screen adds nothing to them.
export function winsLines(w){
 if(!w)return [];
 const out=[];
 if(w.week&&w.week.done>=1){
  const {done,planned}=w.week;
  out.push({k:'week',text:`Trained on ${done} of ${planned} planned gym ${planned===1?'day':'days'} this week.`});
 }
 if(w.sets)out.push({k:'sets',text:`${w.sets} ${w.sets===1?'set':'sets'} logged.`+(w.totalKg>0?` Total lifted: ${kgSay(w.totalKg)} kg.`:'')});
 if(w.first.length)out.push({k:'first',text:(w.first.length===1?`First time logged: ${w.first[0]}.`:`First time logged: ${w.first.length} exercises.`)+''});
 for(const x of w.up.slice(0,3))out.push({k:'up:'+x.id,text:`Up from last time: ${x.name}, ${kgSay(x.kg)} kg × ${x.reps} (was ${kgSay(x.wasKg)} kg × ${x.wasReps} on ${dayOf(x.wasDate)}).`});
 if(w.up.length>3){const n=w.up.length-3;out.push({k:'more',text:`And ${n} more ${n===1?'lift':'lifts'} up from last time.`});}
 return out;
}

// THE ONE LINE THAT COMES FIRST on the finish card (agreed with the integrator, 2 January 2027). The first thing on this
// list that is true of the saved record, and nothing else. The rule for "up" is liftRead's own and is not loosened here.
//   nothing at all after pain or illness, or where nothing was logged;
//   ended early: a lift that is up, or the plain count. Never "done".
// Returns null, or {kind, text, more}. `more` is a second short sentence, or null. Under 18 never sees a weight.
export function finishWin(ledger,record,{adult=false}={}){
 let w=null;try{w=sessionWins(ledger,record,{adult});}catch{return null;}
 if(!w)return null;
 const whole=record.status==='completed',win=(kind,text,more=null)=>({kind,text,more}),days=n=>`gym ${n===1?'day':'days'}`;
 const earlier=Object.values(ledger.sessions||{}).some(r=>r.date<record.date&&trainedIn(r));
 if(whole&&!earlier)return win('first-workout','First workout done.',!w.first.length?null:`You now have a starting point for ${w.first.length===1?w.first[0]:w.first.length+' exercises'}.`);
 if(adult&&w.up.length){const x=w.up[0],n=w.up.length-1;return win('up',`${x.name}: ${kgSay(x.kg)} kg × ${x.reps}, up from ${kgSay(x.wasKg)} kg × ${x.wasReps}.`,n?`And ${n} more ${n===1?'lift':'lifts'} up from last time.`:null);}
 if(whole&&w.week&&w.week.done>=w.week.planned)return win('week',w.week.planned===1?'This week’s gym day is done.':`All ${w.week.planned} ${days(w.week.planned)} done this week.`);
 if(whole&&record.dose?.phase==='recovery')return win('lighter','Lighter workout, done as planned.');
 if(whole&&w.first.length)return win('first-exercise',w.first.length===1?`First time logged: ${w.first[0]}.`:`First time logged: ${w.first.length} exercises.`);
 return w.week&&w.week.done>=1?win('count',`Gym day ${Math.min(w.week.done,w.week.planned)} of ${w.week.planned} this week.`):null;
}

// The two lines at the top of "Your workouts". A week with nothing done yet says what is planned, not what is missing.
export function progressLines(ledger,today){
 const out=[],w=gymWeek(ledger,today),n=gymDaysTrained(ledger,today);
 if(w)out.push({k:'week',text:w.done?`This week: trained on ${w.done} of ${w.planned} planned gym ${w.planned===1?'day':'days'}.`:`This week: ${w.planned} gym ${w.planned===1?'day':'days'} planned.`});
 if(n)out.push({k:'all',text:`Gym days trained so far: ${n}.`});
 return out;
}
