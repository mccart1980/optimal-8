// Reproduce the current prescribed first-repetition loss rule for comparison
// only. No cue, mutation, device control or load change occurs here.
import {STOP_STRENGTH,STOP_FAST,SPEED_MIN,SPEED_MAX} from '../velocity.js';
const good=x=>typeof x==='number'&&Number.isFinite(x)&&x>SPEED_MIN&&x<SPEED_MAX;
const no=reason=>({status:'unavailable',compareOnly:true,reason,firstCrossingRep:null});
export function evaluateFirstRepVelocityLoss({reps,prescription}={}){
 if(!['strength','fast'].includes(prescription)||!Array.isArray(reps)||!reps.length)return no('invalid-prescription-or-set');
 const threshold=prescription==='strength'?STOP_STRENGTH:STOP_FAST;
 // Never silently substitute the fastest or a later rep if actual first is
 // missing. Preserve reported sequence; a missing/uncertain movement invalidates
 // the set-level decision evidence rather than manufacturing an alarm.
 if(reps.some((r,i)=>r?.rep!==i+1||r.quality!=='captured-compare-only'||!good(r.meanConcentricMps)))return no('missing-or-unverified-repetition');
 const first=reps[0].meanConcentricMps;
 let firstCrossingRep=null;
 const values=reps.map(r=>{
  const lossPct=(first-r.meanConcentricMps)*100/first;
  const crosses=lossPct>=threshold-1e-9;
  if(crosses&&firstCrossingRep===null)firstCrossingRep=r.rep;
  return {rep:r.rep,lossPct,crosses};
 });
 const speeds=reps.map(r=>r.meanConcentricMps).sort((a,b)=>b-a);
 return {status:'compared',compareOnly:true,baseline:'first-actual-rep',thresholdPct:threshold,firstCrossingRep,
  twoFastestMean:speeds.length>=2?(speeds[0]+speeds[1])/2:null,values};
}
