// Compare-only reproduction of BOTH documented loss baselines. The legacy
// strength/contrast stopLine references first rep, while the November audit's
// ballistic/landmine cards reference fastest rep. No automatic prescription
// change, cue, mutation, device control or load adjustment occurs here.
import {STOP_STRENGTH,STOP_FAST,SPEED_MIN,SPEED_MAX} from '../velocity.js';
const good=x=>typeof x==='number'&&Number.isFinite(x)&&x>SPEED_MIN&&x<SPEED_MAX;
const no=reason=>({status:'unavailable',compareOnly:true,reason,firstCrossingRep:null});
export function evaluateVelocityLoss({reps,prescription,baseline}={}){
 if(!['strength','fast'].includes(prescription)||!Array.isArray(reps)||!reps.length)return no('invalid-prescription-or-set');
 if(!['first-actual-rep','fastest-valid-so-far'].includes(baseline))return no('unset-or-unverified-reference-rule');
 const threshold=prescription==='strength'?STOP_STRENGTH:STOP_FAST;
 // Do not manufacture an earliest cue from a missing or uncertain movement,
 // even with a running-best baseline; unknown prior reps could change it.
 if(reps.some((r,i)=>r?.rep!==i+1||r.quality!=='captured-compare-only'||!good(r.meanConcentricMps)))return no('missing-or-unverified-repetition');
 let best=reps[0].meanConcentricMps,firstCrossingRep=null;
 const first=best;
 const values=reps.map(r=>{
  // Only observations through this rep: a faster later rep may never change
  // an earlier crossing. The complete-set mean is separately descriptive.
  best=Math.max(best,r.meanConcentricMps);
  const reference=baseline==='fastest-valid-so-far'?best:first;
  const lossPct=(reference-r.meanConcentricMps)*100/reference;
  const crosses=lossPct>=threshold-1e-9;
  if(crosses&&firstCrossingRep===null)firstCrossingRep=r.rep;
  return {rep:r.rep,referenceMps:reference,lossPct,crosses};
 });
 const speeds=reps.map(r=>r.meanConcentricMps).sort((a,b)=>b-a);
 return {status:'compared',compareOnly:true,baseline,thresholdPct:threshold,firstCrossingRep,
  twoFastestMean:speeds.length>=2?(speeds[0]+speeds[1])/2:null,values};
}
// Named compatibility test helper for the explicit older first-rep rule.
// Future live prescription must explicitly bind its reference method.
export const evaluateFirstRepVelocityLoss=input=>evaluateVelocityLoss({...input,baseline:'first-actual-rep'});
