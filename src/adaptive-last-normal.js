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
