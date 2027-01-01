import {Capacitor,registerPlugin} from '@capacitor/core';
import {SENSOR_SOURCE_PREFERENCE_KEY,readSensorPreference,readWorkoutAutoPreference,readWorkoutFitnessPreference} from './native-sensor-source-preference.js';
import {getSensorDiaryGeneration,readSensorDiary,saveWorkoutReading} from './performance-lab/sensor-diary.js';
import {beginWatchCapture,saveWatchCapture,prepareWatchForStrap,unresolvedLinkedWrist,unresolvedLinkedBar} from './native-watch.js';
import {withHeartRateStart} from './native-hr-start-lock.js';
import {prepareStrapProfileReplacement} from './performance-lab/strap-heart-rate-panel.jsx';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
import {metricsForWindow} from './workout-hr-history.js';
export {metricsForWindow} from './workout-hr-history.js';
const strap=()=>registerPlugin('FighterHeartRate'), watch=()=>registerPlugin('FighterWatch');
const windows=new Map(), ended=new Set(), starting=new Map(), attempted=new Set(), strapTries=new Map(), recorded=new Set(), saving=new Map(), actualStarts=new Map(), actualEnds=new Map(), windowChecks=new Map();
// A strap often goes on after START is pressed. Look for it again now and then, not once and never more.
export const STRAP_RETRY_MS=45_000;
const pauseFor=ms=>new Promise(done=>setTimeout(done,ms));
export const readAutoWorkoutHR=async(storage=globalThis.window?.storage)=>{
 const raw=(await storage?.get(SENSOR_SOURCE_PREFERENCE_KEY))?.value??null;
 const source=readSensorPreference(raw).workout;
 return {enabled:readWorkoutAutoPreference(raw)&&source!=='none',source,fitnessOptIn:source==='apple-watch'&&readWorkoutFitnessPreference(raw)};
};
export async function ensureAutoWorkoutHR(workoutId,{storage=globalThis.window?.storage,strapBridge=strap(),watchBridge=watch(),allowFitness=true}={}){
 if(!workoutId||ended.has(workoutId)||sensorProfileReplacementPending()||starting.has(workoutId))return;
 const op=withHeartRateStart(async()=>{
  const {enabled,source}=await readAutoWorkoutHR(storage);
  if(!enabled||ended.has(workoutId)||sensorProfileReplacementPending())return;
  if(recorded.has(workoutId))return;
  // Read the diary only when about to act, not on every look: it holds every saved trace.
  const already=async()=>{if((await readSensorDiary(storage)).records.some(r=>r.kind==='workout-heart-rate'&&r.workoutId===workoutId))recorded.add(workoutId);return recorded.has(workoutId);};
  if(source==='chest-strap'){
   const s=await strapBridge.status();
   if(s.workoutProof||s.checkpointFault)return;
   if(s.phase!=='connected'){
    if(s.rememberedWorkoutDevice===true&&Date.now()-(strapTries.get(workoutId)??-STRAP_RETRY_MS)>=STRAP_RETRY_MS&&!s.selectedId&&!s.closing&&['idle','scan-finished','disconnected','connection-timeout','connection-failed'].includes(s.phase)){
     if(await already())return;
     attempted.add(workoutId);strapTries.set(workoutId,Date.now());await strapBridge.scan({rememberedWorkoutDevice:true});
    }
    return;
   }
   if(await already())return;
   await prepareWatchForStrap(watchBridge);
   await prepareStrapProfileReplacement(strapBridge);
   const generation=await getSensorDiaryGeneration(storage);
   const current=await readAutoWorkoutHR(storage);
   if(current.enabled&&current.source===source&&!ended.has(workoutId)&&!sensorProfileReplacementPending())await strapBridge.startWorkoutCapture({workoutId,profileGeneration:generation,rememberWorkoutDevice:true});
  }else{
   const s=await watchBridge.status();
   if(s.capture||s.storageFault||s.reachable!==true||attempted.has(workoutId)||await already())return;
   await prepareStrapProfileReplacement(strapBridge);
   const current=await readAutoWorkoutHR(storage);
   if(ended.has(workoutId)||!current.enabled||current.source!==source||sensorProfileReplacementPending())return;
   await beginWatchCapture({bridge:watchBridge,storage,mode:'heart-rate',workoutId,workoutPhase:'started',fitnessOptIn:allowFitness&&current.fitnessOptIn===true&&s.fitnessAvailable===true,replacementPending:sensorProfileReplacementPending,stillAllowed:async()=>{const latest=await readAutoWorkoutHR(storage);return latest.enabled&&latest.source===source&&latest.fitnessOptIn===current.fitnessOptIn&&!ended.has(workoutId)&&!sensorProfileReplacementPending();}});
   attempted.add(workoutId);
  }
 });starting.set(workoutId,op);
 try{return await op;}finally{starting.delete(workoutId);}
}
export async function endAutoWorkoutStart(workoutId,bounds={}){if(Number.isFinite(bounds.startMs)&&!actualStarts.has(workoutId))actualStarts.set(workoutId,bounds.startMs);if(Number.isFinite(bounds.endMs)&&!actualEnds.has(workoutId))actualEnds.set(workoutId,bounds.endMs);ended.add(workoutId);await starting.get(workoutId)?.catch(()=>{});}
const nativeClock=()=>registerPlugin('FighterHeartRate').clockAnchor();
const nativeClockAvailable=()=>import.meta.env.MODE==='native'&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
export function validSuspendedHRClock(start,end,startMs,endMs){
 return Number.isFinite(start?.wallMs)&&Number.isFinite(start?.continuousMs)&&Number.isFinite(end?.wallMs)&&Number.isFinite(end?.continuousMs)
  && Math.abs(start.wallMs-startMs)<=2000 && end.wallMs>=endMs-2000 && end.continuousMs>=start.continuousMs
  && Math.abs((end.wallMs-start.wallMs)-(end.continuousMs-start.continuousMs))<=2000;
}
export function openHRBlock(meta,now=Date.now()){
 if(!meta?.workoutId||!meta.blockId)return null;
 const native=nativeClockAvailable();
 return {...meta,startMs:now,monotonicStart:globalThis.performance?.now?.(),native,...(native?{clockAnchor:Promise.resolve().then(nativeClock).catch(()=>null)}:{})};
}
export function finishHRBlock(window,endMs=Date.now()){
 if(!window||!Number.isFinite(endMs)||endMs<=window.startMs||endMs-window.startMs>14_400_000)return;
 // The page's own clock stops while the phone sleeps, so it can only vouch for a timer that stayed on screen.
 if(!window.away&&window.monotonicStart!=null&&Math.abs((Date.now()-window.startMs)-(performance.now()-window.monotonicStart))>2000&&Math.abs(Date.now()-endMs)<2000)return;
 const add=()=>{const list=windows.get(window.workoutId)||[];
  windows.set(window.workoutId,[...list.slice(-99),{blockId:String(window.blockId).slice(0,200),label:String(window.label||window.blockId).slice(0,200),startMs:window.startMs,endMs}]);};
 // Suspending can pause WebKit's clock, so compare the native continuous clock instead.
 // No trusted anchor or a changed wall clock => this block remains unavailable.
 if(window.away&&window.native){
  if(!window.clockAnchor)return;
  const checks=windowChecks.get(window.workoutId)||new Set();windowChecks.set(window.workoutId,checks);
  const check=Promise.all([window.clockAnchor,Promise.resolve().then(nativeClock)]).then(([start,end])=>{if(validSuspendedHRClock(start,end,window.startMs,endMs)&&windowChecks.get(window.workoutId)===checks)add();}).catch(()=>{}).finally(()=>checks.delete(check));
  checks.add(check);return check;
 }
 add();
}
// Coming back to a running timer. The timer runs on the time of day, so a locked phone did not interrupt it and the strap or
// Watch kept recording: the window stands. One that ran out while away ends when the timer did. A paused one is dropped.
export function returnHRBlock(window,recovered,endMs){
 if(!window||!recovered)return null;
 if(recovered.run)return {...window,away:true};
 if(recovered.done&&Number.isFinite(endMs)&&endMs<=Date.now())finishHRBlock({...window,away:true},endMs);
 return null;
}
export function hrWindowsFor(workoutId){return windows.get(workoutId)||[];}
export function markActualHRWorkoutStart(workoutId,startMs=Date.now()){if(workoutId&&!actualStarts.has(workoutId))actualStarts.set(workoutId,startMs);}
export function actualHRWorkoutStart(workoutId){return actualStarts.get(workoutId)??null;}
export function clearAutoWorkoutMemory(){windows.clear();ended.clear();attempted.clear();strapTries.clear();recorded.clear();actualStarts.clear();actualEnds.clear();windowChecks.clear();}
// Window samples are clipped conservatively: never use an outside observation or span a gap.
export function hrTracePaths(record,startMs=record.startedAt,endMs=record.startedAt+record.elapsedMs){
 const maxGap=record.sourceKind==='apple-watch'?12000:5000;
 const groups=[];let last=null,points=[];
 for(const p of record.trace){const ts=record.startedAt+p.offsetMs;if(ts<startMs||ts>endMs)continue;
  if(last&&(p.segment!==last.segment||p.offsetMs-last.offsetMs>maxGap)){if(points.length)groups.push(points);points=[];}
  points.push({x:(ts-startMs)/Math.max(1,endMs-startMs)*300,y:120-p.bpm/250*115});last=p;
 }if(points.length)groups.push(points);
 return groups;
}
// A silent link is not proof of delivery. The companion must acknowledge the inactive
// command and all generated sequence IDs must have arrived. Keep anything else pending.
async function settledHeartRateWatchCapture(watchBridge,workoutId,pause){
 const mine=s=>{const c=s?.capture;return !s?.storageFault&&c&&c.workoutId===workoutId&&c.mode==='heart-rate'&&c.active===false?c:null;};
 let s=await watchBridge.status(),c=mine(s);
 if(c&&!c.transferComplete&&s.reachable===true&&typeof watchBridge.retryTransfer==='function'){
  try{await watchBridge.retryTransfer({sessionId:c.sessionId});}catch{}
 }
 for(let i=0;c&&i<12&&c.transferComplete!==true;i++){await pause(1000);s=await watchBridge.status();c=mine(s);}
 return c?.transferComplete===true?c:null;
}
// The linked wrist-only capture uses the same versioned final packet receipt as HR.
// Silence is never completion: keep a stopped capture pending, allowing H10 beside it.
async function settledLinkedWristCapture(watchBridge,workoutId,sessionId,generation,pause){
 const mine=s=>{const c=s?.capture;return !s?.storageFault&&c?.mode==='wrist-motion'&&c.workoutId===workoutId&&c.sessionId===sessionId&&c.profileGeneration===generation&&c.active===false?c:null;};
 let state=await watchBridge.status(),c=mine(state);
 if(c&&c.transferComplete!==true&&state.reachable===true&&typeof watchBridge.retryTransfer==='function'){
  try{await watchBridge.retryTransfer({sessionId:c.sessionId});}catch{}
 }
 for(let i=0;c&&i<12&&c.transferComplete!==true;i++){await pause(1000);state=await watchBridge.status();c=mine(state);}
 return {capture:c?.transferComplete===true?c:null,pending:!!c&&c.transferComplete!==true};
}
// Bar speed recorded beside the strap, or with no heart rate at all, belongs to the same workout.
// Only exact acknowledged complete sets save automatically. An unfinished request, interrupted set,
// older companion with no receipt, or delayed transfer stays pending for explicit recovery.
export async function saveLinkedBarSpeed(workoutId,{storage=globalThis.window?.storage,watchBridge=watch(),pause=pauseFor}={}){
 if(!storage||!workoutId||sensorProfileReplacementPending())return;
 const state=await watchBridge.status(),now=state?.capture;
 if(state?.storageFault||now?.workoutId!==workoutId||now.mode!=='wrist-motion'||now.active!==false||typeof now.sessionId!=='string'||!now.sessionId)return;
 const settled=await settledLinkedWristCapture(watchBridge,workoutId,now.sessionId,now.profileGeneration,pause),c=settled.capture;
 if(sensorProfileReplacementPending())return;
 if(!c)return settled.pending?{pendingBar:true}:undefined;
 if(unresolvedLinkedWrist(c))return {pendingBar:true};
 if(!c.barSets?.length&&!c.motionTrials?.length){await watchBridge.discardSession({sessionId:c.sessionId,requireTransferComplete:true});return {pendingBar:false};}
 await saveWatchCapture({bridge:watchBridge,storage,sessionId:c.sessionId,replacementPending:sensorProfileReplacementPending,requireTransferComplete:true});
 return {pendingBar:false};
}
const RECEIVED_WATCH_APPROVAL=Symbol('explicit received-only Watch save');
async function saveAutomaticWorkoutHRInner(workoutId,{storage=globalThis.window?.storage,strapBridge=strap(),watchBridge=watch(),startMs=null,endMs=null,pause=pauseFor,cleanupAbandonedScan=true,expectedCapture=null,partialApproval=null}={}){
 if(!storage||!workoutId)return;
 const explicitPartial=partialApproval===RECEIVED_WATCH_APPROVAL&&expectedCapture?.sourceKind==='apple-watch';
 if(partialApproval!==null&&!explicitPartial)throw Error('Received-only save requires the exact stopped Watch capture.');
 if(sensorProfileReplacementPending())throw Error('Record transfer in progress.');
 const p=await readAutoWorkoutHR(storage);
 // The preference only decides whether to START future capture. An actual
 // stopped linked recording must not be lost because a setting changed.
 // Inspect both existing capture owners; never start or switch a device here.
 const probes=await Promise.allSettled([Promise.resolve().then(()=>strapBridge?.status?.()),Promise.resolve().then(()=>watchBridge?.status?.())]);
 const s=probes[0].status==='fulfilled'?probes[0].value:null,w=probes[1].status==='fulfilled'?probes[1].value:null;
 const proof=s?.workoutProof?.workoutId===workoutId?s.workoutProof:null;
 const watchCapture=w?.capture?.workoutId===workoutId&&w.capture.mode==='heart-rate'?w.capture:null;
 if(expectedCapture&&(probes.some(p=>p.status!=='fulfilled')||!s||!w||(expectedCapture.sourceKind==='chest-strap'?w.storageFault:s.checkpointFault)))throw Error('Both sensor states must be available before resolving the previous workout. Try again.');
 if(expectedCapture){const current=expectedCapture.sourceKind==='chest-strap'?proof:expectedCapture.sourceKind==='apple-watch'?watchCapture:null;
  if(!current||current.sessionId!==expectedCapture.sessionId||current.active!==false)throw Error('The pending workout capture changed. Check it again.');
 }
 if(proof&&watchCapture)throw Error('Two heart-rate captures match this workout. Keep both pending and check their source.');
 if(!proof&&!watchCapture){
  // Clean up an abandoned automatic strap scan only, never another active capture.
  if(cleanupAbandonedScan&&!s?.workoutProof&&s&&(strapTries.has(workoutId)||p.source==='chest-strap'&&attempted.has(workoutId)))await strapBridge.close?.();
  const prior=p.source==='chest-strap'?probes[0]:p.source==='apple-watch'?probes[1]:null;
  if(p.enabled&&prior?.status==='rejected')throw prior.reason;
  return;
 }
 if(sensorProfileReplacementPending())throw Error('Record transfer in progress.');
 const owner=proof?'chest-strap':'apple-watch',capture=proof||watchCapture;
 if(capture.active!==false)return;
 if(watchCapture&&w?.storageFault)throw Error('Watch capture storage unavailable.');
 // A duplicate/ambiguous owner is not a second workout. Leave the
 // pending capture intact rather than overwriting a saved record.
 const diary=await readSensorDiary(storage);
 if(capture.profileGeneration!==diary.generation)throw Error('Profile changed. The previous capture stays pending.');
 const existing=diary.records.filter(r=>r.kind==='workout-heart-rate'&&r.workoutId===workoutId);
 if(existing.some(r=>r.sourceKind!==owner||r.sessionId!==capture.sessionId))throw Error('A different heart-rate capture is already saved for this workout.');
 await Promise.allSettled([...(windowChecks.get(workoutId)||[])]);
 if(sensorProfileReplacementPending())throw Error('Record transfer in progress.');
 const meta={blockWindows:hrWindowsFor(workoutId),workoutStartMs:startMs??actualStarts.get(workoutId),workoutEndMs:endMs??actualEnds.get(workoutId)};
 if(proof){
  if(proof.observedCount===0){
   if(existing.length)throw Error('A nonempty heart-rate capture is already saved. The pending capture changed.');
   const raw=await strapBridge.workoutResult();
   if(raw?.sessionId!==proof.sessionId||raw.workoutId!==workoutId||raw.active!==false||raw.sourceKind!=='chest-strap'||raw.profileGeneration!==diary.generation||raw.observedCount!==0||!Array.isArray(raw.trace)||raw.trace.length||sensorProfileReplacementPending())throw Error('The empty strap capture changed. No reading was cleared.');
   await strapBridge.acknowledgeWorkout({sessionId:proof.sessionId});return;
  }
  if(!Number.isInteger(proof.observedCount)||proof.observedCount<1)return;
  const raw=await strapBridge.workoutResult();
  if(raw?.workoutId!==workoutId||raw.sessionId!==proof.sessionId||raw.active!==false||raw.sourceKind!=='chest-strap')throw Error('Chest strap capture changed. No reading was cleared.');
  if(sensorProfileReplacementPending())throw Error('Record transfer in progress.');
  await saveWorkoutReading({...raw,...meta},storage);await strapBridge.acknowledgeWorkout({sessionId:raw.sessionId});
 } else{
  const c=explicitPartial?watchCapture:await settledHeartRateWatchCapture(watchBridge,workoutId,pause);
  if(!c)return unresolvedLinkedBar(watchCapture)?{pendingBar:true}:undefined;
  if(c.sessionId!==watchCapture.sessionId||c.profileGeneration!==diary.generation)throw Error('Watch capture changed. No reading was cleared.');
  if(sensorProfileReplacementPending())throw Error('Record transfer in progress.');
  if(explicitPartial&&c.fitnessFinishRequested===true&&c.transferAcknowledged!==true)throw Error('Wait for the Watch to acknowledge the pending Fitness finish.');
  // A complete HR packet fence remains useful even if a bar attempt is ambiguous. Keep the exact
  // capture (unsealed) and save its confirmed HR independently. The athlete can review/explicitly
  // close the remaining bar diagnostics without sacrificing the heart-rate record.
  if(!explicitPartial&&unresolvedLinkedBar(c)){
   if(c.trace?.length)await saveWorkoutReading({...c,...meta},storage);
   return {pendingBar:true};
  }
  // Only a proven terminal, complete zero-packet capture may be cleared automatically.
  if(!c.trace?.length&&!c.motionTrials?.length&&!c.barSets?.length){
   if(explicitPartial)throw Error('No received observations to save.');
   if(existing.length)throw Error('A nonempty heart-rate capture is already saved. The pending capture changed.');
   await watchBridge.discardSession({sessionId:c.sessionId,requireTransferComplete:true});return;
  }
  await saveWatchCapture({bridge:watchBridge,storage,sessionId:c.sessionId,replacementPending:sensorProfileReplacementPending,workoutMetadata:meta,requireTransferComplete:!explicitPartial||c.transferComplete===true});
 }
}

