// Actual workout record validation shared by the ledger and the backup parser.
function record(ledger,id){
 const r=ledger.sessions[id];if(!r||r.status!=='started')throw Error('Start an incomplete session before logging.');return r;
}
function saveRecord(ledger,id,r){return {...ledger,sessions:{...ledger.sessions,[id]:r}};}
function findBlock(r,exerciseId){const b=r.dose.blocks.find(x=>x.id===exerciseId);if(!b)throw Error('Exercise is not in this recorded dose.');return b;}
export function logAdaptiveSet(ledger,id,{exerciseId,index,kg=null,reps=null,rir=null,seconds=null,distanceM=null,completed=false}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);
 if(!Number.isInteger(index)||index<0||index>=b.sets||!b.sets)throw Error('Invalid set number for this recorded dose.');
 const positive=(v,max)=>Number.isFinite(v)&&v>0&&v<=max;
 if(kg!==null&&(!Number.isFinite(kg)||kg<0||kg>1000)||rir!==null&&(!Number.isInteger(rir)||rir<0||rir>10)||reps!==null&&(!Number.isInteger(reps)||!positive(reps,1000))||seconds!==null&&!positive(seconds,3600)||distanceM!==null&&!positive(distanceM,10000)||typeof completed!=='boolean')throw Error('Invalid actual set data.');
 if(completed&&((b.reps&&!positive(reps,1000))||(b.holdSeconds&&!positive(seconds,3600))||(b.distanceM&&!positive(distanceM,10000))))throw Error('Record what you actually completed.');
 const key=exerciseId+':'+index;
 return saveRecord(ledger,id,{...r,sets:{...r.sets,[key]:{exerciseId,index,weight:kg,reps,rir,seconds,distanceM,completed}}});
}
export function logAdaptiveBlock(ledger,id,{exerciseId,seconds,completed=false}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);
 if(b.sets||!Number.isFinite(seconds)||seconds<=0||seconds>7200||typeof completed!=='boolean')throw Error('Record actual elapsed time for a timed block.');
 return saveRecord(ledger,id,{...r,blocks:{...r.blocks,[exerciseId]:{seconds,completed}}});
}
export function stopAdaptiveSession(ledger,id,reason){
 const r=record(ledger,id);if(!['fatigue','pain','illness','time','other'].includes(reason))throw Error('Choose a reason for stopping.');
 return saveRecord(ledger,id,{...r,status:'stopped',stopReason:reason});
}
export function completeAdaptiveSession(ledger,id){
 const r=record(ledger,id);
 for(const b of r.dose.blocks){
  if(b.sets){for(let i=0;i<b.sets;i++)if(!r.sets[b.id+':'+i]?.completed)throw Error('Some prescribed sets are not logged.');}
  else if(!r.blocks[b.id]?.completed)throw Error('Some prescribed timed blocks are not logged.');
 }
 return saveRecord(ledger,id,{...r,status:'completed'});
}
