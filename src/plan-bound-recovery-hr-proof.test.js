import {describe,it,expect} from 'vitest';
import {cardsOn,timerSteps} from './App.jsx';
import {buildSeason} from './builder.js';
import {recoveryPlanBinding,confirmedRecoveryPair,observedRecoveryDrop} from './plan-bound-recovery-hr-proof.js';
const inputs={booked:false,classic:false,spp:false,fight:null,rounds:6,mins:3,rest:60,weighIn:'before',fitness:'good',emphasis:'none'};
const makeSeason=(camp=false)=>buildSeason({plans:[{from:'2027-01-04',made:'2027-01-04',inputs:{...inputs,...(camp?{booked:true,fight:'2027-03-13'}:{})}}],today:'2027-01-04'});
function cases(camp=false){const season=makeSeason(camp);return season.rows.flatMap(row=>['tue','thu'].map(day=>{const {cards,dk}=cardsOn(season,row,day,{ready:'G'});const s=cards.find(c=>c.b?.settle);const workoutId='fixed:synthetic:'+dk;return {cards,settleKey:s?.key,workoutId,stepsFor:timerSteps};})).filter(x=>x.settleKey);}
const actual=[...cases(),...cases(true)];
const make=(source='chest-strap')=>{
 const config=actual.find(x=>recoveryPlanBinding(x));const plan=recoveryPlanBinding(config);
 const base=1_800_000_000_000,end=base+plan.workDurationMs;
 const id={workoutId:plan.workoutId,sessionId:'sensor-test',sourceKind:source,profileGeneration:'synthetic-profile',planSignature:plan.signature};
 const work={...id,blockId:plan.workBlockId,timerId:'work-timer',role:'work-end',startMs:base,endMs:end,finalStepWork:true,completed:true,clockVerified:true};
 const recovery={...id,blockId:plan.settleBlockId,timerId:'recovery-timer',role:'recovery-60',startMs:end+1000,endMs:end+61000,completed:true,clockVerified:true,cessationConfirmed:true,acknowledgedWorkTimerId:work.timerId};
 const record={...id,startedAt:base,elapsedMs:plan.workDurationMs+61000,active:false,reason:'ended-by-athlete',transferComplete:true,timingBasis:source==='chest-strap'?'receipt-monotonic':'watch-measured',meanSampledBpm:80,observedPeakBpm:240,trace:[]};
 if(source==='chest-strap')for(let i=-1;i<=61;i++)record.trace.push({offsetMs:plan.workDurationMs+i*1000,bpm:Math.round(160-Math.max(0,i)*40/60),segment:0});
 else for(let i=-1;i<=59;i+=5)record.trace.push({offsetMs:plan.workDurationMs+i*1000,bpm:Math.round(160-Math.max(0,i)*40/60),segment:0});
 return {config,plan,work,recovery,record,pair:confirmedRecoveryPair(work,recovery,plan)};
};
describe('plan-bound distinct-card observed recovery proof only',()=>{
 it('binds actual generated Prep and Camp cards, not identical labels or ids',()=>{
  for(const camp of [false,true])expect(cases(camp).some(x=>recoveryPlanBinding(x))).toBe(true);
  const {config,plan}=make();expect(plan.workBlockId).not.toBe(plan.settleBlockId);
  const i=config.cards.findIndex(c=>c.key===config.settleKey);
  for(const cards of [
   [...config.cards.slice(0,i),{key:'other',kind:'lift'},...config.cards.slice(i)],
   [...config.cards,config.cards[i]],
   config.cards.map(c=>c.key===plan.workBlockId?{...c,was:{}}:c),
   config.cards.map(c=>c.key===plan.workBlockId?{...c,timer:{kind:'vo2',opt:{cd:3}}}:c),
   config.cards.map(c=>c.key===plan.workBlockId?{...c,timer:{kind:'z2'}}:c),
  ])expect(recoveryPlanBinding({...config,cards})).toBeNull();
 });
 it('matches direct points on the same capture and refuses whole-workout mean/peak',()=>{
  const {record,pair,plan}=make();expect(observedRecoveryDrop(record,pair,plan)).toMatchObject({endBpm:160,afterBpm:120,dropBpm:40,displayOnly:true,quality:'observed-window-unvalidated',settleBlockId:plan.settleBlockId,provisional:false});
 });
 it('requires explicit start-of-settle cessation acknowledgement, exact distinct cards and current plan',()=>{
  const {work,recovery,plan}=make();
  for(const p of [{cessationConfirmed:false},{acknowledgedWorkTimerId:'other'},{blockId:work.blockId},{blockId:'other'},{timerId:work.timerId},{planSignature:'changed'},{clockVerified:false},{completed:false},{interrupted:true},{startMs:work.endMs+3000,endMs:work.endMs+63000},{endMs:recovery.endMs+1000},{workoutId:'other'},{sessionId:'other'},{sourceKind:'apple-watch'},{profileGeneration:'other'}])expect(confirmedRecoveryPair(work,{...recovery,...p},plan)).toBeNull();
  for(const p of [{completed:false},{clockVerified:false},{finalStepWork:false},{startMs:work.startMs+5000},{planSignature:'changed'}])expect(confirmedRecoveryPair({...work,...p},recovery,plan)).toBeNull();
  expect(confirmedRecoveryPair(work,recovery,{...plan,signature:'other'})).toBeNull();
  for(const p of [{workDurationMs:undefined},{workDurationMs:NaN},{workDurationMs:0},{signature:undefined}])expect(confirmedRecoveryPair(work,recovery,{...plan,...p})).toBeNull();
  const wk={...work,planSignature:undefined},rk={...recovery,planSignature:undefined};expect(confirmedRecoveryPair(wk,rk,{...plan,signature:undefined,workDurationMs:undefined})).toBeNull();
 });
 it('Watch received-only or unknown transfer is never reported as a completed recovery measurement',()=>{
  const {record,pair,plan}=make('apple-watch');
  expect(observedRecoveryDrop(record,pair,plan)).toMatchObject({dropBpm:39,afterSampleOffsetMs:-1000});
  expect(observedRecoveryDrop({...record,transferComplete:false},pair,plan)).toBeNull();
  const legacy={...record};delete legacy.transferComplete;expect(observedRecoveryDrop(legacy,pair,plan)).toBeNull();
  expect(observedRecoveryDrop({...record,active:true,transferComplete:false},pair,plan)).toMatchObject({provisional:true});
 });
 it('rejects trace gaps, profile/source mismatch, phone relaunch and malformed endpoint data',()=>{
  const {record,pair,plan}=make(),m=plan.workDurationMs;
  for(const r of [{...record,trace:record.trace.filter(x=>x.offsetMs<m+15000||x.offsetMs>m+25000)},{...record,trace:record.trace.map(x=>x.offsetMs>=m+25000?{...x,segment:1}:x)},{...record,reason:'phone-relaunched'},{...record,profileGeneration:'other'},{...record,sessionId:'other'},{...record,trace:record.trace.filter(x=>x.offsetMs<m+50000)},{...record,trace:record.trace.map((x,i)=>i===2?{...x,bpm:5}:x)}])expect(observedRecoveryDrop(r,pair,plan)).toBeNull();
 });
});
