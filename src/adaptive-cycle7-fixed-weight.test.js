import {it,expect} from 'vitest';
import {suggestProgress} from './adaptive-prescription-core.js';
const b={id:'flat-db',kind:'strength',sets:2,reps:[8,10],effort:{method:'rir',min:3,max:4},progression:'double-progression',loadingIntent:'foundation-strength',setupSeconds:90,rampPrep:[{seconds:90}],restSeconds:120,minutes:7,fixedDumbbellBridge:true};
const rows=(r=10,rir=5,weight=20)=>Array.from({length:2},()=>({exerciseId:b.id,weight,reps:r,rir,completed:true}));
it('a genuinely fixed weight offers no invented load change and earns one extra rep only with two comparable successes and time',()=>{
 expect(suggestProgress(b,rows(),{fixedLoad:true,increment:2})).toEqual({kind:'fixed-repeat',kg:20,targetReps:10});
 expect(suggestProgress(b,rows(),{fixedLoad:true,increment:2,previousHistory:rows()})).toEqual({kind:'fixed-reps',kg:20,targetReps:11});
 expect(suggestProgress(b,rows(11),{fixedLoad:true,previousHistory:rows(11)})).toEqual({kind:'fixed-reps',kg:20,targetReps:12});
 expect(suggestProgress({...b,minutes:7,setupSeconds:120,rampPrep:[{seconds:120}],restSeconds:100},rows(),{fixedLoad:true,previousHistory:rows()})).toMatchObject({kind:'fixed-review',kg:20});
 expect(suggestProgress(b,rows(),{fixedLoad:true,previousHistory:rows(),readiness:'Y'})).toBeNull();
 expect(suggestProgress(b,rows(10,2),{fixedLoad:true,previousHistory:rows()})).toEqual({kind:'hold',kg:20});
});
it('a higher rep target only follows actual high reserve within the existing range, never primary heavy or unverified load',()=>{
 expect(suggestProgress(b,rows(8,6))).toEqual({kind:'reps',kg:20,targetReps:10});
 expect(suggestProgress(b,rows(8,5))).toEqual({kind:'reps',kg:20,targetReps:9});
 expect(suggestProgress({...b,loadingIntent:'primary-strength'},rows(8,6))).toEqual({kind:'reps',kg:20,targetReps:9});
 expect(suggestProgress(b,rows(8,6,null))).toBeNull();
});
