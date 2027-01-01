// Development-only proof: direct, same-capture observations near confirmed
// work cessation and 60 seconds later. No HR estimation, clinical conclusion,
// guessed timestamp, workout average/peak substitution, or plan adjustment.
// Plan-bound research variant. No app screen or timer is wired to this module.
const number=x=>typeof x==='number'&&Number.isFinite(x);
const text=x=>typeof x==='string'&&x.length>0&&x.length<=300;
const validGeneration=x=>x===null||text(x);
const sources=new Set(['chest-strap','apple-watch']);
const nearStartMs=2000;
const intervalKinds=new Set(['mod','vo2','lac','rz','tempo','thr','ergrounds']);
const sourceRules={'chest-strap':{toleranceMs:2000,maxGapMs:5000,timingBasis:'receipt-monotonic'},'apple-watch':{toleranceMs:6000,maxGapMs:12000,timingBasis:'watch-measured'}};
function validWindow(x){
 return x&&text(x.workoutId)&&text(x.blockId)&&text(x.sessionId)&&sources.has(x.sourceKind)&&validGeneration(x.profileGeneration)&&text(x.timerId)&&
  number(x.startMs)&&number(x.endMs)&&x.startMs>0&&x.endMs>x.startMs&&x.completed===true&&x.clockVerified===true&&x.interrupted!==true;
}
// Derive a non-persisted binding from the actual current day cards and timer
// builder, never an athlete-entered pair or a matching display label.
export function recoveryPlanBinding({workoutId,cards,settleKey,stepsFor}){
 if(!text(workoutId)||!text(settleKey)||!Array.isArray(cards)||typeof stepsFor!=='function')return null;
 const matches=cards.map((c,i)=>c?.key===settleKey?i:-1).filter(i=>i>=0);
 if(matches.length!==1||matches[0]===0)return null;
 const s=cards[matches[0]],w=cards[matches[0]-1];
 if(!text(w?.key)||w.key===s.key||cards.filter(c=>c?.key===w.key).length!==1||
  w.stopped||w.was||s.stopped||s.was||w.kind!=='eng'||!w.b?.eng||s.kind!=='eng'||!s.b?.settle||
  !s.outs?.some(o=>o.recov===1)||!intervalKinds.has(w.timer?.kind)||s.timer?.kind!=='settle')return null;
 let ws,ss;try{ws=stepsFor(w.timer.kind,w.timer.opt);ss=stepsFor(s.timer.kind,s.timer.opt);}catch{return null;}
 const stepOK=x=>x&&Number.isSafeInteger(x.s)&&x.s>0&&['w','r'].includes(x.t);
 if(!Array.isArray(ws)||!ws.length||ws.length>1000||!ws.every(stepOK)||ws.at(-1).t!=='w'||ws.at(-1).inR||
 !Array.isArray(ss)||ss.length!==1||!stepOK(ss[0])||ss[0].s!==60||ss[0].t!=='w')return null;
 const workDurationMs=ws.reduce((a,x)=>a+x.s*1000,0);if(!Number.isSafeInteger(workDurationMs)||workDurationMs<=0||workDurationMs>14_400_000)return null;
 const signature=JSON.stringify([workoutId,w.key,s.key,w.timer.kind,ws.map(x=>[x.t,x.s,x.l,!!x.inR]),ss.map(x=>[x.t,x.s,x.l])]);
 return Object.freeze({workoutId,workBlockId:w.key,settleBlockId:s.key,workDurationMs,signature});
}
export function confirmedRecoveryPair(work,recovery,plan){
 if(!plan||!text(plan.workoutId)||!text(plan.workBlockId)||!text(plan.settleBlockId)||typeof plan.signature!=='string'||!plan.signature.length||plan.signature.length>100_000||!Number.isSafeInteger(plan.workDurationMs)||plan.workDurationMs<=0||plan.workDurationMs>14_400_000||!validWindow(work)||!validWindow(recovery)||work.workoutId!==plan.workoutId||work.blockId!==plan.workBlockId||recovery.blockId!==plan.settleBlockId||work.blockId===recovery.blockId||work.planSignature!==plan.signature||recovery.planSignature!==plan.signature||Math.abs(work.endMs-work.startMs-plan.workDurationMs)>2000||recovery.cessationConfirmed!==true||recovery.acknowledgedWorkTimerId!==work.timerId||work.role!=='work-end'||work.finalStepWork!==true||recovery.role!=='recovery-60'||
  work.timerId===recovery.timerId||work.workoutId!==recovery.workoutId||work.sessionId!==recovery.sessionId||
  work.sourceKind!==recovery.sourceKind||work.profileGeneration!==recovery.profileGeneration||
  recovery.startMs<work.endMs||recovery.startMs-work.endMs>nearStartMs||recovery.endMs-recovery.startMs!==60_000)return null;
 return {kind:'confirmed-recovery-pair',workoutId:work.workoutId,blockId:work.blockId,settleBlockId:recovery.blockId,sessionId:work.sessionId,sourceKind:work.sourceKind,
  profileGeneration:work.profileGeneration,workTimerId:work.timerId,recoveryTimerId:recovery.timerId,exerciseEndMs:work.endMs,
  after60Ms:work.endMs+60_000,recoveryStartMs:recovery.startMs,recoveryEndMs:recovery.endMs,
  work:Object.freeze({...work}),recovery:Object.freeze({...recovery})};
}
export function observedRecoveryDrop(record,pair,plan){
 // Rebuild the pair from the independently confirmed timer windows. A
 // caller-supplied after60Ms alone cannot constitute evidence.
 if(pair?.kind!=='confirmed-recovery-pair')return null;
 const p=confirmedRecoveryPair(pair.work,pair.recovery,plan);if(!p)return null;
 if(!record||record.workoutId!==p.workoutId||record.sessionId!==p.sessionId||record.sourceKind!==p.sourceKind||
  record.profileGeneration!==p.profileGeneration||typeof record.active!=='boolean'||(record.sourceKind==='apple-watch'&&!record.active&&record.transferComplete!==true)||record.reason==='phone-relaunched'||
  !number(record.startedAt)||record.startedAt<=0||!number(record.elapsedMs)||record.elapsedMs<=0||
  record.timingBasis!==sourceRules[p.sourceKind].timingBasis||!Array.isArray(record.trace)||record.trace.length<2||record.trace.length>60_000)return null;
 const {toleranceMs,maxGapMs}=sourceRules[p.sourceKind];
 let previous=null,first=-1,second=-1,bestDistance=Infinity;
 for(let i=0;i<record.trace.length;i++){
  const r=record.trace[i];
  if(!r||!number(r.offsetMs)||r.offsetMs<0||r.offsetMs>record.elapsedMs||!Number.isInteger(r.bpm)||r.bpm<25||r.bpm>250||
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
 return {kind:'observed-recovery-drop',workoutId:p.workoutId,blockId:p.blockId,settleBlockId:p.settleBlockId,sessionId:p.sessionId,sourceKind:p.sourceKind,
  exerciseEndMs:p.exerciseEndMs,seconds60TargetMs:p.after60Ms,endSampleAtMs,afterSampleAtMs,
  endBpm:a.bpm,afterBpm:b.bpm,dropBpm:a.bpm-b.bpm,
  endSampleOffsetMs:endSampleAtMs-p.exerciseEndMs,afterSampleOffsetMs:afterSampleAtMs-p.after60Ms,
  provisional:record.active,quality:'observed-window-unvalidated',displayOnly:true};
}
