import {MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL,measurementMs} from './guided-strap-capture.js';
// Private local sensor diagnostics. Never used for training prescription or uploaded.
export const SENSOR_DIARY_KEY='o8-sensor-diagnostics-v1';
const fail=()=>{throw Error('Invalid or incomplete sensor reading.')};
const finite=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const nonempty=(v,max=300)=>typeof v==='string'&&v.trim()&&v.length<=max;
const generationOk=g=>g===null||!!nonempty(g,128);
const MAX_DURATION=14_405_000,MAX_TRACE=60_000,MAX_ROWS=500,MAX_JSON=8_000_000;
export const SENSOR_DIARY_MAX_GAP_MS=5000;
// A strap reports about once a second. Apple Watch reports a workout heart rate about every five seconds, so the strap's
// limit would call ordinary Watch readings gaps. Matches FighterWatchCapture.maxGapMs.
export const WATCH_DIARY_MAX_GAP_MS=12000;
export function freshSensorId(){
 if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
 const b=new Uint8Array(16);globalThis.crypto.getRandomValues(b);
 b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 const x=[...b].map(n=>n.toString(16).padStart(2,'0')).join('');
 return x.slice(0,8)+'-'+x.slice(8,12)+'-'+x.slice(12,16)+'-'+x.slice(16,20)+'-'+x.slice(20);
}
export const emptySensorDiaryJSON=()=>JSON.stringify({version:1,generation:freshSensorId(),records:[]});
const empty=()=>({version:1,generation:null,records:[]});
export function normalizeWorkoutReading(raw){
 if(!raw||raw.active!==false||!['chest-strap','apple-watch'].includes(raw.sourceKind)||!nonempty(raw.sessionId,128)||
 !(raw.workoutId==null||nonempty(raw.workoutId))||!generationOk(raw.profileGeneration)||!finite(raw.startedAt,1)||
 !finite(raw.elapsedMs,1,MAX_DURATION)||!nonempty(raw.reason,128)||!integer(raw.invalidCount)||!integer(raw.interruptions)||
 !Array.isArray(raw.trace)||raw.trace.length<1||raw.trace.length>MAX_TRACE||raw.observedCount!==raw.trace.length)fail();
 const timingBasis=raw.timingBasis??(raw.sourceKind==='chest-strap'?'receipt-monotonic':null);
 if(timingBasis!==(raw.sourceKind==='chest-strap'?'receipt-monotonic':'watch-measured'))fail();
 const max=raw.confirmedMaxBpm??null;if(max!==null&&!integer(max,40,250))fail();
 const maxGap=raw.sourceKind==='apple-watch'?WATCH_DIARY_MAX_GAP_MS:SENSOR_DIARY_MAX_GAP_MS;
 let covered=0,area=0,high=0,low=0,cross=0,peak=0,previous=null;
 const trace=raw.trace.map(t=>{
  if(!t||!finite(t.offsetMs,0,raw.elapsedMs)||!integer(t.bpm,1,250)||!integer(t.segment)||previous&&(t.offsetMs<=previous.offsetMs||t.segment<previous.segment))fail();
  const point={offsetMs:t.offsetMs,bpm:t.bpm,segment:t.segment};peak=Math.max(peak,t.bpm);
  if(previous&&point.segment===previous.segment){const dt=point.offsetMs-previous.offsetMs;if(dt<=maxGap){
   covered+=dt;area+=dt*(point.bpm+previous.bpm)/2;
   if(max!==null){const a=point.bpm>=max*.9,b=previous.bpm>=max*.9;if(a&&b)high+=dt;else if(!a&&!b)low+=dt;else cross+=dt;}
  }}
  previous=point;return point;
 });
 const watchTransfer=raw.sourceKind==='apple-watch'?raw.transferComplete:undefined;
 if(watchTransfer!=null&&typeof watchTransfer!=='boolean')fail();
 const missing=Math.max(0,raw.elapsedMs-covered),interrupted=watchTransfer===false||raw.reason!=='ended-by-athlete'||raw.interruptions>0||raw.invalidCount>0||covered/raw.elapsedMs<.8;
 return {kind:'workout-heart-rate',sessionId:raw.sessionId,workoutId:raw.workoutId??null,profileGeneration:raw.profileGeneration,sourceKind:raw.sourceKind,
 startedAt:raw.startedAt,elapsedMs:raw.elapsedMs,active:false,reason:raw.reason,observedCount:trace.length,invalidCount:raw.invalidCount,
 interruptions:raw.interruptions,interrupted,timingBasis,sampledCoverageMs:covered,missingCoverageMs:missing,observedPeakBpm:peak,
 meanSampledBpm:covered>0?area/covered:null,confirmedMaxBpm:max,thresholdBpm:max===null?null:max*.9,
 atOrAbove90Ms:max===null?null:high,below90Ms:max===null?null:low,uncertainTransitionMs:max===null?null:cross,quality:'unverified',displayOnly:true,trace,
 ...(typeof watchTransfer==='boolean'?{transferComplete:watchTransfer}:{}),
 ...(finite(raw.workoutStartMs,1)&&finite(raw.workoutEndMs,raw.workoutStartMs+1)&&raw.workoutEndMs-raw.workoutStartMs<=MAX_DURATION?{workoutStartMs:raw.workoutStartMs,workoutEndMs:raw.workoutEndMs}:{}),
 ...(Array.isArray(raw.blockWindows)?{blockWindows:(Array.isArray(raw.blockWindows)?raw.blockWindows:[]).slice(0,100).filter(b=>nonempty(b?.blockId,200)&&nonempty(b?.label,200)&&finite(b.startMs,1)&&finite(b.endMs,b.startMs+1)&&b.endMs-b.startMs<=MAX_DURATION).map(({blockId,label,startMs,endMs})=>({blockId,label,startMs,endMs}))}:{} )};
}
export function normalizeMorningReading(raw){
 const protocol=raw?.protocol??MORNING_REFERENCE_PROTOCOL,duration=measurementMs(protocol);
 if(![MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL].includes(protocol)||!raw||raw.phase!=='captured'||raw.quality!=='unvalidated'||!nonempty(raw.sessionId,128)||!generationOk(raw.profileGeneration)||
 !finite(raw.startedAt,1)||!finite(raw.recordElapsedMs,duration,duration+5000)||!finite(raw.observedMs,duration-3000,duration+8000)||
 Math.abs(raw.recordElapsedMs-raw.observedMs)>3000||!integer(raw.intervalCount,2,1800)||!finite(raw.rrRmssdMs,0,2250)||
 !finite(raw.restingBpm,24,240)||typeof raw.contactReported!=='boolean'||Math.abs(raw.restingBpm-60000*raw.intervalCount/raw.observedMs)>1e-6)fail();
 return {kind:'morning-strap',sessionId:raw.sessionId,profileGeneration:raw.profileGeneration,sourceKind:'chest-strap',
 startedAt:raw.startedAt,recordElapsedMs:raw.recordElapsedMs,observedMs:raw.observedMs,intervalCount:raw.intervalCount,
 rrRmssdMs:raw.rrRmssdMs,restingBpm:raw.restingBpm,contactReported:raw.contactReported,phase:'captured',
 protocol,quality:'unvalidated',displayOnly:true};
}
export function normalizeWristTrialReading(raw){
 if(!raw||raw.active!==false||raw.sourceKind!=='apple-watch'||!nonempty(raw.sessionId,128)||!(raw.workoutId==null||nonempty(raw.workoutId))||
 !generationOk(raw.profileGeneration)||!finite(raw.startedAt,1)||!nonempty(raw.reason,128)||!(raw.exerciseId==null||nonempty(raw.exerciseId))||
 !(raw.setIndex==null||integer(raw.setIndex,0,100))||(raw.exerciseId==null)!==(raw.setIndex==null)||(raw.exerciseId!=null&&raw.workoutId==null)||
 !Array.isArray(raw.motionTrials)||raw.motionTrials.length<1||raw.motionTrials.length>100)fail();
 const ids=new Set();
 const motionTrials=raw.motionTrials.map(t=>{
  if(!t||!nonempty(t.id,128)||ids.has(t.id)||!finite(t.measuredAt,raw.startedAt)||typeof t.accepted!=='boolean'||!nonempty(t.reason,300)||t.verified!==false||t.type!=='wrist-vertical-estimate')fail();
  ids.add(t.id);const keys=['meanMps','peakMps','travelM','durationS'];
  if(t.accepted){if(keys.some(k=>!finite(t[k],0,100))||t.meanMps>t.peakMps||t.durationS<=0||t.travelM<=0)fail();}
  else if(keys.some(k=>t[k]!=null))fail();
  return {id:t.id,measuredAt:t.measuredAt,accepted:t.accepted,reason:t.reason,type:'wrist-vertical-estimate',verified:false,
  meanMps:t.accepted?t.meanMps:null,peakMps:t.accepted?t.peakMps:null,travelM:t.accepted?t.travelM:null,durationS:t.accepted?t.durationS:null};
 });
 const accepted=motionTrials.filter(t=>t.accepted);
 return {kind:'wrist-motion-trial',sessionId:raw.sessionId,workoutId:raw.workoutId??null,exerciseId:raw.exerciseId??null,setIndex:raw.setIndex??null,
 profileGeneration:raw.profileGeneration,sourceKind:'apple-watch',startedAt:raw.startedAt,active:false,reason:raw.reason,quality:'unverified',displayOnly:true,
 acceptedTrials:accepted.length,rejectedTrials:motionTrials.length-accepted.length,
 meanAcceptedWristMps:accepted.length?accepted.reduce((s,t)=>s+t.meanMps,0)/accepted.length:null,
 peakAcceptedWristMps:accepted.length?Math.max(...accepted.map(t=>t.peakMps)):null,motionTrials};
}
const BAR_LIFTS=['squat','bench','tbdl','pp','tbjump','bthrow'];
// Preserve bounded capture-integrity metadata on save and subsequent reload.
// Older diagnostic records did not contain this optional object.
function normalizeMotionEvidence(e){
 if(e==null)return null;
 if(!e||typeof e!=='object'||Array.isArray(e)||!integer(e.sampleCount,0,60000)||!integer(e.movingSamples,0,e.sampleCount)||!finite(e.peakAcceleration,0,200)||
    (e.sourceComplete!=null&&typeof e.sourceComplete!=='boolean')||(e.sourceGapCount!=null&&!integer(e.sourceGapCount,0,1000))||
    (e.anchorLossCount!=null&&!integer(e.anchorLossCount,0,1000))||(e.sourceComplete===true&&e.sourceGapCount!==0))fail();
 return {sampleCount:e.sampleCount,movingSamples:e.movingSamples,peakAcceleration:e.peakAcceleration,
   ...(e.sourceComplete!=null?{sourceComplete:e.sourceComplete}:{}),...(e.sourceGapCount!=null?{sourceGapCount:e.sourceGapCount}:{}),...(e.anchorLossCount!=null?{anchorLossCount:e.anchorLossCount}:{})};
}
export function normalizeBarSpeedReading(raw){
 if(!raw||raw.active!==false||raw.sourceKind!=='apple-watch'||!nonempty(raw.sessionId,128)||!(raw.workoutId==null||nonempty(raw.workoutId))||
 !generationOk(raw.profileGeneration)||!finite(raw.startedAt,1)||!nonempty(raw.reason,128)||!Array.isArray(raw.barSets)||raw.barSets.length<1||raw.barSets.length>60)fail();
 const ids=new Set();
 const barSets=raw.barSets.map(s=>{
  if(!s||!nonempty(s.id,128)||ids.has(s.id)||!BAR_LIFTS.includes(s.lift)||!finite(s.startedAt,1)||!finite(s.endedAt,s.startedAt+1,s.startedAt+600_000)||!integer(s.lost,0,1000)||
  s.verified!==false||s.type!=='wrist-bar-speed'||!Array.isArray(s.reps)||s.reps.length>40)fail();
  ids.add(s.id);
  const reps=s.reps.map(r=>{
   if(!r||!finite(r.meanMps,0.001,8)||!finite(r.peakMps,r.meanMps,8)||!finite(r.travelM,0.001,2)||!finite(r.endS,0,600))fail();
   return {meanMps:r.meanMps,peakMps:r.peakMps,travelM:r.travelM,endS:r.endS};
  });
  const l=s.link,evidence=normalizeMotionEvidence(s.motionEvidence);
  if(s.complete===false||s.complete!=null&&typeof s.complete!=='boolean'||s.edited!=null&&typeof s.edited!=='boolean')fail();
  if(l!=null&&(!nonempty(l.id,128)||l.workoutId!==raw.workoutId||!nonempty(l.exerciseId,200)||!integer(l.setIndex,0,100)||!finite(l.loadKg,0,1000)||l.lift!==s.lift||!finite(l.requestedAt,1)||s.startedAt<l.requestedAt-2000||s.startedAt>l.requestedAt+120000||s.complete!==true))fail();
  return {id:s.id,lift:s.lift,startedAt:s.startedAt,endedAt:s.endedAt,lost:s.lost,verified:false,type:'wrist-bar-speed',reps,
    ...(s.complete!=null?{complete:s.complete}:{}),...(s.edited!=null?{edited:s.edited}:{}),...(evidence?{motionEvidence:evidence}:{}),...(l?{link:{id:l.id,workoutId:l.workoutId,exerciseId:l.exerciseId,setIndex:l.setIndex,loadKg:l.loadKg,lift:l.lift,requestedAt:l.requestedAt}}:{})};
 });
 return {kind:'bar-speed',sessionId:raw.sessionId,workoutId:raw.workoutId??null,profileGeneration:raw.profileGeneration,sourceKind:'apple-watch',
 startedAt:raw.startedAt,active:false,reason:raw.reason,quality:'unverified',displayOnly:true,barSets};
}
const normalize=r=>r?.kind==='bar-speed'?normalizeBarSpeedReading(r):r?.kind==='workout-heart-rate'?normalizeWorkoutReading(r):r?.kind==='morning-strap'?normalizeMorningReading(r):r?.kind==='wrist-motion-trial'?normalizeWristTrialReading(r):fail();
export function decodeSensorDiary(raw){
 if(raw==null)return empty();
 if(typeof raw!=='string'||raw.length>MAX_JSON)throw Error('Sensor diary is invalid.');
 const d=JSON.parse(raw);if(!d||d.version!==1||!generationOk(d.generation)||!Array.isArray(d.records)||d.records.length>MAX_ROWS)throw Error('Sensor diary is invalid.');
 const records=d.records.map(normalize),ids=new Set();
 for(const r of records){if(r.profileGeneration!==d.generation||ids.has(r.sessionId))throw Error('Sensor diary is invalid.');ids.add(r.sessionId);}
 return {version:1,generation:d.generation,records};
}
const native=s=>{if(!s||typeof s.get!=='function'||typeof s.compareAndSet!=='function')throw Error('Private sensor saving requires native storage.');return s;};
const load=async s=>{const raw=(await native(s).get(SENSOR_DIARY_KEY))?.value??null;return {raw,diary:decodeSensorDiary(raw)};};
export async function getSensorDiaryGeneration(storage=globalThis.window?.storage){return (await load(storage)).diary.generation;}
export async function readSensorDiary(storage=globalThis.window?.storage){return (await load(storage)).diary;}
// Same linked workout HR receipt may be retried after diary commit succeeds
// but native acknowledgement or the JS process is interrupted. Volatile
// workout metadata cannot turn the exact same observations into a conflict.
function sameLinkedHeartRateReceipt(a,b){
 if(a.kind!=='workout-heart-rate'||b.kind!=='workout-heart-rate'||!a.workoutId||a.workoutId!==b.workoutId||a.sessionId!==b.sessionId)return false;
 const legacyWatch=a.sourceKind==='apple-watch'&&b.sourceKind==='apple-watch'&&(a.transferComplete===undefined||b.transferComplete===undefined);
 const captureOnly=({workoutStartMs,workoutEndMs,blockWindows,...receipt})=>{if(legacyWatch){const {transferComplete,...rest}=receipt;return rest;}return receipt;};
 return JSON.stringify(captureOnly(a))===JSON.stringify(captureOnly(b));
}
async function saveRecord(normalized,storage){
 const s=native(storage);
 for(let attempt=0;attempt<3;attempt++){
 const {raw,diary}=await load(s);
 if(normalized.profileGeneration!==diary.generation)throw Error('Profile changed. This earlier reading cannot be saved here.');
 // Validate the exclusive linked owner inside the same compare-and-set
 // retry loop, including manual saves and concurrent source attempts.
 if(normalized.kind==='workout-heart-rate'&&normalized.workoutId&&diary.records.some(r=>r.kind==='workout-heart-rate'&&r.workoutId===normalized.workoutId&&r.sessionId!==normalized.sessionId))throw Error('A different heart-rate capture is already saved for this workout.');
 const existing=diary.records.find(r=>r.sessionId===normalized.sessionId);
 if(existing){
  if(JSON.stringify(existing)!==JSON.stringify(normalized)&&!sameLinkedHeartRateReceipt(existing,normalized))throw Error('A different reading already uses this capture ID.');
  // Preserve the first committed metadata, never overwrite it from a retry.
  return existing;
 }
 const next=JSON.stringify({...diary,records:[...diary.records,normalized]});
 if(diary.records.length>=MAX_ROWS||next.length>MAX_JSON)throw Error('Sensor diary is full. Export your readings and remove some before saving more.');
 try{await s.compareAndSet(SENSOR_DIARY_KEY,raw,next);return normalized;}catch(e){if(attempt===2)throw e;}
 }
}
export const saveWorkoutReading=async(raw,s=globalThis.window?.storage)=>saveRecord(normalizeWorkoutReading(raw),s);
export const saveMorningReading=async(raw,s=globalThis.window?.storage)=>saveRecord(normalizeMorningReading(raw),s);
export const saveWristTrialReading=async(raw,s=globalThis.window?.storage)=>saveRecord(normalizeWristTrialReading(raw),s);
export const saveBarSpeedReading=async(raw,s=globalThis.window?.storage)=>saveRecord(normalizeBarSpeedReading(raw),s);
export async function deleteSensorReading(sessionId,s=globalThis.window?.storage,expectedGeneration=undefined){const {raw,diary}=await load(s);if(expectedGeneration!==undefined&&diary.generation!==expectedGeneration)throw Error('Profile changed. This earlier reading cannot be removed here.');if(diary.records.some(r=>r.sessionId===sessionId))await s.compareAndSet(SENSOR_DIARY_KEY,raw,JSON.stringify({...diary,records:diary.records.filter(r=>r.sessionId!==sessionId)}));}
export async function exportSensorDiaryJSON(s=globalThis.window?.storage){const d=await readSensorDiary(s);return JSON.stringify({version:1,kind:'fighter-private-sensor-diagnostics',records:d.records.map(({profileGeneration,...r})=>r)},null,2);}
