import {describe,it,expect} from 'vitest';
import {confirmedRecoveryPair,observedRecoveryDrop} from './observed-recovery-hr-proof.js';
const base=1_800_000_000_000,end=base+120_000;
const make=(source='chest-strap')=>{
 const id={workoutId:'fixed:synthetic',blockId:'interval',sessionId:'sensor-test',sourceKind:source,profileGeneration:'synthetic-profile'};
 const work={...id,timerId:'work-timer',role:'work-end',startMs:base,endMs:end,finalStepWork:true,completed:true,clockVerified:true};
 const recovery={...id,timerId:'recovery-timer',role:'recovery-60',startMs:end+1000,endMs:end+61000,completed:true,clockVerified:true};
 const record={...id,startedAt:base,elapsedMs:181000,active:false,reason:'ended-by-athlete',timingBasis:source==='chest-strap'?'receipt-monotonic':'watch-measured',meanSampledBpm:88,observedPeakBpm:220,trace:[]};
 if(source==='chest-strap')for(let i=-1;i<=61;i++)record.trace.push({offsetMs:120000+i*1000,bpm:Math.round(160-Math.max(0,i)*40/60),segment:0});
 else for(let i=-1;i<=59;i+=5)record.trace.push({offsetMs:120000+i*1000,bpm:Math.round(160-Math.max(0,i)*40/60),segment:0});
 return {work,recovery,record,pair:confirmedRecoveryPair(work,recovery)};
};
describe('observed recovery HR proof (not athlete training or clinical advice)',()=>{
 it('uses direct exact cessation and +60s observations, not misleading whole-workout mean or peak',()=>{
  const {record,pair}=make();const r=observedRecoveryDrop(record,pair);
  expect(r).toMatchObject({sourceKind:'chest-strap',endBpm:160,afterBpm:120,dropBpm:40,endSampleOffsetMs:0,afterSampleOffsetMs:0,displayOnly:true,quality:'observed-window-unvalidated',provisional:false});
 });
 it('Watch picks nearest actual observations within recovery and explicitly preserves sampling offset',()=>{
  const {record,pair}=make('apple-watch');expect(observedRecoveryDrop(record,pair)).toMatchObject({sourceKind:'apple-watch',endSampleOffsetMs:-1000,afterSampleOffsetMs:-1000,endBpm:160,afterBpm:121,dropBpm:39});
 });
 it('requires exact work end and completed independently timed recovery of 60 seconds, never a cooldown',()=>{
  const {work,recovery}=make();
  for(const patch of [{completed:false},{clockVerified:false},{interrupted:true},{finalStepWork:false},{role:'cooldown'}])expect(confirmedRecoveryPair({...work,...patch},recovery)).toBeNull();
  for(const patch of [{completed:false},{clockVerified:false},{interrupted:true},{role:'easy-spin'},{timerId:work.timerId},{startMs:end+3000,endMs:end+63000},{startMs:end-1000,endMs:end+59000},{endMs:recovery.endMs+1000},{workoutId:'wrong'},{blockId:'wrong'},{sessionId:'wrong'},{profileGeneration:'old'},{sourceKind:'apple-watch'}])expect(confirmedRecoveryPair(work,{...recovery,...patch})).toBeNull();
 });
 it('rejects missing endpoints, insufficient data, gaps, contact segment changes, and stale recovered capture',()=>{
  for(const change of [
   r=>{r.trace=r.trace.filter(x=>x.offsetMs>123000)},r=>{r.trace=r.trace.filter(x=>x.offsetMs<176000)},r=>{r.trace=r.trace.filter(x=>x.offsetMs<135000||x.offsetMs>142000)},
   r=>{r.trace=r.trace.map(x=>x.offsetMs>=145000?{...x,segment:1}:x)},r=>{r.reason='phone-relaunched'},r=>{r.timingBasis='unknown'},r=>{r.sessionId='other'},r=>{r.profileGeneration='other'},r=>{r.workoutId='other'},r=>{r.sourceKind='apple-watch'}]){
    const {record,pair}=make();change(record);expect(observedRecoveryDrop(record,pair)).toBeNull();
  }
 });
 it('rebuilds and fails closed when supposed pair contains altered timer evidence',()=>{
  const {record,pair}=make();expect(observedRecoveryDrop(record,{...pair,work:{...pair.work,completed:false}})).toBeNull();
  const r=observedRecoveryDrop(record,{...pair,after60Ms:0});expect(r.afterSampleAtMs).toBe(end+60000);
 });
 it('live observations explicitly provisional; recorded observations same value, no advice',()=>{
  const {record,pair}=make();expect(observedRecoveryDrop({...record,active:true},pair)).toMatchObject({provisional:true,dropBpm:40});
  expect(observedRecoveryDrop(record,pair)).toMatchObject({provisional:false,dropBpm:40});
  expect(observedRecoveryDrop(record,pair)).not.toHaveProperty('recommendation');
 });
 it('equally near endpoint samples select chronological earlier observation, not more favorable BPM',()=>{
  const {record,pair}=make();record.trace=record.trace.filter(x=>x.offsetMs!==180000).map(x=>x.offsetMs===179000?{...x,bpm:130}:x.offsetMs===181000?{...x,bpm:110}:x);
  expect(observedRecoveryDrop(record,pair)).toMatchObject({afterBpm:130,afterSampleOffsetMs:-1000,dropBpm:30});
 });
});
