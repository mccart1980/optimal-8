// Development-only proof: direct, same-capture observations near confirmed
// work cessation and 60 seconds later. No HR estimation, clinical conclusion,
// guessed timestamp, workout average/peak substitution, or plan adjustment.
// No app screen or timer is wired to this module.
const number=x=>typeof x==='number'&&Number.isFinite(x);
const text=x=>typeof x==='string'&&x.length>0&&x.length<=300;
const validGeneration=x=>x===null||text(x);
const sources=new Set(['chest-strap','apple-watch']);
const nearStartMs=2000;
const sourceRules={'chest-strap':{toleranceMs:2000,maxGapMs:5000,timingBasis:'receipt-monotonic'},'apple-watch':{toleranceMs:6000,maxGapMs:12000,timingBasis:'watch-measured'}};
function validWindow(x){
 return x&&text(x.workoutId)&&text(x.blockId)&&text(x.sessionId)&&sources.has(x.sourceKind)&&validGeneration(x.profileGeneration)&&text(x.timerId)&&
  number(x.startMs)&&number(x.endMs)&&x.startMs>0&&x.endMs>x.startMs&&x.completed===true&&x.clockVerified===true&&x.interrupted!==true;
}
export function confirmedRecoveryPair(work,recovery){
 if(!validWindow(work)||!validWindow(recovery)||work.role!=='work-end'||work.finalStepWork!==true||recovery.role!=='recovery-60'||
  work.timerId===recovery.timerId||work.workoutId!==recovery.workoutId||work.blockId!==recovery.blockId||work.sessionId!==recovery.sessionId||
  work.sourceKind!==recovery.sourceKind||work.profileGeneration!==recovery.profileGeneration||
  recovery.startMs<work.endMs||recovery.startMs-work.endMs>nearStartMs||recovery.endMs-recovery.startMs!==60_000)return null;
 return {kind:'confirmed-recovery-pair',workoutId:work.workoutId,blockId:work.blockId,sessionId:work.sessionId,sourceKind:work.sourceKind,
  profileGeneration:work.profileGeneration,workTimerId:work.timerId,recoveryTimerId:recovery.timerId,exerciseEndMs:work.endMs,
  after60Ms:work.endMs+60_000,recoveryStartMs:recovery.startMs,recoveryEndMs:recovery.endMs,
  work:Object.freeze({...work}),recovery:Object.freeze({...recovery})};
}
export function observedRecoveryDrop(record,pair){
 // Rebuild the pair from the independently confirmed timer windows. A
 // caller-supplied after60Ms alone cannot constitute evidence.
 if(pair?.kind!=='confirmed-recovery-pair')return null;
 const p=confirmedRecoveryPair(pair.work,pair.recovery);if(!p)return null;
 if(!record||record.workoutId!==p.workoutId||record.sessionId!==p.sessionId||record.sourceKind!==p.sourceKind||
  record.profileGeneration!==p.profileGeneration||typeof record.active!=='boolean'||record.reason==='phone-relaunched'||
  !number(record.startedAt)||record.startedAt<=0||!number(record.elapsedMs)||record.elapsedMs<=0||
  record.timingBasis!==sourceRules[p.sourceKind].timingBasis||!Array.isArray(record.trace)||record.trace.length<2||record.trace.length>60_000)return null;
 const {toleranceMs,maxGapMs}=sourceRules[p.sourceKind];
 let previous=null,first=-1,second=-1,bestDistance=Infinity;
 for(let i=0;i<record.trace.length;i++){
  const r=record.trace[i];
  if(!r||!number(r.offsetMs)||r.offsetMs<0||r.offsetMs>record.elapsedMs||!Number.isInteger(r.bpm)||r.bpm<1||r.bpm>250||
   !Number.isInteger(r.segment)||r.segment<0||previous&&(r.offsetMs<=previous.offsetMs||r.segment<previous.segment))return null;
  const t=record.startedAt+r.offsetMs;
  // Cessation is the latest directly observed point at/before END.
  if(t<=p.exerciseEndMs&&t>=p.exerciseEndMs-toleranceMs)first=i;
  // +60 seconds: closest directly observed point inside recovery; ties
  // retain earlier observation. No extrapolation past the recovery timer.
  const distance=Math.abs(t-p.after60Ms);
  if(t>=p.recoveryStartMs&&t<=p.recoveryEndMs&&distance<=toleranceMs&&distance<bestDistance){second=i;bestDistance=distance;}
  previous=r;
 }
 if(first<0||second<=first)return null;
 const a=record.trace[first],b=record.trace[second];
 for(let i=first+1;i<=second;i++)if(record.trace[i].segment!==a.segment||record.trace[i].offsetMs-record.trace[i-1].offsetMs>maxGapMs)return null;
 const endSampleAtMs=record.startedAt+a.offsetMs,afterSampleAtMs=record.startedAt+b.offsetMs;
 return {kind:'observed-recovery-drop',workoutId:p.workoutId,blockId:p.blockId,sessionId:p.sessionId,sourceKind:p.sourceKind,
  exerciseEndMs:p.exerciseEndMs,seconds60TargetMs:p.after60Ms,endSampleAtMs,afterSampleAtMs,
  endBpm:a.bpm,afterBpm:b.bpm,dropBpm:a.bpm-b.bpm,
  endSampleOffsetMs:endSampleAtMs-p.exerciseEndMs,afterSampleOffsetMs:afterSampleAtMs-p.after60Ms,
  provisional:record.active,quality:'observed-window-unvalidated',displayOnly:true};
}
