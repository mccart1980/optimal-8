// KIT TAKEN: A SAFE EQUIVALENT FOR TODAY ONLY (owner's brief, 1 January 2027, 20:06, item 2).
// The athlete says the kit for one exercise is not free. The app offers the exercise its own plan builder would have
// put in that place, for today, and only when every check below holds. The programme is not changed: tomorrow's and
// next week's sessions are as they were. The sets are logged under the exercise actually done, so its history is
// its own and the history of the exercise that was planned is left exactly as it was.
//
// "Safe equivalent" is not judged here by eye. It is the builder's own answer, accepted only if:
//   - the builder, given this plan's own choices again, reproduces the stored day exactly (so it is the same builder
//     and the same plan: a coach's plan, an older plan or a changed age gives no swap);
//   - asked again with that one exercise marked "use another", it puts exactly one new exercise of the same kind and
//     movement in the day. Only that one exercise is taken; everything else today stays as it is stored;
//   - the stand-in is the same kind of work and the same movement, needs only kit the athlete has said they have,
//     takes no longer, and asks for no harder an effort;
//   - it is strength work. Jumps, throws, trunk work, holds, intervals and cardio are never swapped here. Nor are the
//     small accessory exercises: the catalogue files those only by body area (a curl and a triceps extension are both
//     "arms"), which is not enough to call one the equivalent of the other;
//   - the stand-in is never a main lift: the barbell back squat, the barbell bench press or the trap-bar deadlift, or
//     any lift this plan loads as the heavy lift of a day. Those keep their own days and their own record, and a
//     lighter exercise is never replaced by one of them;
// Because the stand-in comes from the same builder under the same day's rules, the sparring rules and the recovery
// week apply to it exactly as they applied to the exercise it stands in for.
// If any check fails there is no offer, and the app says so. It never invents a replacement.
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {ADAPTIVE_CATALOG,exerciseAvailable,choosableIds} from './adaptive-catalog.js';

export const KIT_SWAP_KINDS=['strength'],KIT_SWAPS_MOST=2;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
// the three lifts the plan builder can load as the heavy lift of a day (its own list, in sessionBlock); and any lift
// this plan does load that way
export const MAIN_LIFTS=['back-squat','bench','trap-deadlift'];
const mainLift=(plan,id)=>MAIN_LIFTS.includes(id)||(plan.weeks||[]).some(w=>(w.sessions||[]).some(s=>(s.blocks||[]).some(b=>b.id===id&&b.loadingIntent==='primary-strength')));
const sessionOn=(plan,date)=>(plan?.weeks||[]).flatMap(w=>w.sessions||[]).find(s=>s.date===date)||null;
// the plan's own choices, as the builder was first given them
const choicesOf=(plan,age,more=[])=>({id:plan.id,version:plan.version,start:plan.effective,age,days:plan.profile.days,minutes:plan.profile.minutes,priority:plan.profile.priority,experience:plan.profile.experience,equipment:[...plan.equipment,...more],combat:plan.profile.combat,...(plan.profile.combatMinutes?{combatMinutes:plan.profile.combatMinutes}:{}),...(plan.liftAfterHardDay===true?{liftAfterHardDay:true}:{})});

// The record-level rule: is `to` an acceptable stand-in for `from` in this session of this plan?
export function kitSwapValid(from,to,session,plan){
 if(!from||!to||!plan||!Array.isArray(session?.blocks)||!Array.isArray(plan.equipment))return false;
 const ex=ADAPTIVE_CATALOG.find(e=>e.id===to.id);
 return !!ex&&to.id!==from.id&&choosableIds.includes(from.id)&&choosableIds.includes(to.id)&&!session.blocks.some(b=>b.id===to.id)
  &&KIT_SWAP_KINDS.includes(from.kind)&&to.kind===from.kind&&to.pattern===from.pattern
  &&Number.isInteger(to.sets)&&to.sets>0&&Number(to.minutes)>0&&to.minutes<=from.minutes
  &&exerciseAvailable(ex,plan.equipment)&&!mainLift(plan,to.id)
  &&(from.effort?.method!=='rir'||to.effort?.method==='rir'&&to.effort.min>=from.effort.min);
}
// The stand-in the builder gives for this exercise on this date, or null. `age` is the athlete's, which the plan
// does not keep.
export function kitSwapFor(plan,date,exerciseId,age){
 try{
  if(!plan||plan.coachSource||plan.coachEndedFrom||!Number.isInteger(age)||age<18||!choosableIds.includes(exerciseId))return null;
  const stored=sessionOn(plan,date);if(!stored)return null;
  const k=stored.blocks.findIndex(b=>b.id===exerciseId);if(k<0)return null;
  if(!same(sessionOn(createAdaptivePrescription(choicesOf(plan,age)),date),stored))return null;
  const other=sessionOn(createAdaptivePrescription(choicesOf(plan,age,['swap-'+exerciseId])),date);
  if(!other||other.blocks.some(b=>b.id===exerciseId))return null;
  // The builder may also re-share the day's time among the other exercises. None of that is taken: only the one
  // exercise it put in this exercise's place, and only if there is exactly one such.
  const from=stored.blocks[k],had=new Set(stored.blocks.map(b=>b.id));
  const fresh=other.blocks.filter(b=>!had.has(b.id)&&b.kind===from.kind&&b.pattern===from.pattern);
  if(fresh.length!==1)return null;
  return kitSwapValid(from,fresh[0],stored,plan)?JSON.parse(JSON.stringify(fresh[0])):null;
 }catch{return null;}
}
// THE PLANNED EXERCISE, NEXT TIME. The weight rules are not changed. Read as they stand, a finished stand-in day
// makes them give the planned exercise no number at all next time ("another variation"), which is safe but tells
// the athlete less than a missed day would. So, for the planned exercise's own card only, a FINISHED stand-in day is
// read as a day that exercise was missed: the unchanged rules then offer the last weight again, never more. A
// stand-in day that was stopped for any reason is not hidden, so a pain or illness stop is always seen.
const views=new WeakMap();
export function plannedLiftView(ledger,exerciseId){
 const hide=Object.values(ledger?.sessions||{}).filter(r=>r?.status==='completed'&&Array.isArray(r.swaps)&&r.swaps.some(x=>x.from===exerciseId));
 if(!hide.length)return ledger;
 let per=views.get(ledger);if(!per)views.set(ledger,per=new Map());
 if(!per.has(exerciseId)){const sessions={...ledger.sessions};for(const r of hide)delete sessions[r.id];per.set(exerciseId,{...ledger,sessions});}
 return per.get(exerciseId);
}
// The date of the finished stand-in day, when it is the latest time this exercise was planned before `date` and no
// set of the exercise has been logged since. Otherwise null.
export function standInDayBefore(ledger,exerciseId,date){
 const all=Object.values(ledger?.sessions||{}).filter(r=>r&&r.date<date);
 const day=all.filter(r=>r.status==='completed'&&Array.isArray(r.swaps)&&r.swaps.some(x=>x.from===exerciseId)).map(r=>r.date).sort().pop()||null;
 if(!day)return null;
 return all.some(r=>r.date>day&&(r.dose?.blocks||[]).some(b=>b.id===exerciseId))?null:day;
}