export async function saveAutomaticWorkoutHR(workoutId,options={}){
 const previous=saving.get(workoutId);
 if(previous){
  // A summary may have observed the capture still running just before an
  // authoritative end. Joining that read-only attempt must not skip the
  // newly stopped receipt. Recheck after it settles; summary-only polling
  // can still coalesce without spawning extra saves.
  if(options.cleanupAbandonedScan===false&&!options.expectedCapture)return previous;
  try{await previous;}catch{}
  if(saving.get(workoutId)===previous)saving.delete(workoutId);
  return saveAutomaticWorkoutHR(workoutId,options);
 }
 const op=saveAutomaticWorkoutHRInner(workoutId,options);
 saving.set(workoutId,op);try{return await op;}finally{saving.delete(workoutId);}
}

// Explicit athlete choice only: save received observations, with transfer
// completeness retained in the diary. The automatic path remains strict.
export async function saveReceivedWatchWorkout(workoutId,{confirmed=false,sessionId,...options}={}){
 if(confirmed!==true||typeof sessionId!=='string'||!sessionId)throw Error('Confirm the exact received-only Watch save first.');
 return saveAutomaticWorkoutHR(workoutId,{...options,cleanupAbandonedScan:false,expectedCapture:{sourceKind:'apple-watch',sessionId},partialApproval:RECEIVED_WATCH_APPROVAL});
}
// Read-only actual linked owner. Preferences govern future starts only.
// A missing/failed opposite sensor state is not proof that no conflict exists.
export async function observeLinkedWorkoutHR(workoutId,{strapBridge=strap(),watchBridge=watch()}={}){
 if(!workoutId||sensorProfileReplacementPending())return {owner:null,conflict:false,uncertain:true,s:null,w:null};
 const [sp,wp]=await Promise.allSettled([Promise.resolve().then(()=>strapBridge?.status?.()),Promise.resolve().then(()=>watchBridge?.status?.())]);
 const s=sp.status==='fulfilled'&&sp.value&&typeof sp.value==='object'?sp.value:null;
 const w=wp.status==='fulfilled'&&wp.value&&typeof wp.value==='object'?wp.value:null;
 const proof=s?.workoutProof?.workoutId===workoutId?s.workoutProof:null;
 const capture=w?.capture?.workoutId===workoutId&&w.capture.mode==='heart-rate'?w.capture:null;
 const conflict=!!(proof&&capture);
 const owner=conflict?null:proof?{sourceKind:'chest-strap',capture:proof}:capture?{sourceKind:'apple-watch',capture}:null;
 return {owner,conflict,uncertain:!s||!w||w.storageFault===true||(s.checkpointFault===true&&!s.workoutProof)||sensorProfileReplacementPending(),s,w};
}
export async function liveWorkoutBlockReadout(workoutId,blockId,{storage=globalThis.window?.storage,strapBridge=strap(),watchBridge=watch()}={}){
 if(sensorProfileReplacementPending())return [];
 const list=hrWindowsFor(workoutId).filter(w=>w.blockId===blockId).slice(-4);
 if(!list.length)return [];
 const state=await observeLinkedWorkoutHR(workoutId,{strapBridge,watchBridge}),owner=state.owner;
 if(!owner||state.conflict||state.uncertain)return [];
 const out=[];
 for(const w of list){
  let r=null;
  if(owner.sourceKind==='chest-strap'){
   try{r=await strapBridge.workoutTimerWindow({workoutId,startMs:w.startMs,endMs:w.endMs});}catch{continue;}
   if(r?.sessionId!==owner.capture.sessionId||r.workoutId!==workoutId||r.profileGeneration!==owner.capture.profileGeneration)continue;
  }else r=owner.capture;
  if(sensorProfileReplacementPending()||r?.sourceKind!==owner.sourceKind||!Array.isArray(r.trace))continue;
  out.push({...w,sourceKind:owner.sourceKind,metrics:metricsForWindow(r,w.startMs,w.endMs)});
 }
 return out;
}
