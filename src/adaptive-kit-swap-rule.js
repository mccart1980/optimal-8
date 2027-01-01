// KIT TAKEN: THE RULE A SAVED RECORD IS HELD TO (owner's brief, 1 January 2027, 20:06, item 2).
// This file is read by the record checker, which also runs in the coach service under plain Node. It must stay free
// of the plan builder's wrapper and of anything else that cannot load there. What the app OFFERS is in
// adaptive-kit-swap.js, which asks the builder; whatever it offers must pass kitSwapValid here, and so must every
// stand-in found in a saved record.
import {ADAPTIVE_CATALOG,exerciseAvailable,choosableIds} from './adaptive-catalog.js';

export const KIT_SWAP_KINDS=['strength'],KIT_SWAPS_MOST=2;
// Whether the athlete is offered a stand-in at all. It was OFF until the saved form was proven against older builds
// (owner's instruction, 1 January 2027, 22:10; proof in docs/evidence/stand-in-saved-form.md). This commit switches it
// ON. Reading and saving stand-in days does not depend on it.
export const kitSwapCreation={on:true};
// the three lifts the plan builder can load as the heavy lift of a day (its own list, in sessionBlock); and any lift
// this plan does load that way
export const MAIN_LIFTS=['back-squat','bench','trap-deadlift'];
const mainLift=(plan,id)=>MAIN_LIFTS.includes(id)||(plan.weeks||[]).some(w=>(w.sessions||[]).some(s=>(s.blocks||[]).some(b=>b.id===id&&b.loadingIntent==='primary-strength')));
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
