// Constrained explicit coach edits to an exact server-generated draft.
// No edits to historical/accepted records or readiness, medical, power,
// recovery, warm-up, cardio, heavy primary or safety-critical exercise work.
import {ADAPTIVE_CATALOG,exerciseAvailable} from './adaptive-catalog.js';
import {adaptiveCoachingCue} from './adaptive-coaching-cues.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
const byId=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
const groups=[
 ['goblet','back-squat'],
 ['bench','incline-db','flat-db'],
 ['chest-row','one-arm-row','thigh-row','barbell-row'],
 ['rdl','db-rdl']
];
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const own=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===[...keys].sort().join(',');
const resistance=b=>['strength','accessory'].includes(b.kind)&&b.sets;
export function validCoachEdits(edits){
 return Array.isArray(edits)&&edits.length<=12&&new Set(edits.map(x=>x?.date)).size===edits.length&&edits.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&date(x.date)&&byId.has(x.exerciseId)&&(
 (own(x,['date','exerciseId','delta'])&&[-1,1].includes(x.delta))||
 (own(x,['date','exerciseId','replacement'])&&x.replacement!==x.exerciseId&&byId.has(x.replacement)&&groups.some(g=>g.includes(x.exerciseId)&&g.includes(x.replacement)))));
}
export function coachEditableBlock(session,block){
 return session.phase!=='recovery'&&session.stress!=='easy'&&block&&resistance(block)&&!block.unloaded&&block.effort?.method==='rir'&&block.loadingIntent!=='primary-strength'&&block.progression==='double-progression'&&Array.isArray(block.reps)&&block.reps[0]>=6&&block.rampPrep?.length>0;
}
export function coachAlternatives(plan,session,block){
 if(!coachEditableBlock(session,block))return [];
 return (groups.find(g=>g.includes(block.id))||[]).filter(id=>id!==block.id&&!session.blocks.some(b=>b.id===id)).map(id=>byId.get(id)).filter(ex=>ex&&ex.kind===block.kind&&ex.pattern===block.pattern&&exerciseAvailable(ex,plan.equipment)&&!(plan.profile.experience==='new'&&ex.gear.some(g=>['barbell','trapbar'].includes(g))&&!plan.equipment.includes('barbell-technique-ready')));
}
const clone=x=>JSON.parse(JSON.stringify(x));
const duration=b=>Math.ceil((b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*b.reps[1]*4*(b.unilateral?2:1)+(b.sets-1)*b.restSeconds)/60);
export function applyCoachEdits(plan,edits=[],{age}={}){
 if(!validCoachEdits(edits))throw Error('Choose a maximum of 12 dated workout changes, one change per visit.');
 if(!edits.length)return plan;
 if(!Number.isInteger(age)||age<18||age>100)throw Error('Adult training eligibility required.');
 const oldSummary=focusDelivery(plan)?.text,result=clone(plan),positiveWeeks=new Set();
 // Input order cannot change the final manifest or its review digest.
 const ordered=edits.map(x=>({...x})).sort((a,b)=>a.date.localeCompare(b.date));
 for(const e of ordered){
  const week=result.weeks.find(w=>w.sessions.some(s=>s.date===e.date)),s=week?.sessions.find(x=>x.date===e.date),ix=s?.blocks.findIndex(b=>b.id===e.exerciseId),b=ix>=0?s.blocks[ix]:null;
  if(!s||!coachEditableBlock(s,b))throw Error('Choose a non-heavy resistance exercise in a normal training visit. Safety, power, recovery and primary heavy work cannot be edited.');
  let next=clone(b),description;
  if(e.delta){
   if(b.sets+e.delta<1||b.sets+e.delta>4)throw Error('Keep one to four work sets; do not remove the exercise.');
   if(e.delta>0){
    const strengthSets=week.sessions.flatMap(x=>x.blocks).filter(resistance).reduce((n,x)=>n+x.sets,0);
    if(positiveWeeks.has(week.week)||Object.values(plan.profile.combat).some(x=>x!=='none')||age>=65||strengthSets>=(plan.profile.experience==='new'?24:48))throw Error('Extra sets are limited to one per week with no combat load, suitable adult profile and manageable weekly dose.');
    positiveWeeks.add(week.week);
   }
   next.sets+=e.delta;
   description=b.library+': '+b.sets+' → '+next.sets+' sets; full rest retained.';
  }else{
   const replacement=coachAlternatives(result,s,b).find(x=>x.id===e.replacement);
   if(!replacement||age>=65&&replacement.gear.some(g=>['barbell','trapbar'].includes(g))&&!plan.equipment.includes('barbell-technique-ready'))throw Error('Choose a compatible exercise with confirmed equipment and technique.');
   next.id=replacement.id;next.library=replacement.name;next.clip=replacement.clip;next.pattern=replacement.pattern;next.kind=replacement.kind;next.unilateral=!!replacement.unilateral;
   delete next.variant;delete next.cue;delete next.unloaded;
   const bar=replacement.gear.some(g=>['barbell','trapbar'].includes(g));
   // Never reduce original preparation; an unfamiliar barbell variant needs
   // at least two deliberate submaximal rehearsal stages.
   if(bar&&next.rampPrep.reduce((n,x)=>n+x.seconds,0)<180)next.rampPrep=[{seconds:90,reps:6,cue:'Rehearse unloaded or with a light manageable bar, check the setup and recover.'},{seconds:90,reps:3,cue:'Only if comfortable and controlled, rehearse a slightly higher submaximal load; recover before work.'}];
   next.setupSeconds=Math.max(90,next.setupSeconds);
   if(replacement.id==='db-rdl')next.variant='Dumbbell Romanian deadlift';
   next.cue=adaptiveCoachingCue(next,replacement);
   description=b.library+' → '+(next.variant||next.library)+'; retain appropriate reps, effort and rest. Choose a fresh manageable load.';
  }
  next.minutes=duration(next);
  const planned=s.plannedMinutes-b.minutes+next.minutes;
  if(planned>s.minutes)throw Error('This change does not fit the selected time with preparation and full rest. Reduce the dose or choose another movement.');
  s.blocks[ix]=next;s.plannedMinutes=planned;s.warnings=[...s.warnings,'Coach change: '+description];s.limited=s.limited||false;
 }
 result.coachAdjustments=ordered;
 result.warnings=result.warnings.filter(w=>w!==oldSummary);
 result.warnings.push('Coach-reviewed changes to '+ordered.length+' dated workouts. Review each exact edited session; earlier records are unchanged.');
 const newSummary=focusDelivery(result)?.text;if(newSummary)result.warnings.push(newSummary);
 return result;
}
