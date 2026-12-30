// No route, coordinates, workout, or profile identity enters this module.
// Values are temporary diagnostics; nothing here updates training advice.
export function knownDistance(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return null;
  const m = Number(s);
  return Number.isFinite(m) && m > 0 && m <= 10000 ? m : null;
}
export function diagnosticComparison(result, reference) {
  const known = knownDistance(reference);
  // Reject incomplete/forged bridge summaries; never present failed fixes as distance.
  if (!result || result.qualified !== true ||
      !Number.isFinite(result.straightLineM) || result.straightLineM < 100 ||
      !Number.isFinite(result.pathM) || result.pathM < result.straightLineM*0.98 || result.pathM > result.straightLineM*1.35 ||
      !Number.isFinite(result.elapsedSeconds) || result.elapsedSeconds <= 0 || result.elapsedSeconds > 1200 ||
      !Number.isFinite(result.coverage) || result.coverage < .85 || result.coverage > 1 ||
      !Number.isInteger(result.accepted) || result.accepted < 8 || result.gaps !== 0 ||
      !Number.isFinite(result.endpointRadiusSumM) || result.endpointRadiusSumM <= 0 || result.endpointRadiusSumM > 16) return null;
  return {straightLineM: result.straightLineM,pathM:result.pathM,
    referenceM:known, differenceM:known==null?null:result.straightLineM-known};
}
export function manualTrial(reference,elapsedMs=null) {
  const metres=knownDistance(reference);
  if(metres==null)return null;
  if(elapsedMs!==null&&(!Number.isFinite(elapsedMs)||elapsedMs<=0||elapsedMs>1200000))return null;
  return {source:'manually confirmed marked distance',metres,elapsedSeconds:elapsedMs==null?null:elapsedMs/1000};
}
export const locationTrialActive=phase=>['arming','ready','recording'].includes(phase);

// One foreground diagnostic owns the helper clock/location and its cues.
// It cannot start over a live lift guide, and ordinary workout timers can
// cancel it before they take speech ownership. No workout or profile data.
let distanceOwner=null;
export const distanceTrialBusy=()=>distanceOwner!==null;
export const ownsDistanceTrial=owner=>distanceOwner===owner;
export function claimDistanceTrial(owner){if(distanceOwner&&distanceOwner!==owner)return false;distanceOwner=owner;return true;}
export function releaseDistanceTrial(owner){if(distanceOwner===owner)distanceOwner=null;}
export function cancelActiveDistanceTrial(reason='Workout timer took priority. Start a fresh distance trial later.'){
 const owner=distanceOwner;if(owner){try{owner.cancel?.(reason);}finally{releaseDistanceTrial(owner);}}
}
