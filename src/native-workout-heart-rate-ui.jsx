import React,{useEffect,useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {C,FS} from './ui.jsx';
import {readAutoWorkoutHR,ensureAutoWorkoutHR,hrTracePaths,metricsForWindow,saveAutomaticWorkoutHR,liveWorkoutBlockReadout,observeLinkedWorkoutHR} from './native-workout-heart-rate.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {SENSOR_DIARY_KEY,readSensorDiary} from './performance-lab/sensor-diary.js';
import {HeartRateNumbers,HeartRateChart,HeartRateFoot,sourceName,hrBox} from './workout-hr-readout.jsx';
import {workoutHeartRateWindow} from './workout-hr-history.js';
const available=()=>import.meta.env.MODE==='native'&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
export function useAutoWorkoutPreference(){
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{if(!available())return;let live=true;const storage=window.storage;const refresh=()=>readAutoWorkoutHR(storage).then(v=>{if(live)setEnabled(v.enabled);}).catch(()=>{if(live)setEnabled(false);});refresh();const off=storage?.subscribe?.(keys=>{if(keys.includes(SENSOR_SOURCE_PREFERENCE_KEY))refresh();});return()=>{live=false;off?.();};},[]);
 return enabled;
}
export function useAutoWorkoutHR(workoutId,active,allowFitness=true){
 const enabled=useAutoWorkoutPreference();
 useEffect(()=>{if(!active||!enabled||!available())return;let busy=false;const tick=()=>{if(busy||document.visibilityState==='hidden')return;busy=true;ensureAutoWorkoutHR(workoutId,{allowFitness}).catch(()=>{}).finally(()=>{busy=false;});};tick();const id=setInterval(tick,1500);return()=>clearInterval(id);},[active,enabled,workoutId,allowFitness]);
}
export function useMonitoredWorkoutHR(workoutId,eligible=true,live=true){
 const enabled=useAutoWorkoutPreference(),rows=useRows(eligible?workoutId:null),[state,setState]=useState(null);
 const current=state?.workoutId===workoutId?state:null;
 useEffect(()=>{if(!eligible||!workoutId||!available())return;let active=true,busy=false;
  const refresh=async()=>{if(busy||document.visibilityState==='hidden')return;busy=true;try{const info=await observeLinkedWorkoutHR(workoutId);if(active)setState(old=>({workoutId,actual:!!(info.owner||info.conflict)||(info.uncertain&&old?.workoutId===workoutId&&old.actual===true)}));}catch{if(active)setState(old=>old?.workoutId===workoutId?old:{workoutId,actual:false});}finally{busy=false;}};
  refresh();const interval=live?setInterval(refresh,2500):null;return()=>{active=false;if(interval)clearInterval(interval);};
 },[workoutId,eligible,live]);
 return !!(eligible&&available()&&(rows?.length||current?.actual||(live&&(enabled||current==null))));
}
function useRows(workoutId){
 const storage=globalThis.window?.storage,[snapshot,setSnapshot]=useState(null);
 const rows=snapshot?.workoutId===workoutId&&snapshot.storage===storage?snapshot.rows:null;
 useEffect(()=>{if(!available()||!workoutId)return;let live=true,revision=0;
  const refresh=async()=>{const n=++revision;setSnapshot({storage,workoutId,rows:null});
   try{const d=await readSensorDiary(storage);if(live&&n===revision)setSnapshot({storage,workoutId,rows:d.records.filter(r=>r.kind==='workout-heart-rate'&&r.workoutId===workoutId)});}
   catch{if(live&&n===revision)setSnapshot({storage,workoutId,rows:[]});}
  };
  refresh();const off=storage?.subscribe?.(keys=>{if(keys.includes(SENSOR_DIARY_KEY))refresh();});return()=>{live=false;revision++;off?.();};
 },[workoutId,storage]);return rows;
}
// How the numbers look is drawn by workout-hr-readout.jsx. What they are is decided here and in native-workout-heart-rate.js.
function Readout({metrics,what}){return <HeartRateNumbers metrics={metrics} what={what}/>;}
export function WorkoutHeartRateSummary({workoutId,startMs,endMs,blockId=null,monitored=false}){
 const rows=useRows(workoutId),enabled=useAutoWorkoutPreference(),[previewState,setPreviewState]=useState(null);
 const preview=previewState?.workoutId===workoutId&&previewState?.blockId===blockId?previewState.rows:[];
 const setPreview=rows=>setPreviewState({workoutId,blockId,rows});
 useEffect(()=>{if(!available()||(!enabled&&!monitored)||!blockId||rows?.length)return;setPreview([]);let live=true,busy=false;
  const refresh=()=>{if(busy)return;busy=true;liveWorkoutBlockReadout(workoutId,blockId).then(v=>{if(live)setPreview(v);}).catch(()=>{if(live)setPreview([]);}).finally(()=>{busy=false;});};
  refresh();const interval=setInterval(refresh,1500);return()=>{live=false;clearInterval(interval);};
 },[enabled,monitored,blockId,workoutId,rows?.length]);
 useEffect(()=>{if(!available()||blockId||!workoutId)return;
  let n=0;const retry=()=>{if(n++<4)saveAutomaticWorkoutHR(workoutId,{startMs,endMs,cleanupAbandonedScan:false}).catch(()=>{});};
  retry();const interval=setInterval(retry,3000);return()=>clearInterval(interval);
 },[blockId,workoutId,startMs,endMs]);
 if(!available()||(!enabled&&!monitored&&!rows?.length))return null;
 const records=rows||[];
 return <section aria-label={blockId?'Timed block heart rate':'Workout heart rate'} style={hrBox}>
 {!blockId&&<h3>Heart rate</h3>}
 {!records.length?(blockId&&preview.length?<>{preview.map((w,i)=><div key={i}><strong>{w.label} · {sourceName(w.sourceKind)}</strong><Readout metrics={w.metrics} what="timer"/><small style={{fontSize:FS.cap,color:C.ash}}>Recorded so far. Final readings save when you finish.</small></div>)}</>:<p>{blockId?'No heart rate for this block yet. It’s saved when this card’s timer runs to the end with a signal.':'No heart rate was recorded for this workout.'}</p>):records.map(r=>{
  const source=sourceName(r.sourceKind);
  const bounds=workoutHeartRateWindow(r,startMs,endMs);if(!bounds)return null;const a=bounds.startMs,b=bounds.endMs;
  const blockRows=(r.blockWindows||[]).filter(w=>!blockId||w.blockId===blockId);
  const m=metricsForWindow(r,a,b);
  return <div key={r.sessionId}><strong>{source}</strong>{!blockId&&<><Readout metrics={m} what="workout"/>{r.sourceKind==='apple-watch'&&r.transferComplete===false?<small style={{display:'block',fontSize:FS.cap,color:C.ash,marginTop:4}}>Partial Watch transfer. Only received observations are shown.</small>:null}{r.reason==='phone-relaunched'?<small style={{display:'block',fontSize:FS.cap,color:C.ash,marginTop:4}}>Partial recording recovered after app closure. Missing time was not reconstructed.</small>:null}
  {bounds.wholeWorkout?null:<small style={{display:'block',fontSize:FS.cap,color:C.ash,marginTop:4}}>This covers the recording only. The workout may have been longer.</small>}
  <HeartRateChart paths={hrTracePaths(r,a,b)} mean={m.mean} minutes={(b-a)/60000}/><HeartRateFoot/></>}
  {blockRows.map((w,i)=><div key={i} style={{marginTop:8}}><strong>{w.label} · whole timer, rests included</strong><Readout metrics={metricsForWindow(r,w.startMs,w.endMs)} what="timer"/></div>)}{blockId&&!blockRows.length?<p>No heart rate for this block. Its timer didn’t run to the end with a signal.</p>:null}</div>;
 })}
 </section>;
}
