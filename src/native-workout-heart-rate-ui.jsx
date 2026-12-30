import React,{useEffect,useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {C,FS,RAD,SP} from './ui.jsx';
import {readAutoWorkoutHR,ensureAutoWorkoutHR,hrTracePaths,metricsForWindow,saveAutomaticWorkoutHR,liveWorkoutBlockReadout} from './native-workout-heart-rate.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {SENSOR_DIARY_KEY,readSensorDiary} from './performance-lab/sensor-diary.js';
const available=()=>import.meta.env.MODE==='native'&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
export function useAutoWorkoutPreference(){
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{if(!available())return;let live=true;const storage=window.storage;const refresh=()=>readAutoWorkoutHR(storage).then(v=>{if(live)setEnabled(v.enabled);}).catch(()=>{if(live)setEnabled(false);});refresh();const off=storage?.subscribe?.(keys=>{if(keys.includes(SENSOR_SOURCE_PREFERENCE_KEY))refresh();});return()=>{live=false;off?.();};},[]);
 return enabled;
}
export function useAutoWorkoutHR(workoutId,active){
 const enabled=useAutoWorkoutPreference();
 useEffect(()=>{if(!active||!enabled||!available())return;let busy=false;const tick=()=>{if(busy||document.visibilityState==='hidden')return;busy=true;ensureAutoWorkoutHR(workoutId).catch(()=>{}).finally(()=>{busy=false;});};tick();const id=setInterval(tick,1500);return()=>clearInterval(id);},[active,enabled,workoutId]);
}
const bpm=v=>v==null?'Not measured':Math.round(v)+' bpm';
function useRows(workoutId){
 const [rows,setRows]=useState(null);
 useEffect(()=>{if(!available())return;let live=true;const storage=window.storage;const refresh=()=>readSensorDiary(storage).then(d=>{if(live)setRows(d.records.filter(r=>r.kind==='workout-heart-rate'&&r.workoutId===workoutId));}).catch(()=>{if(live)setRows([]);});refresh();const off=storage?.subscribe?.(keys=>{if(keys.includes(SENSOR_DIARY_KEY))refresh();});return()=>{live=false;off?.();};},[workoutId]);return rows;
}
function Readout({metrics}){return <p>Sampled average: <strong>{bpm(metrics.mean)}</strong> · Observed peak: <strong>{bpm(metrics.peak)}</strong> · {Math.floor(metrics.coverage*100)}% sampled coverage{metrics.coverage<.8?' (partial)':''}</p>;}
export function WorkoutHeartRateSummary({workoutId,startMs,endMs,blockId=null}){
 const rows=useRows(workoutId),enabled=useAutoWorkoutPreference(),[preview,setPreview]=useState([]);
 useEffect(()=>{if(!available()||!enabled||!blockId||rows?.length)return;setPreview([]);let live=true,busy=false;
  const refresh=()=>{if(busy)return;busy=true;liveWorkoutBlockReadout(workoutId,blockId).then(v=>{if(live)setPreview(v);}).catch(()=>{if(live)setPreview([]);}).finally(()=>{busy=false;});};
  refresh();const interval=setInterval(refresh,1500);return()=>{live=false;clearInterval(interval);};
 },[enabled,blockId,workoutId,rows?.length]);
 useEffect(()=>{if(!available()||!enabled||blockId||rows?.length||!workoutId)return;
  let n=0;const retry=()=>{if(n++<4)saveAutomaticWorkoutHR(workoutId,{startMs,endMs}).catch(()=>{});};
  retry();const interval=setInterval(retry,3000);return()=>clearInterval(interval);
 },[enabled,blockId,workoutId,rows?.length,startMs,endMs]);
 if(!available()||(!enabled&&!rows?.length))return null;
 const records=rows||[];
 return <section aria-label={blockId?'Timed block heart rate':'Workout heart rate'} style={{margin:SP.x3+'px 0',padding:SP.x3,border:'1px solid '+C.ring,borderRadius:RAD.m}}>
 {!blockId&&<h3>WORKOUT HEART RATE</h3>}
 {!records.length?(blockId&&preview.length?<>{preview.map((w,i)=><div key={i}><strong>{w.label} · {w.sourceKind==='chest-strap'?'Chest strap':'Apple Watch'} · completed timer</strong><Readout metrics={w.metrics}/><small style={{fontSize:FS.cap}}>Automatically saved with the workout when ended.</small></div>)}</>:<p>No verified {blockId?'block':'workout'} readings yet. {blockId?'Complete the linked timer with usable sensor readings. If the timer is interrupted or no signal is detected, measurements are unavailable.':'Only received measurements are shown.'}</p>):records.map(r=>{
  const source=r.sourceKind==='chest-strap'?'Chest strap':'Apple Watch';
  const a=r.workoutStartMs??(Number.isFinite(startMs)?startMs:r.startedAt),b=r.workoutEndMs??(Number.isFinite(endMs)&&endMs>a?endMs:r.startedAt+r.elapsedMs);
  const blockRows=(r.blockWindows||[]).filter(w=>!blockId||w.blockId===blockId);
  const m=metricsForWindow(r,a,b);
  return <div key={r.sessionId}><strong>{source}</strong>{!blockId&&<><Readout metrics={m}/><small style={{fontSize:FS.cap}}>{r.workoutStartMs||Number.isFinite(startMs)?'Coverage against recorded session time.':'Coverage of capture only; workout may be longer.'} Gaps are blank. Peak means highest observed reading, not your physiological maximum.</small>
  <svg viewBox="0 0 300 128" width="100%" role="img" aria-label="Heart-rate time series; missing samples appear as breaks"><path d="M0 120H300" stroke={C.ring}/>{hrTracePaths(r,a,b).map((path,i)=>path.length===1?<circle key={i} cx={path[0].x} cy={path[0].y} r="2" fill={C.accent}/>:<polyline key={i} points={path.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={C.accent} strokeWidth="1.7"/>)}</svg><small style={{fontSize:FS.cap}}>Vertical scale 0–250 bpm · start → elapsed time → finish</small></>}
  {blockRows.map((w,i)=><div key={i}><strong>{w.label} · completed timer (includes recovery)</strong><Readout metrics={metricsForWindow(r,w.startMs,w.endMs)}/></div>)}{blockId&&!blockRows.length?<p>No verified completed timer window for this block.</p>:null}</div>;
 })}
 </section>;
}
