// Actual workout record validation shared by the ledger and the backup parser.
import {requireLearnt} from './adaptive-learning.js';
import {shortPlan,shortAllLogged,SHORT_MINUTES} from './adaptive-short-session.js';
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
