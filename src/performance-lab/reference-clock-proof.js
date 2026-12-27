// Compare-only clock alignment with explicit, independently observed marker
// brackets. Boot-relative Watch sensor time is NOT another device's clock.
// Fixed thresholds are engineering validation hypotheses, not device claims.
import {compareSegmentBoundaries} from './inertial-segmentation-proof.js';
const no=reason=>({status:'unscorable',compareOnly:true,reason});
export const CLOCK_MAP_HYPOTHESIS=Object.freeze({minimumMarkerSpanMs:1000,maxMarkerBracketMs:40,maxScaleDeviation:.002,maxMarkerErrorMs:20});
export function referenceClockMap({trialId,markers}={}){
 const h=CLOCK_MAP_HYPOTHESIS;
 if(typeof trialId!=='string'||!trialId||!Array.isArray(markers)||markers.length<2||markers.length>20)return no('missing-independent-markers');
 for(let i=0;i<markers.length;i++){
  const m=markers[i],p=markers[i-1];
  if(m?.trialId!==trialId||m.quality!=='independent-marker'||![m.referenceMs,m.watchBeforeMs,m.watchAfterMs].every(Number.isFinite)||m.watchBeforeMs<0||m.watchAfterMs<m.watchBeforeMs||m.watchAfterMs-m.watchBeforeMs>h.maxMarkerBracketMs||p&&(m.referenceMs<=p.referenceMs||m.watchBeforeMs<=p.watchAfterMs))return no('ambiguous-or-invalid-marker');
 }
 const first=markers[0],last=markers.at(-1),span=last.referenceMs-first.referenceMs;
 if(span<h.minimumMarkerSpanMs)return no('marker-span-too-short');
 const midpoint=m=>(m.watchBeforeMs+m.watchAfterMs)/2;
 const scale=(midpoint(last)-midpoint(first))/span,offset=midpoint(first)-scale*first.referenceMs;
 if(!Number.isFinite(scale)||Math.abs(scale-1)>h.maxScaleDeviation+1e-9)return no('clock-drift-exceeds-hypothesis');
 const map=m=>m*scale+offset;
 if(markers.some(m=>map(m.referenceMs)<m.watchBeforeMs-h.maxMarkerErrorMs||map(m.referenceMs)>m.watchAfterMs+h.maxMarkerErrorMs))return no('independent-marker-inconsistent');
 return {status:'candidate-clock-map',compareOnly:true,trialId,scale,offset,referenceFirstMs:first.referenceMs,referenceLastMs:last.referenceMs,maxMarkerBracketMs:Math.max(...markers.map(m=>m.watchAfterMs-m.watchBeforeMs)),markerCount:markers.length};
}
export function compareIndependentReferenceTrace({candidate,reference,markers}={}){
 const map=referenceClockMap({trialId:candidate?.trialId,markers});
 if(map.status!=='candidate-clock-map')return map;
 if(reference?.trialId!==map.trialId||reference.quality!=='independent-reference'||!Array.isArray(reference.reps)||reference.reps.some(r=>!Number.isFinite(r?.startMs)||!Number.isFinite(r?.endMs)||r.startMs<map.referenceFirstMs||r.endMs>map.referenceLastMs))return no('reference-not-bracketed');
 if(!Array.isArray(candidate?.candidates)||candidate.candidates.some(r=>r.startMs<map.referenceFirstMs*map.scale+map.offset||r.endMs>map.referenceLastMs*map.scale+map.offset))return no('candidate-not-bracketed');
 const result=compareSegmentBoundaries({candidate,reference:{...reference,clockMappingVerified:true,reps:reference.reps.map(r=>({...r,startMs:r.startMs*map.scale+map.offset,endMs:r.endMs*map.scale+map.offset}))}});
 return {...result,clockMap:map};
}
