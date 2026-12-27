import {describe,it,expect} from 'vitest';
import {evaluateFirstRepVelocityLoss,evaluateVelocityLoss} from './velocity-loss-proof.js';
const reps=speeds=>speeds.map((meanConcentricMps,i)=>({rep:i+1,meanConcentricMps,quality:'captured-compare-only'}));
describe('older first-rep rule, separate from mean of two fastest',()=>{
 it('matches the existing written first-rep strength rule in the joint brief example',()=>{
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
describe('explicit revisioned prescription reference choice, no silent rule change',()=>{
 it('the same 20% example crosses earlier with running best, while mean of two fastest stays identical',()=>{
  const r=reps([.58,.62,.48,.46]);
  const first=evaluateVelocityLoss({reps:r,prescription:'strength',baseline:'first-actual-rep'});
  const best=evaluateVelocityLoss({reps:r,prescription:'strength',baseline:'fastest-valid-so-far'});
  expect(first.firstCrossingRep).toBe(4);
  expect(best).toMatchObject({baseline:'fastest-valid-so-far',firstCrossingRep:3,thresholdPct:20,twoFastestMean:.6});
  expect(best.values[2].referenceMps).toBe(.62);
  expect(best.twoFastestMean).toBe(first.twoFastestMean);
 });
 it('ballistic audit 10% rule uses running best; future faster rep never retroactively modifies an earlier crossing',()=>{
  const r=reps([.8,.9,.82,1.0,.9,.89]);
  const out=evaluateVelocityLoss({reps:r,prescription:'fast',baseline:'fastest-valid-so-far'});
  expect(out.firstCrossingRep).toBe(5);
  expect(out.values[0].lossPct).toBe(0);
  expect(out.values[2].referenceMps).toBe(.9);
  expect(out.values[2].crosses).toBe(false);
  expect(out.values[4].crosses).toBe(true);
  expect(out.values[5].crosses).toBe(true);
 });
 it('a missing baseline setting or uncertain middle rep gives no threshold crossing for either rule',()=>{
  expect(evaluateVelocityLoss({reps:reps([.8,.6]),prescription:'strength'})).toMatchObject({status:'unavailable',firstCrossingRep:null});
  for(const baseline of ['first-actual-rep','fastest-valid-so-far']){
   expect(evaluateVelocityLoss({reps:[reps([.8])[0],{...reps([.6])[0],rep:2,quality:'uncertain'}],prescription:'strength',baseline})).toMatchObject({status:'unavailable',firstCrossingRep:null});
  }
 });
});
