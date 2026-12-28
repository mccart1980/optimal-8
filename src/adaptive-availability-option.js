import {WEEKDAYS,denseSportWeek,unknownSportMinutes,heavySportWindow} from './adaptive-schedule.js';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {focusGoalUnavailable} from './adaptive-focus-delivery.js';
// Only a preview of one available-day change. No invented availability,
// no change to sport, total time, health gates, or automatic acceptance.
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const actual=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='power'&&!b.techniqueOnly).reduce((n,b)=>n+b.sets*b.reps[1]*(b.unilateral?2:1),0);
const loaded=(w,patterns)=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength'&&!b.unloaded&&!['pushup','lunge','pullup','ring-row','bodyweight-squat','unloaded-hip-hinge'].includes(b.id)&&patterns.includes(b.pattern)).reduce((n,b)=>n+b.sets,0);
export function alternativePowerDay(raw,baseline){
 if(raw?.priority!=='power'||!baseline||!focusGoalUnavailable(baseline)||raw.age>=65||raw.experience==='new'||denseSportWeek(baseline.profile)||unknownSportMinutes(baseline.profile))return null;
 const p=baseline.profile,hard=WEEKDAYS.filter(d=>p.combat[d]==='hard');
 if(!hard.length)return null;
 const clear=WEEKDAYS.filter(d=>!p.days.includes(d)&&p.combat[d]==='none'&&hard.every(h=>!near(d,h)));
 const old=p.days.filter(d=>hard.some(h=>near(d,h)));
 const before=baseline.weeks.filter(w=>w.phase!=='recovery');
 let best=null;
 for(const to of clear)for(const from of old){
   const days=p.days.map(d=>d===from?to:d);
   const minutes=Object.fromEntries(days.map(d=>[d,d===to?p.minutes[from]:p.minutes[d]]));
   const candidate=createAdaptivePrescription({...raw,days,minutes});
   const normal=candidate.weeks.filter(w=>w.phase!=='recovery');
   if(normal.some((w,i)=>!actual(w)||!loaded(w,['squat'])||!loaded(w,['hinge'])||loaded(w,['push'])<loaded(before[i],['push'])))continue;
   const weeklyReps=Math.min(...normal.map(actual)),score=normal.reduce((n,w)=>n+actual(w),0);
   const lowerBefore=Math.min(...before.map(w=>loaded(w,['squat','hinge']))),lowerAfter=Math.min(...normal.map(w=>loaded(w,['squat','hinge'])));
   const trunk=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.pattern==='trunk').reduce((n,b)=>n+(b.sets||0),0);
   const trunkBefore=Math.min(...before.map(trunk)),trunkAfter=Math.min(...normal.map(trunk));
   const loss=Math.max(0,lowerBefore-lowerAfter)+Math.max(0,trunkBefore-trunkAfter);
   if(!best||loss<best.loss||loss===best.loss&&score>best.score)best={from,to,minutes,days,weeklyReps,score,lowerBefore,lowerAfter,trunkBefore,trunkAfter,loss};
 }
 return best;
}

