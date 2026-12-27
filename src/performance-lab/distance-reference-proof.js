// Isolated compare-only UWB measurement and cue reference contracts.
// A radial range is not a signed position, an accuracy guarantee, or a timer.
// No device control, speech/haptics, training completion or data writes occur.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const nonnegative=x=>finite(x)&&x>=0;
const positive=x=>finite(x)&&x>0;
const id=x=>typeof x==='string'&&x.trim().length>0;
const unavailable=reason=>({status:'unavailable',compareOnly:true,reason});
const radialProjection=(radius,offset)=>Math.sqrt(Math.max(0,radius*radius-offset*offset));

// Error budgets are explicit independent test inputs. Nearby Interaction does
// not supply these calibrated uncertainty bounds. A wrist/anchor perpendicular
// offset is measured geometry, not a generic two-metre subtraction.
export function projectApproachRange({distanceM,laneOffsetM,heightDifferenceM,rangeErrorM,
 perpendicularErrorM,anchorBeyondFinishM=0,referenceSide,quality}={}){
 if(referenceSide!=='before-finish'||quality!=='observed'||
   ![distanceM,laneOffsetM,heightDifferenceM,rangeErrorM,perpendicularErrorM,anchorBeyondFinishM].every(nonnegative)){
  return unavailable('missing-quality-or-independent-prefinish-geometry');
 }
 const offset=Math.hypot(laneOffsetM,heightDifferenceM);
 const radialLo=Math.max(0,distanceM-rangeErrorM),radialHi=distanceM+rangeErrorM;
 const offsetLo=Math.max(0,offset-perpendicularErrorM),offsetHi=offset+perpendicularErrorM;
 if(radialHi<offsetLo||distanceM<offset)return unavailable('inconsistent-range-and-geometry');
 const along=radialProjection(distanceM,offset);
 const alongLo=radialProjection(radialLo,offsetHi),alongHi=radialProjection(radialHi,offsetLo);
 // A protected anchor BEYOND the marked finish avoids the flattest
 // radial geometry at the end; tradeoff is increased required start range.
 // Independently verified before-finish side remains mandatory.
 if(alongHi<anchorBeyondFinishM)return unavailable('inconsistent-with-prefinish-mark');
 const estimateM=Math.max(0,along-anchorBeyondFinishM);
 const lowerM=Math.max(0,alongLo-anchorBeyondFinishM);
 const upperM=Math.max(0,alongHi-anchorBeyondFinishM);
 // Near the end, range is ill-conditioned and cannot resolve which side of
 // the anchor the runner occupies. Independent pre-finish evidence is required;
 // even with it this is only an estimate of distance remaining.
 return {status:'projected',compareOnly:true,estimateM,lowerM,upperM,
  uncertaintyM:Math.max(estimateM-lowerM,upperM-estimateM)};
}

// Throws are endpoint measurements. There is no walking-path accumulation;
// a measured first-impact mark and an origin at the actual throw reference are
// required. A residual ground-position allowance remains for antenna/case/
// alignment error, even if the watch hand is held close to the ground.
export function projectThrowRange({distanceM,heightDifferenceM,rangeErrorM,heightErrorM,endpointErrorM,
 origin,landing,quality,protocol}={}){
 if(origin!=='marked-front-foot'||landing!=='first-ground-impact'||quality!=='observed'||protocol!=='ground-straight-line'||
  ![distanceM,heightDifferenceM,rangeErrorM,heightErrorM,endpointErrorM].every(nonnegative)){
  return unavailable('invalid-throw-reference-or-protocol');
 }
 const p=projectApproachRange({distanceM,laneOffsetM:0,heightDifferenceM,rangeErrorM,
  perpendicularErrorM:heightErrorM,referenceSide:'before-finish',quality});
 if(p.status!=='projected')return p;
 return {...p,lowerM:Math.max(0,p.lowerM-endpointErrorM),upperM:p.upperM+endpointErrorM,
  uncertaintyM:Math.max(p.estimateM-Math.max(0,p.lowerM-endpointErrorM),p.upperM+endpointErrorM-p.estimateM)};
}

