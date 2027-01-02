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
import {choosableIds} from './adaptive-catalog.js';
import {kitSwapValid} from './adaptive-kit-swap-rule.js';
export {kitSwapValid,plannedLiftView,standInDayBefore,KIT_SWAP_KINDS,KIT_SWAPS_MOST,MAIN_LIFTS,kitSwapCreation} from './adaptive-kit-swap-rule.js';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const sessionOn=(plan,date)=>(plan?.weeks||[]).flatMap(w=>w.sessions||[]).find(s=>s.date===date)||null;
// the plan's own choices, as the builder was first given them
const choicesOf=(plan,age,more=[])=>({id:plan.id,version:plan.version,start:plan.effective,age,days:plan.profile.days,minutes:plan.profile.minutes,priority:plan.profile.priority,experience:plan.profile.experience,equipment:[...plan.equipment,...more],combat:plan.profile.combat,...(plan.profile.combatMinutes?{combatMinutes:plan.profile.combatMinutes}:{}),...(plan.liftAfterHardDay===true?{liftAfterHardDay:true}:{}),...(plan.continuesFrom?{continuesFrom:plan.continuesFrom}:{})});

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