// Only for a known two-hard plus moderate fighter week. Offer one alternative
// without assuming the athlete can attend it. Unlike the explicitly limited
// power workaround above, this never trades away loaded lower, press, trunk
// or explosive dose in any normal week, adds hard visits or loses a rest day.
export function alternativeFighterDay(raw,baseline){
 if(!baseline||raw?.age>=65||raw?.experience==='new'||denseSportWeek(baseline.profile)||unknownSportMinutes(baseline.profile))return null;
 const p=baseline.profile,hard=WEEKDAYS.filter(d=>p.combat[d]==='hard');
 if(hard.length!==2||!WEEKDAYS.some(d=>p.combat[d]==='moderate'))return null;
 const clear=WEEKDAYS.filter(d=>!p.days.includes(d)&&p.combat[d]==='none'&&hard.every(h=>!near(d,h)));
 const oldDays=p.days.filter(d=>hard.some(h=>near(d,h)));
 const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0);
 const measure=w=>({lower:loaded(w,['squat','hinge']),press:loaded(w,['push']),trunk:sum(w.sessions.flatMap(s=>s.blocks).filter(b=>b.pattern==='trunk'),b=>b.sets||0),power:actual(w),hard:w.sessions.filter(s=>s.stress==='hard').length,rest:WEEKDAYS.some(d=>!['hard','moderate'].includes(p.combat[d])&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'))});
 const before=baseline.weeks.filter(w=>w.phase!=='recovery').map(measure);
 let best=null;
 for(const to of clear)for(const from of oldDays){
  const days=p.days.map(d=>d===from?to:d),minutes=Object.fromEntries(days.map(d=>[d,d===to?p.minutes[from]:p.minutes[d]]));
  const next=createAdaptivePrescription({...raw,days,minutes});
  const after=next.weeks.filter(w=>w.phase!=='recovery').map(measure);
  if(after.some((w,i)=>w.lower<before[i].lower||w.press<before[i].press||w.trunk<before[i].trunk||w.power<before[i].power||w.hard>before[i].hard||before[i].rest&&!w.rest))continue;
  const gains=Object.fromEntries(['lower','press','trunk','power'].map(k=>[k,sum(after,w=>w[k])-sum(before,w=>w[k])]));
  const score=gains.lower+gains.press+gains.power;if(score<=0)continue;
  if(!best||score>best.score)best={from,to,days,minutes,gains,score,normalWeeks:after.length};
 }
 return best;
}

// ================================================================
// THE WIDER OFFER (Cycle 7). One optional change of gym day for any
// fighter with hard sparring. Nothing is applied here: this only
// finds the best single change and measures everything it would
// gain and everything it would give up, so the screen can show both
// before the athlete decides. It reads plans from the generator and
// never changes one.
//
// A change is offered only if, in every normal week:
//   - NOTHING that is measured goes down (see DAY_OFFER_MEASURES,
//     which between them count every block the generator writes),
//     and no exercise disappears from a week it was in;
//   - there is no extra hard gym visit and the low-stress day is kept;
//   - every session fits its time, and explosive and heavy low-rep
//     work sit only where the generator's own rules allow;
// and only if it is worth the athlete's trouble: at least one loaded
// leg set a week taken away from the day before hard sparring, or at
// least one more working set a week, or more explosive reps in every
// normal week. Among changes that pass, the one that takes the most
// leg work away from the day before hard sparring wins, then the one
// with the fewest swaps between exercises, then the one that adds the
// most, then the day with the longest run-up to the next hard sparring.
// ================================================================
const BODYWEIGHT=['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'];
const loadedLift=b=>b.kind==='strength'&&!b.unloaded&&!BODYWEIGHT.includes(b.id);
const legLift=b=>loadedLift(b)&&['squat','hinge'].includes(b.pattern);
const total=(rows,f)=>rows.reduce((n,r)=>n+f(r),0);
const blocksOf=w=>w.sessions.flatMap(s=>s.blocks);
const setsOf=(w,f)=>total(blocksOf(w).filter(f),b=>b.sets||0);
const minutesOf=(w,kind)=>total(blocksOf(w).filter(b=>b.kind===kind),b=>b.minutes||0);
// Everything that is compared. `primary` marks the ones the older offers also protect. Squat-type and
// deadlift-type leg work are counted apart, so one can never be traded for the other inside a "leg sets" total
// (ChatGPT's Cycle 7 cross-audit finding).
export const DAY_OFFER_MEASURES=Object.freeze([
 {key:'squat',label:'Loaded squat-type sets',primary:true,of:w=>setsOf(w,b=>loadedLift(b)&&b.pattern==='squat')},
 {key:'hinge',label:'Loaded deadlift-type sets',primary:true,of:w=>setsOf(w,b=>loadedLift(b)&&b.pattern==='hinge')},
 {key:'press',label:'Loaded pressing sets',primary:true,of:w=>setsOf(w,b=>loadedLift(b)&&b.pattern==='push')},
 {key:'trunk',label:'Trunk sets',primary:true,of:w=>setsOf(w,b=>b.pattern==='trunk')},
 {key:'power',label:'Explosive reps',primary:true,of:w=>actual(w)},
 {key:'pull',label:'Pulling sets',primary:false,of:w=>setsOf(w,b=>b.kind==='strength'&&b.pattern==='pull')},
 {key:'bodyweight',label:'Bodyweight leg and press sets',primary:false,of:w=>setsOf(w,b=>b.kind==='strength'&&b.pattern!=='pull'&&!loadedLift(b))},
 {key:'accessory',label:'Smaller-muscle sets',primary:false,of:w=>setsOf(w,b=>b.kind==='accessory')},
 {key:'neck',label:'Neck sets',primary:false,of:w=>setsOf(w,b=>b.kind==='hold'&&b.pattern!=='trunk')},
 {key:'practice',label:'Jump and throw practice sets',primary:false,of:w=>setsOf(w,b=>b.kind==='power'&&b.techniqueOnly)},
 {key:'aerobic',label:'Easy cardio minutes',primary:false,of:w=>minutesOf(w,'aerobic')},
 {key:'intervals',label:'Hard conditioning minutes',primary:false,of:w=>minutesOf(w,'interval')},
 {key:'mobility',label:'Mobility minutes',primary:false,of:w=>minutesOf(w,'mobility')},
 {key:'easy',label:'Easy gym visits',primary:false,of:w=>w.sessions.filter(s=>s.stress==='easy').length}
]);
const before1=(day,hard)=>hard.some(h=>(WEEKDAYS.indexOf(h)-WEEKDAYS.indexOf(day)+7)%7===1);
const after1=(day,hard)=>hard.some(h=>(WEEKDAYS.indexOf(day)-WEEKDAYS.indexOf(h)+7)%7===1);
const normalWeeks=plan=>plan.weeks.filter(w=>w.phase!=='recovery');
const hardDays=p=>WEEKDAYS.filter(d=>p.combat[d]==='hard');
const measureWeek=(w,p,hard)=>({...Object.fromEntries(DAY_OFFER_MEASURES.map(m=>[m.key,m.of(w)])),
 legBeforeSparring:total(w.sessions.filter(s=>before1(s.day,hard)),s=>total(s.blocks.filter(legLift),b=>b.sets||0)),
 hardVisits:w.sessions.filter(s=>s.stress==='hard').length,
 lowStressDay:WEEKDAYS.some(d=>!['hard','moderate'].includes(p.combat[d])&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'))});
// Which measure counts a block, and how much of each exercise a week holds (sets, or minutes for timed work).
const groupOf=b=>DAY_OFFER_MEASURES.find(m=>m.key!=='easy'&&m.of({sessions:[{stress:'',blocks:[b]}]})>0)?.key||'other';
const exercisesOf=w=>{const o={};for(const b of blocksOf(w)){const amount=b.sets||b.minutes||0;if(!amount)continue;const x=o[b.id]??={amount:0,label:b.variant||b.library||b.id,group:groupOf(b),unit:b.sets?'sets':'minutes'};x.amount+=amount;}return o;};
const rulesHold=(plan,hard)=>plan.weeks.every(w=>w.sessions.every(s=>s.plannedMinutes<=s.minutes&&s.blocks.every(b=>(b.loadingIntent!=='primary-strength'||heavySportWindow(plan.profile,s.day))&&(b.kind!=='power'||w.phase!=='recovery'&&!hard.some(h=>near(h,s.day))))));
// Where a gym day sits against hard sparring, in words the screen can use.
export function sparringSlot(profile,day){
 const hard=hardDays(profile);
 return hard.includes(day)?'same':before1(day,hard)&&after1(day,hard)?'between':before1(day,hard)?'before':after1(day,hard)?'after':'clear';
}
// Everything a change of gym days would gain and give up, measured across the normal weeks of both plans.
// A measure that falls in any week is a loss, even if another week makes the total up.
export function dayChangeEffects(baseline,next){
 const p=baseline.profile,hard=hardDays(p),before=normalWeeks(baseline).map(w=>measureWeek(w,p,hard)),after=normalWeeks(next).map(w=>measureWeek(w,p,hard));
 if(after.length!==before.length)return null;
 const sum=(rows,k)=>total(rows,r=>r[k]),gains=[],losses=[];
 for(const m of DAY_OFFER_MEASURES){
  const was=sum(before,m.key),now=sum(after,m.key),weeks=after.filter((w,i)=>w[m.key]<before[i][m.key]).length;
  if(weeks)losses.push({key:m.key,label:m.label,before:was,after:now,weeks});
  else if(now>was)gains.push({key:m.key,label:m.label,before:was,after:now});
 }
 // A total can hold while the exercises inside it change: one loses sets and another gains them. That is not
 // hidden. Every exercise is compared week by week, and each one that goes down in any week is listed with the
 // exercises in the same group that go up. An exercise that vanishes from a week it was in is never acceptable.
 const lost=new Set(losses.map(x=>x.key)),was=normalWeeks(baseline).map(exercisesOf),now=normalWeeks(next).map(exercisesOf),names=new Set([...was,...now].flatMap(w=>Object.keys(w)));
 const swaps={down:[],up:[]};let exerciseGone=false;
 for(const id of names){
  const info=[...was,...now].find(w=>w[id])[id],b=total(was,w=>w[id]?.amount||0),a=total(now,w=>w[id]?.amount||0),weeks=now.filter((w,i)=>(w[id]?.amount||0)<(was[i][id]?.amount||0)).length;
  if(now.some((w,i)=>was[i][id]?.amount>0&&!(w[id]?.amount>0)))exerciseGone=true;
  if(weeks&&!lost.has(info.group))swaps.down.push({id,label:info.label,group:info.group,unit:info.unit,before:b,after:a,weeks});
  else if(!weeks&&a>b)swaps.up.push({id,label:info.label,group:info.group,unit:info.unit,before:b,after:a});
 }
 // Only the rises that belong to a group where something fell are part of a swap; the rest are plain gains above.
 swaps.up=swaps.up.filter(u=>swaps.down.some(d=>d.group===u.group));
 return {normalWeeks:before.length,gains,losses,swaps,exerciseGone,nothingLost:!losses.length,
  placement:{before:sum(before,'legBeforeSparring'),after:sum(after,'legBeforeSparring')},
  extraHardVisit:after.some((w,i)=>w.hardVisits>before[i].hardVisits),
  lowStressDayLost:after.some((w,i)=>before[i].lowStressDay&&!w.lowStressDay),
  rulesHold:rulesHold(next,hard),
  moreExplosiveEveryWeek:after.every((w,i)=>w.power>before[i].power)};
}
const offerable=(raw,baseline)=>!!baseline&&!!raw&&!(raw.age>=65)&&raw.experience!=='new'&&!denseSportWeek(baseline.profile)&&!unknownSportMinutes(baseline.profile);
// The days a visit could move to: no gym, no combat, and not next to hard sparring.
// `targets:'after'` also allows the day after hard sparring. That is here so the choice can be measured; the app does not use it.
export function gymDayTargets(raw,baseline,{targets='clear'}={}){
 if(!offerable(raw,baseline))return [];
 const p=baseline.profile,hard=hardDays(p);
 if(!hard.length||!p.days.some(d=>hard.some(h=>near(d,h))))return [];
 return WEEKDAYS.filter(d=>!p.days.includes(d)&&p.combat[d]==='none'&&(hard.every(h=>!near(d,h))||targets==='after'&&!before1(d,hard)));
}
// `exclude`: days the athlete has said they cannot train. `losses:'stated'` lets a change through that gives
// something up outside the four primary measures; it is here so those can be counted, and the app does not use it.
export function alternativeGymDay(raw,baseline,{targets='clear',exclude=[],losses='none'}={}){
 const open=gymDayTargets(raw,baseline,{targets}).filter(d=>!exclude.includes(d));
 if(!open.length)return null;
 const p=baseline.profile,hard=hardDays(p),beside=p.days.filter(d=>hard.some(h=>near(d,h)));
 let best=null;
 for(const to of open)for(const from of beside){
  const days=p.days.map(d=>d===from?to:d),minutes=Object.fromEntries(days.map(d=>[d,d===to?p.minutes[from]:p.minutes[d]]));
  let next;try{next=createAdaptivePrescription({...raw,days,minutes});}catch{continue;}
  const e=dayChangeEffects(baseline,next);
  if(!e||!e.rulesHold||e.extraHardVisit||e.lowStressDayLost)continue;
  if(e.exerciseGone||(losses==='none'?!e.nothingLost:e.losses.some(x=>DAY_OFFER_MEASURES.find(m=>m.key===x.key).primary)))continue;
  const moved=e.placement.before-e.placement.after,more=k=>total(e.gains.filter(g=>k.includes(g.key)),g=>g.after-g.before),gained=more(['squat','hinge','press','pull']);
  if(moved<0||!(moved>=e.normalWeeks||gained>=e.normalWeeks||e.moreExplosiveEveryWeek))continue;
  // Last tie-break: the day with the longest run-up to the next hard sparring.
  const runUp=Math.min(...hard.map(h=>(WEEKDAYS.indexOf(h)-WEEKDAYS.indexOf(to)+7)%7||7));
  const rank=[Number(e.nothingLost),moved,-e.swaps.down.length,gained+more(['power']),-e.losses.length,runUp];
  if(!best||rank.some((v,i)=>v>best.rank[i]&&rank.slice(0,i).every((x,j)=>x===best.rank[j])))best={rank,offer:{from,to,days,minutes,fromSlot:sparringSlot(p,from),normalWeeks:e.normalWeeks,nothingLost:e.nothingLost,placement:e.placement,gains:e.gains,losses:e.losses,swaps:e.swaps}};
 }
 return best?best.offer:null;
}