// A prespecified set of trial IDs prevents dropping bad or missing trials.
// The caller must supply actual independently measured reference values; an
// observed sensor reading or a synthetic trace is not a validated physical test.
export function scoreReferenceTrials({expectedIds,rows,kind,referenceKind}={}){
 const thresholds={throw:{maxErrorM:.3,minTrials:10},sprint:{maxErrorM:1,minTrials:3}};
 const gate=thresholds[kind];
 if(!gate||!['synthetic-fixture','physical-independent'].includes(referenceKind)||
  !Array.isArray(expectedIds)||!expectedIds.length||expectedIds.some(x=>!id(x))||
  new Set(expectedIds).size!==expectedIds.length||!Array.isArray(rows)){
  return unavailable('invalid-reference-trial-contract');
 }
 const allowed=new Set(expectedIds),map=new Map();
 for(const r of rows){
  if(!r||!allowed.has(r.id)||map.has(r.id))return unavailable('unexpected-or-duplicate-trial');
  map.set(r.id,r);
 }
 const results=expectedIds.map(trialId=>{
  const r=map.get(trialId);
  if(!r||r.quality!=='paired-reference'||!nonnegative(r.candidateM)||!nonnegative(r.referenceM)){
   return {id:trialId,status:'missing-or-invalid',errorM:null};
  }
  // For sprint cues these two values represent the independently established
  // target position and actual position at audible/haptic onset, respectively.
  const errorM=r.candidateM-r.referenceM;
  return {id:trialId,status:Math.abs(errorM)<=gate.maxErrorM+1e-9?'within-target':'outside-target',errorM};
 });
 const valid=results.filter(r=>r.errorM!==null);
 const maxAbsoluteErrorM=valid.length?Math.max(...valid.map(r=>Math.abs(r.errorM))):null;
 const meanAbsoluteErrorM=valid.length?valid.reduce((s,r)=>s+Math.abs(r.errorM),0)/valid.length:null;
 const meanSignedErrorM=valid.length?valid.reduce((s,r)=>s+r.errorM,0)/valid.length:null;
 const allWithinTarget=results.every(r=>r.status==='within-target');
 return {status:'scored',compareOnly:true,kind,referenceKind,attempts:expectedIds.length,
  validTrials:valid.length,missingOrInvalid:results.length-valid.length,coverage:valid.length/results.length,
  maxAbsoluteErrorM,meanAbsoluteErrorM,meanSignedErrorM,gateMaxErrorM:gate.maxErrorM,results,
  // Passing a synthetic fixture is not a real-world acceptance result. Even a
  // physical pilot meeting this target is not a release authorization.
  pilotTargetMet:expectedIds.length>=gate.minTrials&&allWithinTarget,
  physicalPilotTargetMet:referenceKind==='physical-independent'&&expectedIds.length>=gate.minTrials&&allWithinTarget};
}

// Replay candidate phase positions without speaking, assuming an independently
// marked straight course and independently verified pre-finish phase. Input is
// a receipt-time trace: NI does not promise instantaneous samples. We make no
// latency correction unless separate measured onset data is available to a
// later candidate. Do not claim the boundary event is exact or use this for
// live coaching. Any missing/gapped/reordered stream invalidates crossings
// until a *new* explicitly armed run, rather than inventing one across a gap.
export function replayApproachCrossings({buildM,sprintM,samples,geometry,maxGapMs,maxUncertaintyM,
 courseVerified,runId}={}){
 if(!positive(buildM)||!positive(sprintM)||!positive(maxGapMs)||!positive(maxUncertaintyM)||
  !courseVerified||!id(runId)||!Array.isArray(samples)||!samples.length||!geometry){
  return unavailable('invalid-course-or-trace');
 }
 const total=buildM+sprintM;
 const markers=[
  {id:'sprint',remainingM:sprintM},
  {id:'halfway',remainingM:sprintM/2},
  {id:'ease',remainingM:0}
 ];
 if(buildM>5)markers.push({id:'build-five',remainingM:total-5});
 if(buildM>10)markers.push({id:'build-ten',remainingM:total-10});
 markers.sort((a,b)=>b.remainingM-a.remainingM);
 let previous=null,lastAt=-Infinity,sequence=0,connection=null,broken=false;
 const results=new Map();
 let invalidSamples=0;
 for(const s of samples){
  const validIdentity=s&&s.runId===runId&&id(s.connectionId)&&Number.isSafeInteger(s.sequence)&&s.sequence>=1&&finite(s.receivedAtMs)&&s.receivedAtMs>lastAt;
  const badContinuity=previous&&(s?.connectionId!==connection||s?.sequence!==sequence+1||s.receivedAtMs-lastAt>maxGapMs);
  if(!validIdentity||badContinuity||s?.referenceSide!=='before-finish'){
   broken=true;invalidSamples++;previous=null;continue;
  }
  lastAt=s.receivedAtMs;sequence=s.sequence;connection=s.connectionId;
  const p=projectApproachRange({...geometry,distanceM:s.distanceM,referenceSide:s.referenceSide,quality:s.quality});
  if(p.status!=='projected'||p.uncertaintyM>maxUncertaintyM){
   broken=true;invalidSamples++;previous=null;continue;
  }
  if(broken){continue;}
  if(previous&&p.lowerM>previous.upperM){
   broken=true;invalidSamples++;previous=null;continue; // obvious reversal
  }
  if(previous){
   for(const m of markers){
    if(results.has(m.id))continue;
    // No inferred crossing if the previous estimate already passed the mark.
    if(previous.estimateM>=m.remainingM&&p.estimateM<=m.remainingM&&previous.estimateM>p.estimateM){
     const timely=Math.abs(p.estimateM-m.remainingM)+p.uncertaintyM<=maxUncertaintyM+1e-9;
     results.set(m.id,{id:m.id,targetRemainingM:m.remainingM,status:timely?'candidate-crossing':'late-or-uncertain',
      observedAtMs:s.receivedAtMs,estimatedRemainingM:p.estimateM,uncertaintyM:p.uncertaintyM});
    }
   }
  }
  previous=p;
 }
 const crossings=markers.map(m=>results.get(m.id)||{id:m.id,targetRemainingM:m.remainingM,status:'not-observed'});
 return {status:'replayed',compareOnly:true,runId,broken,invalidSamples,crossings,
  // Never turn a replay into training completion or measured sprint time.
  onsetValidationRequired:true};
}
