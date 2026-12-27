import {it,expect} from 'vitest';
import {proposeWristSegments,compareSegmentBoundaries} from './inertial-segmentation-proof.js';
const trialId='synthetic-trial-1';
const trace=(rotation=0)=>Array.from({length:401},(_,i)=>{
 const t=i*10,phase=t>=300&&t<=1300?(t-300)/1000:t>=1800&&t<=2800?-(t-1800)/1000:t>=3100&&t<=3900?(t-3100)/800:null;
 const a=phase===null?0:Math.PI*Math.sin(2*Math.PI*phase);
 return {trialId,timestampMs:t,gravityG:[0,0,-1],userAccelerationG:[0,0,a/9.80665],rotationRadS:[0,0,phase===null?0:rotation]};
});
const opts=samples=>({samples,trialId,placement:'watch-wrist',wrist:'left',workingHand:'left'});
it('proposes only bounded upward candidates, excludes downward return, and never returns bar speed',()=>{
 const x=trace().concat(Array.from({length:20},(_,i)=>({trialId,timestampMs:4010+i*10,gravityG:[0,0,-1],userAccelerationG:[0,0,0],rotationRadS:[0,0,0]})));
 const out=proposeWristSegments(opts(x));
 expect(out.status).toBe('candidate-boundaries');expect(out.referenceRequired).toBe(true);expect(out.candidates).toHaveLength(2);expect(out.uncertainIntervals).toBe(0);expect(out.downwardCandidates).toBe(1);expect(out.edgeUncertain).toBe(false);
 expect(out.candidates[0].startMs).toBeGreaterThanOrEqual(300);expect(out.candidates[0].endMs).toBeLessThanOrEqual(1300);
 expect(out.candidates.every(c=>c.quality==='candidate-boundaries-only'&&!('meanMps' in c))).toBe(true);
 const ref={trialId,quality:'independent-reference',clockMappingVerified:true,sourceId:'separate-instrument',reps:[{rep:1,startMs:300,endMs:1300},{rep:2,startMs:3100,endMs:3900}]};
 const score=compareSegmentBoundaries({candidate:out,reference:ref});
 expect(score.status).toBe('paired-boundary-errors');expect(score.meanAbsoluteBoundaryErrorMs).toBeLessThan(50);
 expect(compareSegmentBoundaries({candidate:out,reference:{...ref,reps:ref.reps.slice(0,1)}})).toMatchObject({status:'unmatched',referenceCount:1,candidateCount:2});
 expect(compareSegmentBoundaries({candidate:out,reference:{...ref,clockMappingVerified:false}}).status).toBe('unavailable');
 expect(compareSegmentBoundaries({candidate:{...out,uncertainIntervals:1},reference:ref})).toMatchObject({status:'unmatched',uncertainIntervals:1});
});
it('withholds missing, repeated, foreign, invalid and excessive rotation rather than fabricating repetitions',()=>{
 const s=trace();for(const patch of [{samples:s.filter((_,i)=>i!==50&&i!==51)},{samples:[...s.slice(0,10),s[9],...s.slice(10)]},{samples:s.map((x,i)=>i===40?{...x,trialId:'wrong'}:x)},{samples:s.map((x,i)=>i===40?{...x,gravityG:[0,0,0]}:x)},{workingHand:'right'}])expect(proposeWristSegments({...opts(s),...patch}).status).toBe('unavailable');
 const rotated=proposeWristSegments(opts(trace(4)));expect(rotated.candidates).toEqual([]);
 const quiet=s.map(x=>({...x,userAccelerationG:[0,0,0]}));expect(proposeWristSegments(opts(quiet)).candidates).toEqual([]);
});
