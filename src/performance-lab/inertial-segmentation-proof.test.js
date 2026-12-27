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
 expect(compareSegmentBoundaries({candidate:{...out,uncertainIntervals:1},reference:ref})).toMatchObject({status:'unscorable',uncertainIntervals:1,matched:null,missed:null,spurious:null});
});
it('withholds missing, repeated, foreign, invalid and excessive rotation rather than fabricating repetitions',()=>{
 const s=trace();for(const patch of [{samples:s.filter((_,i)=>i!==50&&i!==51)},{samples:[...s.slice(0,10),s[9],...s.slice(10)]},{samples:s.map((x,i)=>i===40?{...x,trialId:'wrong'}:x)},{samples:s.map((x,i)=>i===40?{...x,gravityG:[0,0,0]}:x)},{workingHand:'right'}])expect(proposeWristSegments({...opts(s),...patch}).status).toBe('unavailable');
 const rotated=proposeWristSegments(opts(trace(4)));expect(rotated.candidates).toEqual([]);
 const quiet=s.map(x=>({...x,userAccelerationG:[0,0,0]}));expect(proposeWristSegments(opts(quiet)).candidates).toEqual([]);
});

it('never calls equal chronological counts matches when one actual rep was missed and an unrelated motion was detected',()=>{
 const reference={trialId,quality:'independent-reference',clockMappingVerified:true,sourceId:'separate-instrument',reps:[{rep:1,startMs:300,endMs:1300},{rep:2,startMs:3100,endMs:3900}]};
 const boundary=(startMs,endMs)=>({startMs,endMs,quality:'candidate-boundaries-only'});
 const x={status:'candidate-boundaries',compareOnly:true,trialId,edgeUncertain:false,uncertainIntervals:0,candidates:[boundary(1500,2100),boundary(3100,3900)]};
 expect(compareSegmentBoundaries({candidate:x,reference})).toMatchObject({status:'unmatched',referenceCount:2,candidateCount:2,matched:1,missed:1,spurious:1,errors:[{rep:2,candidateIndex:1,startErrorMs:0,endErrorMs:0}],meanAbsoluteBoundaryErrorMs:0});
 expect(compareSegmentBoundaries({candidate:{...x,candidates:[]},reference})).toMatchObject({status:'unmatched',matched:0,missed:2,spurious:0,meanAbsoluteBoundaryErrorMs:null});
 expect(compareSegmentBoundaries({candidate:{...x,candidates:[]},reference:{...reference,reps:[]}})).toMatchObject({status:'no-events',matched:0,missed:0,spurious:0,meanAbsoluteBoundaryErrorMs:null});
 expect(compareSegmentBoundaries({candidate:x,reference:{...reference,reps:[]}})).toMatchObject({status:'unmatched',matched:0,missed:0,spurious:2,meanAbsoluteBoundaryErrorMs:null});
 expect(compareSegmentBoundaries({candidate:{...x,edgeUncertain:true},reference})).toMatchObject({status:'unscorable',matched:null,missed:null,spurious:null});
});
it('boundary association tests overlap and both errors, not just a shared instant',()=>{
 const reference={trialId,quality:'independent-reference',clockMappingVerified:true,sourceId:'separate-instrument',reps:[{rep:1,startMs:300,endMs:1300}]};
 const make=(startMs,endMs)=>({status:'candidate-boundaries',compareOnly:true,trialId,edgeUncertain:false,uncertainIntervals:0,candidates:[{startMs,endMs,quality:'candidate-boundaries-only'}]});
 for(const [s,e] of [[400,1600],[1250,1700],[50,550]])expect(compareSegmentBoundaries({candidate:make(s,e),reference})).toMatchObject({matched:0,missed:1,spurious:1});
 expect(compareSegmentBoundaries({candidate:make(400,1400),reference})).toMatchObject({matched:1,missed:0,spurious:0,meanAbsoluteBoundaryErrorMs:100});
});
