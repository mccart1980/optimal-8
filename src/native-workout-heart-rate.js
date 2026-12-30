import {registerPlugin} from '@capacitor/core';
import {SENSOR_SOURCE_PREFERENCE_KEY,readSensorPreference,readWorkoutAutoPreference} from './native-sensor-source-preference.js';
import {getSensorDiaryGeneration,readSensorDiary,saveWorkoutReading} from './performance-lab/sensor-diary.js';
import {beginWatchCapture,saveWatchCapture,prepareWatchProfileReplacement} from './native-watch.js';
import {prepareStrapProfileReplacement} from './performance-lab/strap-heart-rate-panel.jsx';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
const strap=()=>registerPlugin('FighterHeartRate'), watch=()=>registerPlugin('FighterWatch');
const windows=new Map(), ended=new Set(), starting=new Map(), attempted=new Set(), saving=new Map(), actualStarts=new Map(), actualEnds=new Map();
export const readAutoWorkoutHR=async(storage=globalThis.window?.storage)=>{
 const raw=(await storage?.get(SENSOR_SOURCE_PREFERENCE_KEY))?.value??null;
 const source=readSensorPreference(raw).workout;
 return {enabled:readWorkoutAutoPreference(raw)&&source!=='none',source};
};
export async function ensureAutoWorkoutHR(workoutId,{storage=globalThis.window?.storage,strapBridge=strap(),watchBridge=watch()}={}){
 if(!workoutId||ended.has(workoutId)||sensorProfileReplacementPending()||starting.has(workoutId))return;
 const op=(async()=>{
  const {enabled,source}=await readAutoWorkoutHR(storage);
  if(!enabled||ended.has(workoutId))return;
  const diary=await readSensorDiary(storage);
  if(diary.records.some(r=>r.kind==='workout-heart-rate'&&r.workoutId===workoutId))return;
  if(source==='chest-strap'){
   const s=await strapBridge.status();
   if(s.workoutProof)return;
   if(s.phase!=='connected'){
    if(s.rememberedWorkoutDevice===true&&!attempted.has(workoutId)&&!s.selectedId&&!s.closing&&['idle','scan-finished','disconnected','connection-timeout','connection-failed'].includes(s.phase)){
     attempted.add(workoutId);await strapBridge.scan({rememberedWorkoutDevice:true});
    }
    return;
   }
   await prepareWatchProfileReplacement(watchBridge);
   await prepareStrapProfileReplacement(strapBridge);
   const generation=await getSensorDiaryGeneration(storage);
   const current=await readAutoWorkoutHR(storage);
   if(current.enabled&&current.source===source&&!ended.has(workoutId)&&!sensorProfileReplacementPending())await strapBridge.startWorkoutCapture({workoutId,profileGeneration:generation,rememberWorkoutDevice:true});
  }else{
   const s=await watchBridge.status();
   if(s.capture||s.storageFault||s.reachable!==true||attempted.has(workoutId))return;
   await prepareStrapProfileReplacement(strapBridge);
   const current=await readAutoWorkoutHR(storage);
   if(ended.has(workoutId)||!current.enabled||current.source!==source||sensorProfileReplacementPending())return;
   await beginWatchCapture({bridge:watchBridge,storage,mode:'heart-rate',workoutId,workoutPhase:'started',fitnessOptIn:false,replacementPending:sensorProfileReplacementPending});
   attempted.add(workoutId);
  }
 })();starting.set(workoutId,op);
 try{return await op;}finally{starting.delete(workoutId);}
}
export async function endAutoWorkoutStart(workoutId,bounds={}){if(Number.isFinite(bounds.startMs)&&!actualStarts.has(workoutId))actualStarts.set(workoutId,bounds.startMs);if(Number.isFinite(bounds.endMs)&&!actualEnds.has(workoutId))actualEnds.set(workoutId,bounds.endMs);ended.add(workoutId);await starting.get(workoutId)?.catch(()=>{});}
export function openHRBlock(meta,now=Date.now()){
 return meta?.workoutId&&meta.blockId?{...meta,startMs:now,monotonicStart:globalThis.performance?.now?.()}:null;
}
export function finishHRBlock(window,endMs=Date.now()){
 if(!window||!Number.isFinite(endMs)||endMs<=window.startMs||endMs-window.startMs>14_400_000)return;
 if(window.monotonicStart!=null&&Math.abs((Date.now()-window.startMs)-(performance.now()-window.monotonicStart))>2000&&Math.abs(Date.now()-endMs)<2000)return;
 const list=windows.get(window.workoutId)||[];
 windows.set(window.workoutId,[...list.slice(-99),{blockId:String(window.blockId).slice(0,200),label:String(window.label||window.blockId).slice(0,200),startMs:window.startMs,endMs}]);
}
export function hrWindowsFor(workoutId){return windows.get(workoutId)||[];}
export function markActualHRWorkoutStart(workoutId,startMs=Date.now()){if(workoutId&&!actualStarts.has(workoutId))actualStarts.set(workoutId,startMs);}
export function actualHRWorkoutStart(workoutId){return actualStarts.get(workoutId)??null;}
export function clearAutoWorkoutMemory(){windows.clear();ended.clear();attempted.clear();actualStarts.clear();actualEnds.clear();}
// Window samples are clipped conservatively: never use an outside observation or span a gap.
export function metricsForWindow(record,startMs,endMs){
 const trace=record.trace.filter(p=>record.startedAt+p.offsetMs>=startMs&&record.startedAt+p.offsetMs<=endMs);
 const maxGap=record.sourceKind==='apple-watch'?12000:5000;
 let covered=0,area=0,last=null;const peak=trace.length?trace.reduce((n,p)=>Math.max(n,p.bpm),0):null;
 for(const p of trace){if(last&&last.segment===p.segment&&p.offsetMs-last.offsetMs<=maxGap){const dt=p.offsetMs-last.offsetMs;covered+=dt;area+=dt*(p.bpm+last.bpm)/2;}last=p;}
 return {mean:covered>0?area/covered:null,peak,coverage:Math.min(1,covered/Math.max(1,endMs-startMs))};
}
export function hrTracePaths(record,startMs=record.startedAt,endMs=record.startedAt+record.elapsedMs){
 const maxGap=record.sourceKind==='apple-watch'?12000:5000;
 const groups=[];let last=null,points=[];
 for(const p of record.trace){const ts=record.startedAt+p.offsetMs;if(ts<startMs||ts>endMs)continue;
  if(last&&(p.segment!==last.segment||p.offsetMs-last.offsetMs>maxGap)){if(points.length)groups.push(points);points=[];}
  points.push({x:(ts-startMs)/Math.max(1,endMs-startMs)*300,y:120-p.bpm/250*115});last=p;
 }if(points.length)groups.push(points);
 return groups;
}
async function saveAutomaticWorkoutHRInner(workoutId,{storage=globalThis.window?.storage,strapBridge=strap(),watchBridge=watch(),startMs=null,endMs=null}={}){
 const p=await readAutoWorkoutHR(storage);if(!p.enabled)return;
 if(sensorProfileReplacementPending())throw Error('Record transfer in progress.');
 const meta={blockWindows:hrWindowsFor(workoutId),workoutStartMs:startMs??actualStarts.get(workoutId),workoutEndMs:endMs??actualEnds.get(workoutId)};
 if(p.source==='chest-strap'){
  const s=await strapBridge.status(),proof=s.workoutProof;
  if(!proof&&attempted.has(workoutId)){await strapBridge.close();return;}
  if(proof?.workoutId!==workoutId||proof.active!==false)return;
  if(proof.observedCount===0){await strapBridge.acknowledgeWorkout({sessionId:proof.sessionId});return;}
  if(proof.observedCount<1)return;
  const raw=await strapBridge.workoutResult();
  await saveWorkoutReading({...raw,...meta},storage);await strapBridge.acknowledgeWorkout({sessionId:raw.sessionId});
 } else{
  const s=await watchBridge.status();const c=s.capture;
  if(c?.workoutId!==workoutId||c.active!==false||!c.trace?.length)return;
  await saveWatchCapture({bridge:watchBridge,storage,sessionId:c.sessionId,replacementPending:sensorProfileReplacementPending,workoutMetadata:meta});
 }
}

