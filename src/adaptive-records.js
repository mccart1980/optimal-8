// Actual workout record validation shared by the ledger and the backup parser.
import {requireLearnt} from './adaptive-learning.js';
import {shortPlan,shortAllLogged,SHORT_MINUTES} from './adaptive-short-session.js';
import {kitSwapValid,KIT_SWAPS_MOST} from './adaptive-kit-swap-rule.js';
function record(ledger,id){
 const r=ledger.sessions[id];if(!r||r.status!=='started')throw Error('Start an incomplete session before logging.');return r;
}
function saveRecord(ledger,id,r){return {...ledger,sessions:{...ledger.sessions,[id]:r}};}
function findBlock(r,exerciseId){const b=r.dose.blocks.find(x=>x.id===exerciseId);if(!b)throw Error('Exercise is not in this recorded dose.');return b;}
export function logAdaptiveSet(ledger,id,{exerciseId,index,kg=null,reps=null,rir=null,seconds=null,distanceM=null,completed=false},{restoring=false}={}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);requireLearnt(ledger,exerciseId,r.date,{restoring});if(!restoring&&r.practice&&Object.hasOwn(r.practice,exerciseId))throw Error('Today was practice for this one, so its sets stay shut.');
 if(!Number.isInteger(index)||index<0||index>=b.sets||!b.sets)throw Error('Invalid set number for this recorded dose.');
 const positive=(v,max)=>Number.isFinite(v)&&v>0&&v<=max;
 if(b.unloaded===true&&kg!==null&&kg!==0)throw Error('This movement was prescribed unloaded; record bodyweight repetitions only.');
 if(kg!==null&&(!Number.isFinite(kg)||kg<0||kg>1000)||rir!==null&&(!Number.isInteger(rir)||rir<0||rir>10)||reps!==null&&(!Number.isInteger(reps)||!positive(reps,1000))||seconds!==null&&!positive(seconds,3600)||distanceM!==null&&!positive(distanceM,10000)||typeof completed!=='boolean')throw Error('Invalid actual set data.');
 if(completed&&((b.reps&&!positive(reps,1000))||(b.holdSeconds&&!positive(seconds,3600))||(b.distanceM&&!positive(distanceM,10000))))throw Error('Record what you actually completed.');
 const key=exerciseId+':'+index;
 return saveRecord(ledger,id,{...r,sets:{...r.sets,[key]:{exerciseId,index,weight:kg,reps,rir,seconds,distanceM,completed}}});
}
export function undoAdaptiveSet(ledger,id,{exerciseId,index}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);
 if(!Number.isInteger(index)||index<0||index>=b.sets||!b.sets)throw Error('Invalid set number for this recorded dose.');
 const key=exerciseId+':'+index;if(!Object.hasOwn(r.sets,key))throw Error('This set has not been logged.');
 const sets={...r.sets};delete sets[key];return saveRecord(ledger,id,{...r,sets});
}
export function logAdaptiveBlock(ledger,id,{exerciseId,seconds,completed=false}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);
 if(b.intervals)throw Error('Log each actual work and recovery interval.');
 if(b.sets||!Number.isFinite(seconds)||seconds<=0||seconds>7200||typeof completed!=='boolean')throw Error('Record actual elapsed time for a timed block.');
 return saveRecord(ledger,id,{...r,blocks:{...r.blocks,[exerciseId]:{seconds,completed}}});
}
// Each row records self-reported actual work and recovery. Elapsed clock
// time is not proof of activity, and completing a timer never writes a log.
export function logAdaptiveInterval(ledger,id,{exerciseId,index,workSeconds,recoverySeconds,completed=true}){
 const r=record(ledger,id),b=findBlock(r,exerciseId),rx=b.intervals;
 const valid=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
 if(!rx||!valid(index,0,rx.count-1)||!valid(workSeconds,1,3600)||!valid(recoverySeconds,0,3600)||index===rx.count-1&&recoverySeconds!==0||typeof completed!=='boolean')throw Error('Enter actual work and recovery seconds for this interval.');
 const previous=r.blocks[exerciseId];
 const legacyElapsed=previous?.legacyElapsed||(previous&&!previous.intervals?{seconds:previous.seconds,completed:previous.completed}:null);
 const rows={...(previous?.intervals||{}),[index]:{index,workSeconds,recoverySeconds,completed}};
 const seconds=Object.values(rows).reduce((n,v)=>n+v.workSeconds+v.recoverySeconds,0);
 if(seconds>7200)throw Error('Recorded interval time exceeds two hours.');
 const all=Array.from({length:rx.count},(_,i)=>rows[i]).every(v=>v?.completed);
 const metPrescription=all&&Array.from({length:rx.count},(_,i)=>rows[i]).every((v,i)=>v.workSeconds>=rx.workSeconds&&(i===rx.count-1||v.recoverySeconds>=rx.restSeconds));
 return saveRecord(ledger,id,{...r,blocks:{...r.blocks,[exerciseId]:{seconds,completed:all,intervals:rows,metPrescription,...(legacyElapsed?{legacyElapsed}:null)}}});
}
export function stopAdaptiveSession(ledger,id,reason){
 const r=record(ledger,id);if(!['fatigue','pain','illness','time','other'].includes(reason))throw Error('Choose a reason for stopping.');
 return saveRecord(ledger,id,{...r,status:'stopped',stopReason:reason});
}
export function completeAdaptiveSession(ledger,id){
 const r=record(ledger,id);
 for(const b of r.dose.blocks){
  if(b.sets&&r.practice&&Object.hasOwn(r.practice,b.id))continue;   // learnt today instead of the sets (adaptive-learning.js)
  if(b.sets){for(let i=0;i<b.sets;i++)if(!r.sets[b.id+':'+i]?.completed)throw Error('Some prescribed sets are not logged.');}
  else if(!r.blocks[b.id]?.completed||b.intervals&&!r.blocks[b.id]?.intervals)throw Error('Some prescribed timed blocks or intervals are not logged.');
 }
 return saveRecord(ledger,id,{...r,status:'completed'});
}
// THE SHORT SESSION (adaptive-short-session.js). Chosen before anything is logged; undone while the workout is open;
// finished when every set of its exercises is logged. The dose on the record is never changed.
export function markAdaptiveShort(ledger,id,minutes=SHORT_MINUTES){
 const r=record(ledger,id);
 if(r.short)throw Error('This is already a short session.');
 if(r.swaps)throw Error('A short session is not offered once a stand-in is in the workout.');
 if(Object.keys(r.sets||{}).length||Object.keys(r.blocks||{}).length||r.practice&&Object.keys(r.practice).length)throw Error('Choose the short session before logging anything.');
 const p=shortPlan(r.dose,minutes);if(!p)throw Error('Today’s session is already short.');
 return saveRecord(ledger,id,{...r,short:{minutes:p.target,keep:p.keep}});
}
export function clearAdaptiveShort(ledger,id){
 const r=record(ledger,id);if(!r.short)throw Error('This is not a short session.');
 const {short,...rest}=r;void short;return saveRecord(ledger,id,rest);
}
export function finishAdaptiveShort(ledger,id){
 const r=record(ledger,id);if(!r.short)throw Error('This is not a short session.');
 if(!shortAllLogged(r))throw Error('Some sets of the short session are not logged.');
 return saveRecord(ledger,id,{...r,status:'stopped',stopReason:'time'});
}
// KIT TAKEN: A STAND-IN FOR TODAY ONLY (adaptive-kit-swap.js). One exercise of an open, normal-dose workout is
// replaced, before any of its sets are logged, by a stand-in that passes the record-level rule. The plan is not
// touched. `swaps` says what stood in for what, so the checker can hold the record to the rule and the swap can be undone.
const planOf=(ledger,r)=>ledger.plans.find(p=>p.id===r.plan.id&&p.version===r.plan.version);
const plannedBlock=(ledger,r,exerciseId)=>planOf(ledger,r)?.weeks.flatMap(w=>w.sessions).find(x=>x.id===r.id)?.blocks.find(b=>b.id===exerciseId)||null;
export function swapAdaptiveBlockToday(ledger,id,exerciseId,to){
 const r=record(ledger,id),plan=planOf(ledger,r),k=r.dose.blocks.findIndex(b=>b.id===exerciseId);
 if(k<0)throw Error('Exercise is not in this recorded dose.');
 if(r.dose.actualDose!=='normal')throw Error('A stand-in is for a normal day. On an easier day, leave the exercise out.');
 if(r.short)throw Error('A stand-in is not offered in a short session.');
 if(r.standIn!==undefined)throw Error('This workout holds a stand-in saved by another version of the app.');
 if((r.swaps||[]).some(x=>x.to===exerciseId))throw Error('This exercise is already a stand-in.');
 if((r.swaps||[]).length>=KIT_SWAPS_MOST)throw Error('Two stand-ins is the most for one workout.');
 if(Object.values(r.sets).some(x=>x.exerciseId===exerciseId)||r.practice&&Object.hasOwn(r.practice,exerciseId))throw Error('Choose a stand-in before logging any of the exercise’s sets.');
 const planned=plannedBlock(ledger,r,exerciseId),session=planOf(ledger,r)?.weeks.flatMap(w=>w.sessions).find(x=>x.id===r.id);
 if(!plan||!planned||!session||!kitSwapValid(planned,to,session,plan))throw Error('That is not a safe stand-in for today.');
 const blocks=r.dose.blocks.map((b,i)=>i===k?JSON.parse(JSON.stringify(to)):b);
 return saveRecord(ledger,id,{...r,dose:{...r.dose,blocks},swaps:[...(r.swaps||[]),{from:exerciseId,to:to.id}]});
}
export function unswapAdaptiveBlockToday(ledger,id,standInId){
 const r=record(ledger,id),swap=(r.swaps||[]).find(x=>x.to===standInId);if(!swap)throw Error('This exercise is not a stand-in.');
 if(Object.values(r.sets).some(x=>x.exerciseId===standInId))throw Error('Sets of the stand-in are already logged.');
 const planned=plannedBlock(ledger,r,swap.from);if(!planned)throw Error('The planned exercise could not be found.');
 const blocks=r.dose.blocks.map(b=>b.id===standInId?JSON.parse(JSON.stringify(planned)):b),swaps=r.swaps.filter(x=>x!==swap),{swaps:old,...rest}=r;void old;
 return saveRecord(ledger,id,{...rest,dose:{...r.dose,blocks},...(swaps.length?{swaps}:{})});
}
