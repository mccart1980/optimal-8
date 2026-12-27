import {it,expect} from 'vitest';
import {referenceClockMap,compareIndependentReferenceTrace} from './reference-clock-proof.js';
const trialId='synthetic-clock-trial';
const marker=(referenceMs,watchBeforeMs,watchAfterMs)=>({trialId,quality:'independent-marker',referenceMs,watchBeforeMs,watchAfterMs});
const markers=[marker(1000,4990,5010),marker(3000,6990,7010),marker(6000,9990,10010)];
const candidate={status:'candidate-boundaries',compareOnly:true,trialId,edgeUncertain:false,uncertainIntervals:0,candidates:[{startMs:6000,endMs:7000,quality:'candidate-boundaries-only'}]};
const reference={trialId,quality:'independent-reference',sourceId:'bar-instrument',reps:[{rep:1,startMs:2000,endMs:3000}]};
it('aligns different boot-relative clocks only from bracketed independent markers, not by fitting the repetitions',()=>{
 expect(referenceClockMap({trialId,markers})).toMatchObject({status:'candidate-clock-map',offset:4000,scale:1,markerCount:3,maxMarkerBracketMs:20});
 expect(compareIndependentReferenceTrace({candidate,reference,markers})).toMatchObject({status:'paired-boundary-errors',matched:1,missed:0,spurious:0,meanAbsoluteBoundaryErrorMs:0});
 expect(compareIndependentReferenceTrace({candidate,reference:{...reference,reps:[{rep:1,startMs:500,endMs:1500}]},markers})).toMatchObject({status:'unscorable',reason:'reference-not-bracketed'});
});
it('withholds missing, wide, stale, reordered, drifted, or inconsistent timing markers',()=>{
 for(const changed of [[],[markers[0]], [markers[0],marker(6000,9900,10100)], [markers[0],{...markers[1],trialId:'foreign'},markers[2]], [markers[2],markers[0]], [markers[0],marker(6000,10050,10070)],[markers[0],marker(3000,7050,7070),markers[2]]])expect(referenceClockMap({trialId,markers:changed}).status).toBe('unscorable');
 expect(compareIndependentReferenceTrace({candidate:{...candidate,candidates:[{...candidate.candidates[0],startMs:4500}]},reference,markers})).toMatchObject({status:'unscorable',reason:'candidate-not-bracketed'});
});
