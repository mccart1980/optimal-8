// YOUR FOCUS and YOUR WEEK, in plain words (market-research priorities 2 and 4). Flexible programme.
// What went well, what held you back and what comes next, read from the athlete's own record and from what the
// app has already decided. Sources and limits: docs/evidence/market-research-your-week.md.
//
// Boundaries, each held by a test:
//  - it reads records and the plan only. It changes no weight, plan, readiness answer or record;
//  - "what comes next" is the app's own answer for the next gym day, asked the same way the workout card asks it.
//    Nothing here works out a weight of its own, and nothing forecasts a date for a lift;
//  - a lift counts as progress only inside the weight the app offered that day (liftRead);
//  - weights are shown to adults only;
//  - no made-up praise, no verdict on the athlete, no streaks. What held you back is stated once, as a fact.
import {adaptiveCalendarDay,adaptiveCalendarWeek} from './adaptive-calendar.js';
import {adaptiveDay,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {loadStepKey} from './adaptive-load-steps.js';
import {exerciseTitle} from './exercise-how.js';
import {trainedIn,liftRead,moreThan} from './adaptive-session-wins.js';
import {shortSessionDone} from './adaptive-short-session.js';

const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const mondayOf=t=>plus(t,-((new Date(t+'T12:00:00Z').getUTCDay()+6)%7));
const dayLong=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const kgSay=n=>Number(Number(n).toFixed(2)).toLocaleString('en-GB');
const count=(n,one,many)=>n+' '+(n===1?one:many);
const listed=names=>names.length<2?names.join(''):names.slice(0,-1).join(', ')+' and '+names[names.length-1];
const closed=r=>!!r&&['completed','stopped'].includes(r.status);
const planOf=(ledger,date)=>{const ref=adaptiveDay(ledger,date).plan;return ref?ledger.plans.find(p=>p.id===ref.id&&p.version===ref.version)||null:null;};
const weekIndex=(plan,date)=>{const m=mondayOf(date);return (plan?.weeks||[]).findIndex(w=>w.sessions?.[0]&&mondayOf(w.sessions[0].date)===m);};

export const FOCUS_NAME={balanced:'Balanced performance',strength:'Strength',power:'Explosive power',engine:'Engine and conditioning',physique:'Physique'};
const PHASE_NAME={foundation:'foundation','strength-build':'strength build',consolidate:'consolidation',recovery:'lighter week'};
const phaseSay=p=>PHASE_NAME[p]||String(p||'').replace(/-/g,' ');

// The next gym day that is not already closed, today included, looking three weeks ahead.
export function nextGymDay(ledger,today){
 for(let i=0;i<=21;i++){
  let day;try{day=adaptiveCalendarDay(ledger,plus(today,i));}catch{return null;}
  if(day.session&&!closed(day.record))return day;
 }
 return null;
}

// What the app will offer on the next gym day, asked exactly as the workout card asks it, for a day the athlete is
// ready to train. Only the two clear cases are named: a weight going up, and a lift waiting for a weight step.
export function nextOffers(ledger,day){
 const up=[],waiting=[];
 if(!day?.session||day.record)return {up,waiting};
 for(const b of day.session.blocks||[]){
  if(!b.sets||b.unloaded)continue;
  let a;try{a=adaptiveProgressionAdvice(ledger,b.id,day.date,b,{readiness:'G',increment:ledger.loadSteps?.[loadStepKey(b.id)]??null});}catch{continue;}
  const s=a?.suggestion;if(!s)continue;
  if(['increase','trial-increase'].includes(s.kind)&&s.kg>0)up.push({id:b.id,name:exerciseTitle(b),kg:s.kg});
  else if(s.kind==='confirm-step')waiting.push({id:b.id,name:exerciseTitle(b)});
 }
 return {up,waiting};
}

const STOP_SAY={time:['workout cut short for time','workouts cut short for time'],fatigue:['workout stopped because you were too tired','workouts stopped because you were too tired'],pain:['workout stopped for pain','workouts stopped for pain'],illness:['workout stopped because you felt ill','workouts stopped because you felt ill']};

// This week so far once something is done in it; otherwise last week, if something was done in that. Otherwise nothing.
export function weekReview(ledger,today,{adult=false}={}){
 try{
  let span='this',week=adaptiveCalendarWeek(ledger,mondayOf(today));
  if(!week.some(d=>d.session&&trainedIn(d.record))){
   span='last';week=adaptiveCalendarWeek(ledger,plus(mondayOf(today),-7));
   if(!week.some(d=>d.session&&trainedIn(d.record)))return null;
  }
  const gym=week.filter(d=>d.session),done=gym.filter(d=>trainedIn(d.record)),planned=gym.length,n=done.length,well=[],held=[];
  well.push({k:'days',text:span==='this'?(n>=planned?(planned===1?'This week’s gym day is done.':`All ${planned} gym days done this week.`):`${n} of ${planned} gym days done so far this week.`):(n>=planned?(planned===1?'You trained on your planned gym day.':`You trained on all ${planned} planned gym days.`):`You trained on ${n} of ${planned} planned gym days.`)});
  if(n>=2&&done.every(d=>d.record.status==='completed'))well.push({k:'finished',text:'Every workout was finished.'});
  const ups=[];let firsts=0;
  for(const d of done)for(const b of d.record.dose?.blocks||[]){
   const r=liftRead(ledger,d.record,b);if(!r)continue;
   if(r.first)firsts++;else if(adult&&r.inside&&moreThan(r.now,r.was)&&!ups.includes(exerciseTitle(b)))ups.push(exerciseTitle(b));
  }
  if(ups.length)well.push({k:'up',text:`Up from last time: ${listed(ups.slice(0,4))}${ups.length>4?' and '+count(ups.length-4,'more lift','more lifts'):''}.`});
  if(firsts)well.push({k:'first',text:`First time logged: ${count(firsts,'exercise','exercises')}.`});
  // a short session that was finished is something done, not something that held the athlete back
  const shorts=gym.filter(d=>shortSessionDone(d.record)).length;
  if(shorts)well.push({k:'short',text:`${count(shorts,'short session','short sessions')} finished.`});
  const eased=done.filter(d=>d.record.readiness==='Y').length,recovery=done.filter(d=>d.record.readiness==='R').length;
  if(eased)held.push({k:'eased',text:`${count(eased,'easier day','easier days')} after your readiness check.`});
  if(recovery)held.push({k:'recovery',text:`${count(recovery,'recovery-only day','recovery-only days')} after your readiness check.`});
  const stops=gym.filter(d=>d.record?.status==='stopped'&&!shortSessionDone(d.record));
  for(const why of ['time','fatigue','pain','illness']){const k=stops.filter(d=>d.record.stopReason===why).length;if(k)held.push({k:'stop:'+why,text:count(k,...STOP_SAY[why])+'.'});}
  const other=stops.filter(d=>!STOP_SAY[d.record.stopReason]).length;
  if(other)held.push({k:'stop:other',text:`${count(other,'workout','workouts')} ended early.`});
  const blank=gym.filter(d=>(span==='last'||d.date<today)&&!trainedIn(d.record)&&d.record?.status!=='stopped').length;   // a stopped day is said above, or was a short session
  if(blank)held.push({k:'blank',text:`${count(blank,'planned gym day','planned gym days')} had nothing logged.`});
  if(!held.length)held.push({k:'none',text:'Nothing in your record held you back.'});
  const next=[],day=nextGymDay(ledger,today);
  if(day){
   next.push({k:'day',text:day.date===today?(day.record?'Today’s workout is open.':'Next gym day: today.'):`Next gym day: ${dayLong(day.date)}.`});
   if(adult){
    const {up,waiting}=nextOffers(ledger,day);
    if(up.length)next.push({k:'up',text:`Going up if you are ready on the day: ${listed(up.slice(0,4).map(x=>x.name+' '+kgSay(x.kg)+' kg'))}.`});
    if(waiting.length)next.push({k:'waiting',text:`Ready to go up once you confirm your weight step on the day: ${listed(waiting.slice(0,4).map(x=>x.name))}.`});
   }
  }
  const plan=planOf(ledger,today),i=weekIndex(plan,today),now=plan?.weeks?.[i]?.phase,after=i>=0?plan.weeks[i+1]?.phase:null;
  if(now&&after){
   if(after==='recovery'&&now!=='recovery')next.push({k:'phase',text:'Next week is a planned lighter week.'});
   else if(now==='recovery'&&after!=='recovery')next.push({k:'phase',text:'Next week the normal weeks start again.'});
  }
  return {span,title:span==='this'?'This week so far':'Last week',well,held,next};
 }catch{return null;}
}

// The focus chosen at set-up, where the athlete is in the programme, what the record shows since the start, and the
// next point in the plan. No verdict beyond a plain count, and no forecast.
export function focusBlock(ledger,today,{adult=false}={}){
 try{
  const plan=planOf(ledger,today);if(!plan?.weeks?.length)return null;
  const lines=[],i=weekIndex(plan,today),sessions=plan.weeks.flatMap(w=>w.sessions||[]);
  if(i>=0)lines.push({k:'week',text:`Week ${i+1} of ${plan.weeks.length}.`});
  const rec=s=>{const r=ledger.sessions?.[s.id];return r&&r.date===s.date?r:null;};
  const due=sessions.filter(s=>s.date<today||s.date===today&&trainedIn(rec(s))),done=due.filter(s=>trainedIn(rec(s))).length;
  if(!due.length){const first=sessions.find(s=>s.date>=today);if(first)lines.push({k:'plan',text:first.date===today?'Your first gym day is today.':`Your first gym day is ${dayLong(first.date)}.`});}
  else lines.push({k:'plan',text:done>=due.length?(due.length===1?'On plan: your first planned gym day is done.':`On plan: all ${due.length} planned gym days done so far.`):`${done} of ${due.length} planned gym days done so far.`});
  if(adult){
   // each lift's first and latest sets that count (liftRead), looked for from the two ends so the app's own
   // advice is asked only a few times per lift
   const uses=new Map();
   for(const r of Object.values(ledger.sessions||{}).filter(r=>r.date<=today&&r.status==='completed'&&r.dose?.actualDose==='normal').sort((x,y)=>x.date.localeCompare(y.date)))for(const blk of r.dose.blocks||[]){
    if(!blk.sets||blk.unloaded)continue;
    if(!uses.has(blk.id))uses.set(blk.id,[]);
    uses.get(blk.id).push([r,blk]);
   }
   const counts=u=>{const v=liftRead(ledger,u[0],u[1]);return v&&v.now&&(v.first||v.inside)?v.now:null;};
   const moved=[];
   for(const list of uses.values()){
    if(list.length<2)continue;
    let a=0,from=null;for(;a<list.length&&!(from=counts(list[a]));a++);
    if(!from)continue;
    let to=null;for(let z=list.length-1;z>a&&!(to=counts(list[z]));z--);
    if(to&&moreThan(to,from))moved.push({name:exerciseTitle(list[0][1]),main:list[0][1].loadingIntent==='primary-strength',from,to});
   }
   for(const x of moved.sort((p,q)=>Number(q.main)-Number(p.main)).slice(0,4))lines.push({k:'lift:'+x.name,text:`${x.name}: from ${kgSay(x.from.weight)} kg × ${x.from.reps} to ${kgSay(x.to.weight)} kg × ${x.to.reps}.`});
  }
  if(i>=0){
   const now=plan.weeks[i].phase,j=plan.weeks.findIndex((w,k)=>k>i&&w.phase!==now),last=plan.weeks.length-1;
   const starts=k=>plan.weeks[k].sessions?.[0]?dayLong(mondayOf(plan.weeks[k].sessions[0].date)):null;
   if(i===last)lines.push({k:'mile',text:'This is the last week of the programme.'});
   else if(j>=0&&starts(j))lines.push({k:'mile',text:plan.weeks[j].phase==='recovery'?`Next in the plan: your planned lighter week, from ${starts(j)}.`:`Next in the plan: the ${phaseSay(plan.weeks[j].phase)} block, from ${starts(j)}.`});
   else if(starts(last))lines.push({k:'mile',text:`Next in the plan: the last week, from ${starts(last)}.`});
  }
  return {title:'Your focus: '+(FOCUS_NAME[plan.profile?.priority]||'your plan'),lines};
 }catch{return null;}
}
