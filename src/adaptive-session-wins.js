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
import {adaptivePreviousContext,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {loadStepKey} from './adaptive-load-steps.js';
import {exerciseTitle} from './exercise-how.js';

const SAME=1e-9;
const mondayOf=t=>{const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);};
const dayOf=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const kgSay=n=>Number(Number(n).toFixed(2)).toLocaleString('en-GB');
const lifted=x=>!!x&&x.completed===true&&Number.isFinite(x.weight)&&x.weight>0&&Number.isInteger(x.reps)&&x.reps>0;
// the heaviest finished set, and among equals the one with most reps
const top=rows=>(rows||[]).filter(lifted).sort((a,b)=>b.weight-a.weight||b.reps-a.reps)[0]||null;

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

// One lift in one saved workout, read the way every progress line in the app reads it.
//  first:  nothing of this lift was logged before that day.
//  inside: a normal session finished, against a normal finished session of the same form of the lift, at or under
//          the weight (and reps) the app offered that day. Anything else is not counted as progress anywhere.
export function liftRead(ledger,record,b){
 if(!ledger||!record||!b||!b.sets)return null;
 const rows=Object.values(record.sets||{}).filter(x=>x.exerciseId===b.id&&x.completed===true);
 if(!rows.length)return null;
 const now=top(rows),none={first:false,inside:false,now,was:null,wasDate:null};
 if(!Object.values(ledger.sessions||{}).some(x=>x.date<record.date&&Object.values(x.sets||{}).some(s=>s.exerciseId===b.id&&s.completed===true)))return {...none,first:true};
 if(record.status!=='completed'||record.dose?.actualDose!=='normal'||!now)return none;
 // Kit taken: a stand-in is started light on purpose. Its sets earn no "up from last time", and they are never the
 // "last time" a later session of that exercise is said to be up from.
 const standIn=r=>Array.isArray(r?.swaps)&&r.swaps.some(x=>x.to===b.id);
 if(standIn(record))return none;
 let prev=null,advice=null;
 try{prev=adaptivePreviousContext(ledger,b.id,record.date);advice=adaptiveProgressionAdvice(ledger,b.id,record.date,b,{readiness:record.readiness,increment:ledger.loadSteps?.[loadStepKey(b.id)]??null});}catch{return none;}
 if(!prev||prev.status!=='completed'||prev.dose!=='normal'||(prev.variant??null)!==(b.variant??null))return none;
 if(Object.values(ledger.sessions||{}).some(x=>x.date===prev.date&&standIn(x)))return none;
 const offered=advice?.suggestion?.kg>0?advice.suggestion:advice?.guide?.kg>0?advice.guide:null,was=top(prev.sets);
 if(!offered||!was)return none;
 if(now.weight>offered.kg+SAME||Number.isInteger(offered.targetReps)&&now.reps>offered.targetReps)return none;
 return {first:false,inside:true,now,was,wasDate:prev.date};
}
// more on the bar, or the same weight for more reps
export const moreThan=(now,was)=>!!now&&!!was&&(now.weight>was.weight+SAME||Math.abs(now.weight-was.weight)<=SAME&&now.reps>was.reps);

export function sessionWins(ledger,record,{adult=false}={}){
 if(!ledger||!record||!['completed','stopped'].includes(record.status))return null;
 if(['pain','illness'].includes(record.stopReason)||!trainedIn(record))return null;
 const all=Object.values(record.sets||{}).filter(x=>x.completed===true),sets=all.length;
 const totalKg=adult?Math.round(all.filter(lifted).reduce((n,x)=>n+x.weight*x.reps,0)):0;
 const first=[],up=[];
 for(const b of record.dose?.blocks||[]){
  const r=liftRead(ledger,record,b);if(!r)continue;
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
  const {done,planned}=w.week,finished=w.status==='completed';
  out.push({k:'week',text:finished&&planned===1?'This week’s gym day is done.':finished&&done>=planned?`That is all ${planned} gym days done this week.`:`Gym day ${done} of ${planned} this week.`});
 }
 if(w.sets)out.push({k:'sets',text:`${w.sets} ${w.sets===1?'set':'sets'} logged.`+(w.totalKg>0?` Total lifted: ${kgSay(w.totalKg)} kg.`:'')});
 if(w.first.length)out.push({k:'first',text:(w.first.length===1?`First time logged: ${w.first[0]}.`:`First time logged: ${w.first.length} exercises.`)+' The app now has your own numbers to work from.'});
 for(const x of w.up.slice(0,3))out.push({k:'up:'+x.id,text:`Up from last time: ${x.name}, ${kgSay(x.kg)} kg × ${x.reps} (was ${kgSay(x.wasKg)} kg × ${x.wasReps} on ${dayOf(x.wasDate)}).`});
 if(w.up.length>3){const n=w.up.length-3;out.push({k:'more',text:`And ${n} more ${n===1?'lift':'lifts'} up from last time.`});}
 return out;
}

// The two lines at the top of "Your workouts". A week with nothing done yet says what is planned, not what is missing.
export function progressLines(ledger,today){
 const out=[],w=gymWeek(ledger,today),n=gymDaysTrained(ledger,today);
 if(w)out.push({k:'week',text:w.done?`This week: ${w.done} of ${w.planned} gym ${w.planned===1?'day':'days'} done.`:`This week: ${w.planned} gym ${w.planned===1?'day':'days'} planned.`});
 if(n)out.push({k:'all',text:`Gym days trained so far: ${n}.`});
 return out;
}
