import {it,expect} from 'vitest';
import {measurementObservation,legacyHrvPreview,sameVerifiedHrvSeries,describeSameMethodBaseline} from './measurement-provenance.js';
import {compareFirstWorkSet,summarizeVelocityComparisons} from './velocity-comparison.js';
const base={metric:'RMSSD',unit:'ms',value:40,localDay:'2026-12-27',measuredAt:Date.parse('2026-12-27T07:00:00Z'),sourceKind:'validated-strap',sourceId:'synthetic',protocol:'five-minute-rest',durationMs:300000,quality:'verified'};
it('keeps legacy untyped values unchanged and never treats scores or SDNN as RMSSD',()=>{
 const legacy={'2026-12-20':{hrv:'55'},'2026-12-21':{hrv:82}};
 expect(legacyHrvPreview(legacy)).toEqual([{localDay:'2026-12-20',value:'55',metric:'legacy-untyped',unit:null,quality:'unverified',displayOnly:true},{localDay:'2026-12-21',value:82,metric:'legacy-untyped',unit:null,quality:'unverified',displayOnly:true}]);
 expect(legacy).toEqual({'2026-12-20':{hrv:'55'},'2026-12-21':{hrv:82}});
 const score={...base,metric:'elite-hrv-score',unit:'score-0-100'};
 for(const other of [score,{...base,metric:'SDNN'},{...base,sourceId:'different'},{...base,protocol:'different'},{...base,durationMs:null},{...base,quality:'unverified'}])expect(sameVerifiedHrvSeries(base,other)).toBe(false);
 expect(()=>measurementObservation({...base,unit:'score-0-100'})).toThrow();
 expect(measurementObservation(base).displayOnly).toBe(true);
});
it('shows a descriptive same-source baseline only after seven distinct verified prior days',()=>{
 const rows=Array.from({length:7},(_,i)=>({...base,value:50,localDay:'2026-12-'+(20+i),measuredAt:Date.parse('2026-12-'+(20+i)+'T07:00:00Z')}));
 expect(describeSameMethodBaseline(base,rows.slice(1))).toMatchObject({status:'insufficient-comparable-history',n:6,average:null,displayOnly:true});
 expect(describeSameMethodBaseline(base,[...rows,{...rows[0],value:12}])).toMatchObject({status:'insufficient-comparable-history',n:6});
 expect(describeSameMethodBaseline(base,rows)).toEqual({displayOnly:true,status:'comparison-available',n:7,average:50,change:-10,metric:'RMSSD',unit:'ms'});
});
const row={sessionId:'synthetic-session',lift:'squat',setIndex:1,loadKg:70,metric:'mean-concentric-velocity',unit:'m/s'};
const candidate={...row,sourceId:'watch-inertial-proof',quality:'captured-compare-only',reps:[{rep:1,speed:.58},{rep:2,speed:.64},{rep:3,speed:.62}]};
const reference={...row,sourceId:'reference',quality:'verified-reference',reps:[{rep:1,speed:.55},{rep:2,speed:.56},{rep:3,speed:.57}]};
const input={candidate,reference,target:.50,previousCandidateFast:true,previousReferenceFast:false};
it('compares actual first-set two-fastest means, flags exact existing decision disagreement and never returns a load change',()=>{
 const result=compareFirstWorkSet(input);
 expect(result).toMatchObject({status:'compared',compareOnly:true,repCount:3,ruleDisagreement:true,nearRuleBoundary:true});
 expect(result.candidateFirstSet).toBeCloseTo(.63);expect(result.referenceFirstSet).toBeCloseTo(.565);
 expect(result).not.toHaveProperty('pct');expect(result).not.toHaveProperty('recommendation');
 expect(summarizeVelocityComparisons([result,{status:'unavailable'}])).toMatchObject({compareOnly:true,n:1,unavailable:1,ruleDisagreements:1,borderline:1});
});
it('rejects unmatched, rounded/manual-scaled, different load or partial/invalid rep series',()=>{
 for(const change of [{reps:reference.reps.slice(0,2)},{reps:[{rep:1,speed:60},{rep:2,speed:.57},{rep:3,speed:.56}]},{loadKg:71},{sourceId:candidate.sourceId},{quality:'unknown'}])expect(compareFirstWorkSet({...input,reference:{...reference,...change}}).status).toBe('unavailable');
 expect(compareFirstWorkSet({...input,previousReferenceFast:null}).status).toBe('unavailable');
});
