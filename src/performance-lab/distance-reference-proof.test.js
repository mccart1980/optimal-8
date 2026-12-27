import {describe,it,expect} from 'vitest';
import {projectApproachRange,projectThrowRange,scoreReferenceTrials,replayApproachCrossings} from './distance-reference-proof.js';

const geometry={laneOffsetM:2,heightDifferenceM:1,rangeErrorM:.05,perpendicularErrorM:.02};
const range=remaining=>Math.hypot(remaining,geometry.laneOffsetM,geometry.heightDifferenceM);
const raw={...geometry,distanceM:range(20),referenceSide:'before-finish',quality:'observed'};
describe('compare-only UWB geometry',()=>{
 it('projects radial range with both height and lane offset; no linear distance subtraction',()=>{
  const p=projectApproachRange(raw);
  expect(p.status).toBe('projected');
  expect(p.estimateM).toBeCloseTo(20);
  expect(p.lowerM).toBeLessThan(20);expect(p.upperM).toBeGreaterThan(20);
  expect(p.compareOnly).toBe(true);
 });
 it('rejects unknown sides, missing quality, impossible slant range and uncalibrated error',()=>{
  for(const patch of [{referenceSide:'after-finish'},{referenceSide:null},{quality:'stale'},{distanceM:1},{rangeErrorM:null}]){
   expect(projectApproachRange({...raw,...patch}).status).toBe('unavailable');
  }
 });
 it('reports the growing endpoint uncertainty instead of asserting precise ground distance at the finish',()=>{
  const p=projectApproachRange({...raw,distanceM:range(0)});
  expect(p.estimateM).toBeCloseTo(0);expect(p.lowerM).toBe(0);
  expect(p.upperM).toBeGreaterThan(.3);
  expect(p.uncertaintyM).toBeGreaterThan(projectApproachRange(raw).uncertaintyM);
 });
 it('uses actual first-impact versus walking path and leaves endpoint allowance',()=>{
  const a={distanceM:Math.hypot(8,.1),heightDifferenceM:.1,rangeErrorM:.05,heightErrorM:.01,endpointErrorM:.04,origin:'marked-front-foot',landing:'first-ground-impact',quality:'observed',protocol:'ground-straight-line'};
  expect(projectThrowRange(a).estimateM).toBeCloseTo(8);
  expect(projectThrowRange(a).lowerM).toBeLessThan(7.93);
  for(const v of [{origin:'unknown'},{landing:'ball-resting-place'},{protocol:'walking-path'},{endpointErrorM:null}]){
   expect(projectThrowRange({...a,...v}).status).toBe('unavailable');
  }
 });
});
const ids=Array.from({length:10},(_,i)=>'throw-'+i);
const rows=ids.map(id=>({id,candidateM:8.1,referenceM:8,quality:'paired-reference'}));
describe('reference pilot coverage',()=>{
 it('distinguishes synthetic result from physical acceptance and computes paired errors',()=>{
  const r=scoreReferenceTrials({expectedIds:ids,rows,kind:'throw',referenceKind:'synthetic-fixture'});
  expect(r).toMatchObject({attempts:10,validTrials:10,coverage:1,pilotTargetMet:true,physicalPilotTargetMet:false});
  expect(r.meanAbsoluteErrorM).toBeCloseTo(.1);
 });
 it('reports missing, invalid and outlying trials rather than cherry-picking',()=>{
  const changed=[...rows.slice(1,-1),{...rows.at(-1),candidateM:8.4}];
  const r=scoreReferenceTrials({expectedIds:ids,rows:changed,kind:'throw',referenceKind:'physical-independent'});
  expect(r).toMatchObject({attempts:10,validTrials:9,coverage:.9,missingOrInvalid:1,pilotTargetMet:false,physicalPilotTargetMet:false});
  expect(r.maxAbsoluteErrorM).toBeCloseTo(.4);
  expect(scoreReferenceTrials({expectedIds:ids,rows:[...rows,rows[0]],kind:'throw',referenceKind:'physical-independent'}).status).toBe('unavailable');
 });
 it('requires independent actual cue position at onset; an omitted cue fails pilot',()=>{
  const expectedIds=['sprint','halfway','ease'];
  const s=expectedIds.map((id,i)=>({id,candidateM:i*10+.4,referenceM:i*10,quality:'paired-reference'}));
  expect(scoreReferenceTrials({expectedIds,rows:s,kind:'sprint',referenceKind:'physical-independent'})).toMatchObject({pilotTargetMet:true,physicalPilotTargetMet:true});
  expect(scoreReferenceTrials({expectedIds,rows:s.slice(1),kind:'sprint',referenceKind:'physical-independent'})).toMatchObject({pilotTargetMet:false,missingOrInvalid:1});
 });
});
const sample=(remaining,i,overrides={})=>({runId:'replay-1',connectionId:'uwb-session',sequence:i+1,receivedAtMs:100+i*100,distanceM:range(remaining),referenceSide:'before-finish',quality:'observed',...overrides});
const params=samples=>({buildM:15,sprintM:20,samples,geometry,maxGapMs:180,maxUncertaintyM:1,courseVerified:true,runId:'replay-1'});
describe('candidate approach phase replay, no speech or training writes',()=>{
 it('forms programme-derived approach, start, halfway and ease candidate crossings only once',()=>{
  const remaining=Array.from({length:71},(_,i)=>35-i*.5);
  const r=replayApproachCrossings(params(remaining.map((n,i)=>sample(n,i))));
  expect(r.crossings.map(x=>x.id)).toEqual(['build-five','build-ten','sprint','halfway','ease']);
  expect(r.crossings.slice(0,4).map(x=>x.status)).toEqual(Array(4).fill('candidate-crossing'));
  expect(r.onsetValidationRequired).toBe(true);
  expect(r).not.toHaveProperty('complete');
  expect(r).not.toHaveProperty('sprintTime');
 });
 it('does not fabricate a late start after the stream begins inside its sprint phase',()=>{
  const r=replayApproachCrossings(params([sample(19,0),sample(11,1),sample(9,2)]));
  expect(r.crossings.find(x=>x.id==='sprint').status).toBe('not-observed');
 });
 it('invalidates run after stale samples, reconnect, sequence gaps, ambiguous endpoint or reversal',()=>{
  for(const bad of [
   sample(20,2,{receivedAtMs:900}),
   sample(20,2,{connectionId:'new'}),
   sample(20,2,{sequence:9}),
   sample(20,2,{quality:'lost'}),
   sample(20,2,{referenceSide:'unknown'}),
   sample(27,2)
  ]){
   const r=replayApproachCrossings(params([sample(23,0),sample(22,1),bad,sample(19,3),sample(10,4)]));
   expect(r.broken).toBe(true);
   expect(r.crossings.find(x=>x.id==='sprint').status).toBe('not-observed');
  }
 });
 it('a late crossing is never presented as timely or compensated by arbitrary latency',()=>{
  const r=replayApproachCrossings(params([sample(21,0),sample(18,1)]));
  expect(r.crossings.find(x=>x.id==='sprint').status).toBe('late-or-uncertain');
 });
});

it('geometry-only A/B: anchor safely three metres beyond the finish improves end uncertainty, but needs more acquisition range',()=>{
 const g={laneOffsetM:2,heightDifferenceM:1,rangeErrorM:.2,perpendicularErrorM:0,referenceSide:'before-finish',quality:'observed'};
 const level=projectApproachRange({...g,distanceM:Math.hypot(2,1),anchorBeyondFinishM:0});
 const beyond=projectApproachRange({...g,distanceM:Math.hypot(2,1,3),anchorBeyondFinishM:3});
 expect(level.estimateM).toBeCloseTo(0);expect(level.uncertaintyM).toBeGreaterThan(.9);
 expect(beyond.estimateM).toBeCloseTo(0);expect(beyond.uncertaintyM).toBeLessThan(.27);
 const approach=projectApproachRange({...g,distanceM:Math.hypot(2,1,38),anchorBeyondFinishM:3});
 expect(approach.estimateM).toBeCloseTo(35);
 expect(projectApproachRange({...g,distanceM:Math.hypot(2,1,1),anchorBeyondFinishM:3}).status).toBe('unavailable');
});
