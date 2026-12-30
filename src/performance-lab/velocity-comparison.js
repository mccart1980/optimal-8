// Evaluate actual existing rule decisions without sending any measured value
// to the training engine. This file has no storage or prescription side effects.
import {verdictFor,VEL_BAND,SPEED_MIN,SPEED_MAX} from '../velocity.js';
const validSpeed=x=>typeof x==='number'&&Number.isFinite(x)&&x>SPEED_MIN&&x<SPEED_MAX;
const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length;
const topTwo=a=>mean([...a].sort((x,y)=>y-x).slice(0,2));
const key=r=>[r.sessionId,r.lift,r.setIndex,r.loadKg,r.metric,r.unit];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const text=x=>typeof x==='string'&&x.trim().length>0;
const no=reason=>({status:'unavailable',compareOnly:true,reason});
export function compareFirstWorkSet({candidate,reference,target,previousCandidateFast,previousReferenceFast}={}){
 if(!candidate||!reference||!text(candidate.sourceId)||!text(reference.sourceId)||candidate.sourceId===reference.sourceId||reference.quality!=='verified-reference'||candidate.quality!=='captured-compare-only')return no('unverified-or-same-source');
 if(!text(candidate.sessionId)||!text(candidate.lift)||candidate.setIndex!==1||typeof candidate.loadKg!=='number'||!Number.isFinite(candidate.loadKg)||candidate.loadKg<0||candidate.metric!=='mean-concentric-velocity'||candidate.unit!=='m/s'||!same(key(candidate),key(reference)))return no('different-set-or-measurement');
 if(!validSpeed(target)||typeof previousCandidateFast!=='boolean'||typeof previousReferenceFast!=='boolean')return no('missing-reference-target-or-history');
 const c=candidate.reps,r=reference.reps;
 if(!Array.isArray(c)||!Array.isArray(r)||c.length<2||c.length!==r.length||c.some((x,i)=>x?.rep!==i+1||r[i]?.rep!==i+1||!validSpeed(x.speed)||!validSpeed(r[i].speed)))return no('unmatched-or-invalid-repetitions');
 const errors=c.map((x,i)=>x.speed-r[i].speed),cv=topTwo(c.map(x=>x.speed)),rv=topTwo(r.map(x=>x.speed));
 // The whole rule, adding included, for both sources: the question here is whether they'd ever have led to different decisions.
 // Nothing leaves this file; in training only a reading that counts may add weight (velocity.js).
 const a=verdictFor(cv,target,previousCandidateFast,true),b=verdictFor(rv,target,previousReferenceFast,true);
 const margin=x=>Math.abs(Math.abs(x-target)-VEL_BAND),error=Math.abs(cv-rv);
 // If measured disagreement could cross either decision boundary, label it
 // borderline for the evaluation report, even if both happened to agree.
 return {status:'compared',compareOnly:true,repCount:c.length,candidateFirstSet:cv,referenceFirstSet:rv,repBias:mean(errors),repMeanAbsoluteError:mean(errors.map(Math.abs)),firstSetError:cv-rv,ruleDisagreement:a.kind!==b.kind,nearRuleBoundary:margin(cv)<=error+1e-9||margin(rv)<=error+1e-9};
}
export function summarizeVelocityComparisons(rows){
 const good=(rows||[]).filter(x=>x?.status==='compared'&&x.compareOnly&&Number.isFinite(x.firstSetError));
 if(!good.length)return {compareOnly:true,n:0,unavailable:(rows||[]).length,firstSetBias:null,firstSetMeanAbsoluteError:null,ruleDisagreements:0,borderline:0};
 const errors=good.map(x=>x.firstSetError);
 return {compareOnly:true,n:good.length,unavailable:rows.length-good.length,firstSetBias:mean(errors),firstSetMeanAbsoluteError:mean(errors.map(Math.abs)),ruleDisagreements:good.filter(x=>x.ruleDisagreement).length,borderline:good.filter(x=>x.nearRuleBoundary).length};
}
