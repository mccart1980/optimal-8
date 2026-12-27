import {describe,it,expect} from 'vitest';
import {evaluateFirstRepVelocityLoss} from './velocity-loss-proof.js';
const reps=speeds=>speeds.map((meanConcentricMps,i)=>({rep:i+1,meanConcentricMps,quality:'captured-compare-only'}));
describe('preserve existing first-rep velocity loss, separate from mean of two fastest',()=>{
 it('matches the current strength rule and rejects a fastest-rep substitution in the joint brief example',()=>{
  const out=evaluateFirstRepVelocityLoss({reps:reps([.58,.62,.48,.46]),prescription:'strength'});
  expect(out).toMatchObject({status:'compared',compareOnly:true,baseline:'first-actual-rep',thresholdPct:20,firstCrossingRep:4,twoFastestMean:.6});
  expect(out.values[2].lossPct).toBeCloseTo(17.241379,5);
  expect(out.values[3].lossPct).toBeCloseTo(20.689655,5);
  expect(out.values[2].crosses).toBe(false);
  expect(out.values[3].crosses).toBe(true);
 });
 it('finds an inclusive 10 percent fast threshold and only the earliest threshold crossing',()=>{
  const out=evaluateFirstRepVelocityLoss({reps:reps([1,.92,.9,.89,.95]),prescription:'fast'});
  expect(out).toMatchObject({thresholdPct:10,firstCrossingRep:3});
  expect(out.values[1].crosses).toBe(false);expect(out.values[2].crosses).toBe(true);
 });
 it('does not substitute the second rep if the first is absent or unverified, or infer missed rep positions',()=>{
  for(const r of [[{...reps([.6])[0],rep:2}],[{...reps([.6])[0],quality:'uncertain'},...reps([.6,.5]).slice(1)],[reps([.6])[0],{...reps([.4])[0],rep:3}],[...reps([.6]),{...reps([.4])[0],rep:2,meanConcentricMps:NaN}]]){
   expect(evaluateFirstRepVelocityLoss({reps:r,prescription:'strength'})).toMatchObject({status:'unavailable',firstCrossingRep:null,compareOnly:true});
  }
 });
 it('never fabricates a two-fastest mean from a single rep',()=>{
  expect(evaluateFirstRepVelocityLoss({reps:reps([.6]),prescription:'strength'})).toMatchObject({firstCrossingRep:null,twoFastestMean:null});
 });
});
