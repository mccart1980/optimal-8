import {describe,it,expect} from 'vitest';
import {summarizeSessionHeartRate} from './session-heart-rate.js';
const sample=(sequence,timestampMs,bpm,patch={})=>({sourceKind:'chest-strap',deviceId:'fixture-strap',connectionId:'first',sequence,timestampMs,bpm,quality:'observed',...patch});
const base={selection:{heartRate:'chest-strap',motion:'apple-watch'},deviceId:'fixture-strap',sessionStartMs:0,sessionEndMs:20000,confirmedMaxBpm:180};
describe('actual sampled HR coverage',()=>{
 it('counts only timely contiguous pairs; threshold transitions and missing periods remain unknown',()=>{
  const samples=[sample(1,1000,160),sample(2,2000,164),sample(3,3000,168),sample(4,4000,166),sample(5,5000,140),sample(6,6000,140),sample(7,12000,170),sample(8,13000,175)];
  expect(summarizeSessionHeartRate({...base,samples})).toMatchObject({sampledCoverageMs:6000,missingCoverageMs:14000,confirmedMaxBpm:180,thresholdBpm:162,observedAtOrAbove90Ms:3000,observedBelow90Ms:1000,uncertainTransitionMs:2000,observedPeakBpm:175,compareOnly:true});
 });
 it('never substitutes an observed peak as the maximum or computes zones without one',()=>{
  expect(summarizeSessionHeartRate({...base,confirmedMaxBpm:null,samples:[sample(1,1000,170),sample(2,2000,172)]})).toMatchObject({confirmedMaxBpm:null,observedPeakBpm:172,observedAtOrAbove90Ms:null,meanSampledBpm:171,zoneStatus:'no-confirmed-maximum'});
 });
 it('does not bridge missing callbacks, quality loss or reconnects; retains actual sampled mean',()=>{
  const samples=[sample(1,1000,165),sample(3,2000,165),sample(4,3000,165,{quality:'missing'}),sample(5,4000,166),sample(1,5000,167,{connectionId:'second'}),sample(2,6000,167,{connectionId:'second'})];
  expect(summarizeSessionHeartRate({...base,samples})).toMatchObject({sampledCoverageMs:1000,missingCoverageMs:19000,observedAtOrAbove90Ms:1000,meanSampledBpm:167});
 });
 it('rejects mixed source, old connection replay, duplicate sequence and clock reversal rather than fabricating values',()=>{
  for(const samples of [[sample(1,1000,160,{sourceKind:'apple-watch'})],[sample(1,1000,160),sample(1,2000,160)],[sample(1,1000,160),sample(2,900,160)],[sample(1,1000,160),sample(1,2000,160,{connectionId:'second'}),sample(2,3000,160)]])expect(summarizeSessionHeartRate({...base,samples}).status).toBe('unavailable');
 });
 it('does not infer duration or heart rate from no data, or from one lone reading',()=>{
  expect(summarizeSessionHeartRate({...base,samples:[]})).toMatchObject({sampledCoverageMs:0,missingCoverageMs:20000,meanSampledBpm:null,observedPeakBpm:null});
  expect(summarizeSessionHeartRate({...base,samples:[sample(1,1000,150)]})).toMatchObject({sampledCoverageMs:0,meanSampledBpm:null,observedPeakBpm:150});
 });
});