export async function saveAutomaticWorkoutHR(workoutId,options={}){
 if(saving.has(workoutId))return saving.get(workoutId);
 const op=saveAutomaticWorkoutHRInner(workoutId,options);
 saving.set(workoutId,op);try{return await op;}finally{saving.delete(workoutId);}
}

export async function liveWorkoutBlockReadout(workoutId,blockId,{storage=globalThis.window?.storage,strapBridge=strap(),watchBridge=watch()}={}){
 const prefs=await readAutoWorkoutHR(storage);
 if(!prefs.enabled||sensorProfileReplacementPending())return [];
 const list=hrWindowsFor(workoutId).filter(w=>w.blockId===blockId).slice(-4);
 if(!list.length)return [];
 const out=[];
 for(const w of list){
  let r=null;
  if(prefs.source==='chest-strap'){
   try{r=await strapBridge.workoutTimerWindow({workoutId,startMs:w.startMs,endMs:w.endMs});}catch{continue;}
  }else{
   const s=await watchBridge.status();if(s.capture?.workoutId===workoutId&&s.capture.mode==='heart-rate')r=s.capture;
  }
  if(r?.sourceKind!==prefs.source||!Array.isArray(r.trace))continue;
  out.push({...w,sourceKind:prefs.source,metrics:metricsForWindow(r,w.startMs,w.endMs)});
 }
 return out;
}
