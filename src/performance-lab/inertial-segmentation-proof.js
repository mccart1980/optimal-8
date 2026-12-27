// Compare-only candidate segmentation. A quiet accelerometer/gyro does not
// establish zero velocity, bar position or a real lift. No output reaches
// workout logs, load rules or coaching. All numeric limits are preregistered
// engineering hypotheses to test against independent reference observations.
const valid3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const norm=v=>Math.hypot(...v);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unavailable=reason=>({status:'unavailable',compareOnly:true,reason,candidates:[]});
const G=9.80665;
export const WRIST_SEGMENT_HYPOTHESIS=Object.freeze({sampleGapMs:25,quietMinMs:120,quietAccelerationMps2:.25,quietRotationRadS:.20,activeAccelerationMps2:.60,minDurationMs:180,maxDurationMs:5000,maxTraceMs:20000,maxRotationRadS:3});
export function proposeWristSegments({samples,placement,workingHand,wrist,trialId}={}){
 const h=WRIST_SEGMENT_HYPOTHESIS;
 if(placement!=='watch-wrist'||!['left','right'].includes(wrist)||workingHand!==wrist||typeof trialId!=='string'||!trialId)return unavailable('placement-or-trial-unverified');
 if(!Array.isArray(samples)||samples.length<20||samples.length>2500)return unavailable('invalid-coverage');
 const data=[];
 for(const s of samples){
  if(s?.trialId!==trialId||!Number.isFinite(s.timestampMs)||s.timestampMs<0||!valid3(s.gravityG)||!valid3(s.userAccelerationG)||!valid3(s.rotationRadS)||norm(s.gravityG)<.85||norm(s.gravityG)>1.15||norm(s.userAccelerationG)>32||norm(s.rotationRadS)>100)return unavailable('invalid-sample');
  const prev=data.at(-1);if(prev&&(s.timestampMs<=prev.t||s.timestampMs-prev.t>h.sampleGapMs))return unavailable('missing-or-duplicate-samples');
  const a=-G*dot(s.userAccelerationG,s.gravityG)/norm(s.gravityG),rotation=norm(s.rotationRadS);
  data.push({t:s.timestampMs,a,rotation,quiet:norm(s.userAccelerationG)*G<=h.quietAccelerationMps2&&rotation<=h.quietRotationRadS});
 }
 if(data.at(-1).t-data[0].t>h.maxTraceMs)return unavailable('trace-too-long');
 // Only a quiet window offers a candidate boundary. It is not evidence
 // of zero velocity; a reference observer must establish that separately.
 const quiet=[];
 for(let i=0;i<data.length;){if(!data[i].quiet){i++;continue;}let j=i;while(j+1<data.length&&data[j+1].quiet)j++;
  if(data[j].t-data[i].t>=h.quietMinMs)quiet.push({start:i,end:j});
  i=j+1;
 }
 const candidates=[];let uncertainIntervals=0,downwardCandidates=0;
 for(let q=1;q<quiet.length;q++){
  const start=quiet[q-1].end,end=quiet[q].start,span=data.slice(start,end+1),duration=data[end].t-data[start].t;
  const pos=span.findIndex(x=>x.a>=h.activeAccelerationMps2),neg=span.findIndex(x=>x.a<=-h.activeAccelerationMps2);
  // Downward motion, one-sided motion, rocking, reversal and long mixed
  // intervals are withheld rather than split into invented reps.
  if(pos<0||neg<0||duration<h.minDurationMs||duration>h.maxDurationMs||span.some(x=>x.rotation>h.maxRotationRadS)){uncertainIntervals++;continue;}
  if(neg<pos){if(span.slice(pos+1).some(x=>x.a<=-h.activeAccelerationMps2))uncertainIntervals++;else downwardCandidates++;continue;}
  if(span.slice(neg+1).some(x=>x.a>=h.activeAccelerationMps2)){uncertainIntervals++;continue;}
  candidates.push({startSample:start,endSample:end,startMs:data[start].t,endMs:data[end].t,durationMs:duration,quality:'candidate-boundaries-only'});
 }
 const edgeUncertain=quiet.length===0||data.slice(0,quiet[0]?.start??data.length).some(x=>!x.quiet)||data.slice((quiet.at(-1)?.end??-1)+1).some(x=>!x.quiet);
 return {status:'candidate-boundaries',compareOnly:true,trialId,placement,candidates,uncertainIntervals,downwardCandidates,edgeUncertain,referenceRequired:true};
}
// Fixed engineering association gate, not a sensor accuracy specification.
// A temporal match is only eligible when the phases genuinely overlap and
// both boundaries are within the preregistered window. No count-only matching.
export const REFERENCE_ASSOCIATION_HYPOTHESIS=Object.freeze({maxBoundaryErrorMs:250,minOverlapFraction:.5});
export function compareSegmentBoundaries({candidate,reference}={}){
 const no=reason=>({status:'unavailable',compareOnly:true,reason});
 if(candidate?.status!=='candidate-boundaries'||!candidate.compareOnly||reference?.quality!=='independent-reference'||reference?.trialId!==candidate.trialId||reference.clockMappingVerified!==true||typeof reference.sourceId!=='string'||!reference.sourceId||reference.sourceId==='watch-wrist')return no('reference-unverified');
 const r=reference.reps,c=candidate.candidates;
 if(!Array.isArray(r)||!Array.isArray(c)||r.some((x,i)=>x?.rep!==i+1||!Number.isFinite(x.startMs)||!Number.isFinite(x.endMs)||x.startMs>=x.endMs||i&&x.startMs<r[i-1].endMs))return no('invalid-reference-reps');
 if(c.some((x,i)=>x?.quality!=='candidate-boundaries-only'||!Number.isFinite(x.startMs)||!Number.isFinite(x.endMs)||x.startMs>=x.endMs||i&&x.startMs<c[i-1].endMs))return no('invalid-candidate');
 const counts={referenceCount:r.length,candidateCount:c.length,edgeUncertain:!!candidate.edgeUncertain,uncertainIntervals:candidate.uncertainIntervals};
 // Uncertain intervals or truncated edges make the entire trial unscorable;
 // do not cherry-pick the clean-looking segments.
 if(candidate.edgeUncertain||candidate.uncertainIntervals!==0)return {status:'unscorable',compareOnly:true,...counts,matched:null,missed:null,spurious:null};
 const h=REFERENCE_ASSOCIATION_HYPOTHESIS,eligible=(a,b)=>{
  const intersection=Math.max(0,Math.min(a.endMs,b.endMs)-Math.max(a.startMs,b.startMs));
  const union=Math.max(a.endMs,b.endMs)-Math.min(a.startMs,b.startMs);
  return intersection/union>=h.minOverlapFraction&&Math.abs(a.startMs-b.startMs)<=h.maxBoundaryErrorMs&&Math.abs(a.endMs-b.endMs)<=h.maxBoundaryErrorMs;
 };
 const options=r.map(x=>c.map((y,j)=>eligible(x,y)?j:-1).filter(j=>j>=0)),reverse=c.map((y,j)=>options.map((xs,i)=>xs.includes(j)?i:-1).filter(i=>i>=0));
 if(options.some(xs=>xs.length>1)||reverse.some(xs=>xs.length>1))return {status:'unscorable',compareOnly:true,...counts,reason:'ambiguous-association',matched:null,missed:null,spurious:null};
 const pairs=options.flatMap((js,i)=>js.length===1?[{i,j:js[0]}]:[]);
 if(pairs.some((x,k)=>k&&x.j<=pairs[k-1].j))return {status:'unscorable',compareOnly:true,...counts,reason:'nonchronological-association',matched:null,missed:null,spurious:null};
 const errors=pairs.map(({i,j})=>({rep:i+1,candidateIndex:j,startErrorMs:c[j].startMs-r[i].startMs,endErrorMs:c[j].endMs-r[i].endMs}));
 const matched=pairs.length,missed=r.length-matched,spurious=c.length-matched;
 const mae=matched?errors.reduce((n,x)=>n+Math.abs(x.startErrorMs)+Math.abs(x.endErrorMs),0)/(2*matched):null;
 return {status:missed||spurious?'unmatched':matched?'paired-boundary-errors':'no-events',compareOnly:true,...counts,matched,missed,spurious,errors,meanAbsoluteBoundaryErrorMs:mae};
}
