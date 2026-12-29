import {WEEKDAYS,denseSportWeek,unknownSportMinutes} from './adaptive-schedule.js';
import {createAdaptivePrescription,near,actual,total,before1,hardDays,DAY_OFFER_MEASURES,sparringSlot,dayChangeEffects,liftMoveEffects} from './adaptive-prescription-core.js';
import {focusGoalUnavailable} from './adaptive-focus-delivery.js';
// Only a preview of one available-day change. No invented availability,
// no change to sport, total time, health gates, or automatic acceptance.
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
export {DAY_OFFER_MEASURES,sparringSlot,dayChangeEffects,liftMoveEffects} from './adaptive-prescription-core.js';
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

// ================================================================
// A GYM VISIT THAT FALLS ON A HARD SPARRING DAY (Cycle 9).
// No loaded lifting is planned on a hard sparring day, so that visit
// is mobility and easy cardio and holds no strength work at all. For
// a fighter with two short visits it is half the week. Measured on
// 5,040 such profiles: 3,120 had a visit like this and none was
// offered a better day, because the offer above only speaks when
// NOTHING in the week goes down, and here the easy cardio and the
// mobility of that visit do.
//
// This offer says so plainly and lists them. It is made only when:
//   - the day it moves to has no gym visit and no combat, and is
//     clear of hard sparring; or, when no clear day exists (three
//     hard days), it is the day after hard sparring with no hard
//     sparring the following day, which is the placement the owner
//     approved for the lifting swap;
//   - squat-type, deadlift-type, pressing and pulling sets, trunk
//     sets and explosive reps never go down, and the main lifts (or,
//     with no kit, the bodyweight ones) gain a set in every normal week;
//   - the only things that go down are easy cardio minutes, mobility
//     minutes and the count of easy visits;
//   - no more loaded leg work lands on the day before hard sparring,
//     a genuinely low-stress day is not lost, and every rule of the
//     builder holds in all twelve weeks, its weekly limit on hard
//     gym visits included. If the visit becomes a hard one (only ever
//     on a day clear of hard sparring), the athlete is told.
// Nothing is applied here. The athlete previews the other week and
// confirms the programme themselves.
// ================================================================
const MAY_GO_DOWN=['aerobic','mobility','easy'];
const strengthSets=w=>total(w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength'),b=>b.sets||0);
export function hardDayVisitTargets(raw,baseline){
 if(!offerable(raw,baseline))return [];
 const p=baseline.profile,hard=hardDays(p);
 if(!p.days.some(d=>hard.includes(d)))return [];
 const free=WEEKDAYS.filter(d=>!p.days.includes(d)&&p.combat[d]==='none'),clear=free.filter(d=>hard.every(h=>!near(d,h)));
 return clear.length?clear:free.filter(d=>!hard.includes(d)&&!before1(d,hard));
}
export function hardDayVisitOffer(raw,baseline,{exclude=[]}={}){
 const open=hardDayVisitTargets(raw,baseline).filter(d=>!exclude.includes(d));
 if(!open.length)return null;
 const p=baseline.profile,hard=hardDays(p),on=p.days.filter(d=>hard.includes(d));
 let best=null;
 for(const to of open)for(const from of on){
  const days=p.days.map(d=>d===from?to:d),minutes=Object.fromEntries(days.map(d=>[d,d===to?p.minutes[from]:p.minutes[d]]));
  let next;try{next=createAdaptivePrescription({...raw,days,minutes});}catch{continue;}
  const e=dayChangeEffects(baseline,next);
  if(!e||!e.rulesHold||e.lowStressDayLost)continue;
  const clear=hard.every(h=>!near(to,h));
  // On a day clear of hard sparring the visit may become the one hard gym visit the builder's own weekly limit allows
  // this athlete. The athlete is told so. Never on the day after sparring.
  // Read from the visit itself: the week can hold the same number of hard visits with this one now among them.
  const becomesHard=next.weeks.some(w=>w.sessions.some(s=>s.day===to&&s.stress==='hard'));
  if((e.extraHardVisit||becomesHard)&&!clear)continue;
  if(e.losses.some(x=>!MAY_GO_DOWN.includes(x.key))||e.swaps.down.length)continue;
  const more=k=>total(e.gains.filter(g=>k.includes(g.key)),g=>g.after-g.before),gained=more(['squat','hinge','press','pull','bodyweight']);
  // At least one more strength set in EVERY normal week, not only on average.
  if(next.weeks.some((w,i)=>w.phase!=='recovery'&&strengthSets(w)<strengthSets(baseline.weeks[i])+1))continue;
  if(gained<e.normalWeeks||e.placement.after>e.placement.before)continue;
  const runUp=Math.min(...hard.map(h=>(WEEKDAYS.indexOf(h)-WEEKDAYS.indexOf(to)+7)%7||7));
  const rank=[Number(clear),gained+more(['power']),-e.losses.length,runUp];
  if(!best||rank.some((v,i)=>v>best.rank[i]&&rank.slice(0,i).every((x,j)=>x===best.rank[j])))best={rank,offer:{from,to,days,minutes,fromSlot:'same',toSlot:clear?'clear':'after',onAHardDay:true,becomesHard,normalWeeks:e.normalWeeks,nothingLost:e.nothingLost,placement:e.placement,gains:e.gains,losses:e.losses,swaps:e.swaps}};
 }
 return best?best.offer:null;
}

// ================================================================
// THE THREE-HARD-DAY OFFER (Cycle 8, approved by the owner on
// 29 December 2026). For a fighter with exactly three hard combat
// days whose lifting sits on a gym day BETWEEN two of them: offer to
// swap that visit with the easy visit on the day after a hard
// day. The gym days, the time on each and the combat days all stay
// the same. Nothing is applied here and nothing moves on its own:
// the athlete previews the other week and confirms the programme.
//
// `baseline` is the plan the app builds from the athlete's choices.
// The builder itself builds the moved plan and refuses it if any
// check fails (liftMoveEffects), so an offer is returned only for a
// plan that passed every one of them. Returns null otherwise.
// ================================================================
export function liftAfterHardDayOffer(raw,baseline){
 if(!offerable(raw,baseline)||baseline.liftAfterHardDay||hardDays(baseline.profile).length!==3)return null;
 const {liftAfterHardDay,...choices}=raw;
 let next;try{next=createAdaptivePrescription({...choices,liftAfterHardDay:true});}catch{return null;}
 // The builder kept the app's own week: there is no day to move to, or a check failed.
 if(next.liftAfterHardDay!==true)return null;
 const effects=liftMoveEffects(baseline,next);
 return effects?{...effects,liftAfterHardDay:true}:null;
}
