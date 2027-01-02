// The last full session of a lift, for showing under "Last time" when last time was a lighter one.
// After a recovery week or an eased day the newest record is the lighter weight, and that alone reads like a place
// to start again from. This finds the full session before it. It is a record to look at: it gives no weight for
// today, and nothing here is read by the progression rules.
import {adaptivePreviousContext} from './adaptive-ledger.js';
import {plannedLiftView} from './adaptive-kit-swap.js';
const DAYS=35,LOOKS=8;   // a recovery week and the days round it, not last season
const on=(ledger,date)=>Object.values(ledger.sessions).find(r=>r.date===date)||null;
const age=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
// Anything that means the old weight may not be right for them now.
const notNow=r=>r.readiness==='R'||r.readiness==='ill'||r.dose?.actualDose==='hold'||r.dose?.returningAfterBreak===true||['pain','illness','other'].includes(r.stopReason);
const lighter=r=>r.dose?.phase==='recovery'||r.dose?.actualDose!=='normal'||r.readiness!=='G';
export function lastNormalSession(ledger,block,date){
 const exerciseId=block.id,variant=block.variant??null,view=plannedLiftView(ledger,exerciseId),last=adaptivePreviousContext(view,exerciseId,date);
 if(!last)return null;
 const first=on(view,last.date);if(!first||!lighter(first))return null;
 // since the full session: no stop for pain or illness, no red or ill day, no return from a break, in any workout
 const clear=from=>!Object.values(view.sessions).some(r=>r.date>=from&&r.date<date&&notNow(r));
 for(let at=last,i=0;at&&i<LOOKS;i++,at=adaptivePreviousContext(view,exerciseId,at.date)){
  if(age(at.date,date)>DAYS)return null;
  const r=on(view,at.date),b=r?.dose.blocks.find(x=>x.id===exerciseId);
  if(!r||!b||(at.variant??null)!==variant)return null;   // the same form of the lift as today's, all the way back
  if(lighter(r)||r.status!=='completed'||at.sets.length!==b.sets||!at.sets.every(s=>s.weight>0))continue;
  // only worth a line when it was heavier than what "Last time" already shows
  if(!(Math.max(...at.sets.map(s=>s.weight))>Math.max(...last.sets.map(s=>s.weight||0))))return null;
  return clear(at.date)?{date:at.date,sets:at.sets}:null;
 }
 return null;
}
// True when the newest record shown was itself a full session, only with different sets, reps or rest from today's.
// Then it is not "a lighter or shorter session", whatever lies further back.
export function fullButDifferent(ledger,previous,block){
 const r=previous&&on(ledger,previous.date),b=r?.dose.blocks.find(x=>x.id===block.id);
 return !!b&&!lighter(r)&&r.status==='completed'&&previous.sets.length===b.sets&&JSON.stringify([b.sets,b.reps,b.restSeconds])!==JSON.stringify([block.sets,block.reps,block.restSeconds]);
}
// Why today's weight is under what they lifted last time. Visits of one lift can differ in rest, sets or reps, and each
// goes by its own record; without a word about it, "35 kg last time, 32.5 kg today" looks like a mistake.
// Said only when the day it goes by really was done the way today's is. It explains the number; it never changes it.
export function whyUnderLastTime(ledger,previous,suggestion,benchmarkDate,block){
 if(!(suggestion?.kg>0)||!previous||!benchmarkDate||benchmarkDate>=previous.date||!previous.sets.length||!previous.sets.every(s=>s.weight>suggestion.kg))return null;
 const find=date=>on(ledger,date)?.dose.blocks.find(x=>x.id===block.id),was=find(previous.date),by=find(benchmarkDate),way=b=>JSON.stringify([b.sets,b.reps,b.restSeconds]);
 if(!was||!by||way(by)!==way(block)||way(was)===way(block))return null;
 const said=block.restSeconds<was.restSeconds?'You rest less between sets today':block.sets>was.sets?'There are more sets today':block.reps?.[0]>was.reps?.[0]||block.reps?.[1]>was.reps?.[1]?'The reps are higher today':'Today’s sets are not the same as last time';
 return {said,date:benchmarkDate};
}
// On an eased day the app gives no weight, and the card used to say nothing at all under "Last time · 50 kg × 12".
// This says the one thing that is always true of such a day, in words. It never gives a number.
export function easedWord(ledger,previous,block,date){
 const now=on(ledger,date);if(!now||!previous||block.unloaded||block.effort?.method!=='rir'||!previous.sets.some(s=>s.weight>0))return null;
 if(now.dose?.returningAfterBreak===true)return 'First weeks back: go lighter than last time.';
 if(now.dose?.actualDose==='reduced')return 'Easier today: no more than last time.';
 if(now.dose?.phase==='recovery')return on(ledger,previous.date)?.dose?.phase==='recovery'?'Lighter week: no more than last time.':'Lighter week: go lighter than last time.';
 return null;
}
export function firstOnEasedDay(ledger,block,date){
 const d=on(ledger,date)?.dose;return !!d&&!block.unloaded&&block.effort?.method==='rir'&&!!block.reps&&['strength','accessory'].includes(block.kind)&&(d.actualDose==='reduced'||d.returningAfterBreak===true||d.phase==='recovery');
}
// The saved note of an eased day is written for coaches. The same note in the athlete's words; any other is left alone.
const PLAIN={'Reduce the work and keep rest periods; hold progression.':'Fewer sets than planned, with the same rests. Don’t add weight today.','Return-to-training period: about half the work sets (at least one where retained), no high-intensity work, keep rest and use easier loads. Hold progression.':'You’re easing back in: about half the sets, lighter weights, nothing hard. Don’t add weight yet.'};
export const plainNote=note=>PLAIN[note]||note;
