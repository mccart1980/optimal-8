// Compare-only summary of observed, time-stamped session HR. This function is
// not wired to the training records or readiness. Source changes require a
// separate capture; no reading is manufactured for connection or sampling gaps.
import {performanceSourceSelection} from './sensor-source-choice.js';
const known=v=>typeof v==='string'&&v.trim().length>0;
const positive=v=>Number.isFinite(v)&&v>0;
const maxGapMs=5000;
const no=reason=>({status:'unavailable',compareOnly:true,reason});
export function summarizeSessionHeartRate({selection,deviceId,sessionStartMs,sessionEndMs,samples,confirmedMaxBpm=null}={}){
 let selected;
 try{selected=performanceSourceSelection(selection).heartRate;}catch{return no('invalid-selection');}
 if(selected==='none'||!known(deviceId)||!Number.isFinite(sessionStartMs)||!Number.isFinite(sessionEndMs)||sessionEndMs<=sessionStartMs||!Array.isArray(samples))return no('invalid-session-or-source');
 // Explicit maximum, never inferred from the recent observed peak.
 const max=positive(confirmedMaxBpm)?confirmedMaxBpm:null;
 const threshold=max===null?null:max*.9;
 const durationMs=sessionEndMs-sessionStartMs;
 let previous=null,observed=0,area=0,peak=null,high=0,low=0,transition=0;
 let lastTime=-Infinity,lastSequence=0,connectionId=null,seenConnections=new Set();
 for(const sample of samples){
  if(!sample||sample.sourceKind!==selected||sample.deviceId!==deviceId||!known(sample.connectionId)||!Number.isSafeInteger(sample.sequence)||sample.sequence<1||
    !Number.isFinite(sample.timestampMs)||sample.timestampMs<sessionStartMs||sample.timestampMs>sessionEndMs||sample.timestampMs<=lastTime)return no('wrong-source-or-invalid-clock');
  if(connectionId!==sample.connectionId){
   if(seenConnections.has(sample.connectionId))return no('reused-connection');
   seenConnections.add(sample.connectionId);connectionId=sample.connectionId;lastSequence=0;previous=null;
  }
  if(sample.sequence<=lastSequence)return no('duplicate-or-reordered-sample');
  const gap=lastSequence!==0&&sample.sequence!==lastSequence+1;
  lastSequence=sample.sequence;lastTime=sample.timestampMs;
  // Explicit missing / invalid quality breaks coverage, even if the next sample
  // is good. Leave unsupported contact reporting labelled in the caller.
  if(sample.quality!=='observed'||!positive(sample.bpm)){previous=null;continue;}
  peak=peak===null?sample.bpm:Math.max(peak,sample.bpm);
  if(previous&&!gap){
   const dt=sample.timestampMs-previous.timestampMs;
   if(dt<=maxGapMs){
    observed+=dt;
    // Endpoint average is a descriptive approximation only; never interpolate
    // a threshold crossing or extend beyond the actual pair of samples.
    area+=dt*(sample.bpm+previous.bpm)/2;
    if(threshold!==null){
     if(sample.bpm>=threshold&&previous.bpm>=threshold)high+=dt;
     else if(sample.bpm<threshold&&previous.bpm<threshold)low+=dt;
     else transition+=dt;
    }
   }
  }
  previous=sample;
 }
 return {status:'summarized',compareOnly:true,sourceKind:selected,sessionDurationMs:durationMs,
  sampledCoverageMs:observed,missingCoverageMs:durationMs-observed,
  meanSampledBpm:observed>0?area/observed:null,observedPeakBpm:peak,confirmedMaxBpm:max,
  thresholdBpm:threshold,observedAtOrAbove90Ms:threshold===null?null:high,
  observedBelow90Ms:threshold===null?null:low,uncertainTransitionMs:threshold===null?null:transition,
  zoneStatus:threshold===null?'no-confirmed-maximum':'sampled-coverage-only'};
}
