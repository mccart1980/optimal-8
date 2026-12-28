import {WEEKDAYS,denseSportWeek,unknownSportMinutes} from './adaptive-schedule.js';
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
