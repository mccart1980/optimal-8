import React,{useRef,useState} from 'react';
import {Btn,Note,toast} from './ui.jsx';
import {BarSpeedValidation} from './bar-speed-validation.jsx';
import {isTestApp} from './beta-report.js';
import {Capacitor} from '@capacitor/core';
import {NativeHealthPanel} from './native-health.jsx';
import {NativeMorningApplePanel} from './native-morning-check.jsx';
import {applyMorningPair,manualMorningPresent} from './native-morning-observation.js';
import {NativeSensorSourceHub} from './native-sensor-source-hub.jsx';
import {StrapHeartRatePanel,SensorDiaryHistory,stopStrapWorkoutForRecord,prepareStrapProfileReplacement,clearStrapCapture} from './performance-lab/strap-heart-rate-panel.jsx';
import {WatchHeartRatePanel,WatchWristMotionPanel,stopWatchWorkoutForRecord,prepareWatchProfileReplacement,clearWatchCapture} from './native-watch-ui.jsx';
import {prepareWatchForStrap} from './native-watch.js';
import {SENSOR_DIARY_KEY,emptySensorDiaryJSON} from './performance-lab/sensor-diary.js';
import {SENSOR_SOURCE_PREFERENCE_KEY,emptySensorPreferenceJSON} from './native-sensor-source-preference.js';
import {replaceProfileWithSensorBoundary,retrySensorProfileCleanup} from './native-sensor-profile-boundary.js';
import {endAutoWorkoutStart,saveLinkedBarSpeed,saveAutomaticWorkoutHR,clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
import {PendingWorkoutHRRecovery} from './pending-workout-hr-recovery.jsx';
export const nativeSensorsAvailable=()=>import.meta.env.MODE==='native'&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
const prepareAll=async()=>{await Promise.all([prepareStrapProfileReplacement(),prepareWatchProfileReplacement()]);};
const clearAll=async()=>{await Promise.all([clearStrapCapture(),clearWatchCapture()]);clearAutoWorkoutMemory();};
const retryCleanup=()=>retrySensorProfileCleanup(clearAll);
export async function stopNativeSensorsForWorkout(workoutId,{completed=false,startMs=null,endMs=null}={}){
 if(!nativeSensorsAvailable()||!workoutId)return {stopped:true};
 await endAutoWorkoutStart(workoutId,{startMs,endMs});
 const results=await Promise.allSettled([stopStrapWorkoutForRecord(workoutId),completed===true?stopWatchWorkoutForRecord(workoutId,undefined,true):stopWatchWorkoutForRecord(workoutId)]);
 if(results.every(r=>r.status==='fulfilled')){try{const hr=await saveAutomaticWorkoutHR(workoutId,{startMs,endMs}),bar=await saveLinkedBarSpeed(workoutId);if(hr?.pendingBar||bar?.pendingBar){if(completed===true)toast('Bar-speed capture pending — check Measurements.','warn');return {stopped:true,pendingBar:true};}}catch{return {stopped:false};}}
 return {stopped:results.every(r=>r.status==='fulfilled')};
}
export async function replaceNativeProfileSensorRecords(values,commit){
 if(!nativeSensorsAvailable()){await commit(values);return {committed:true,cleanupFailed:false};}
 const diaryJSON=emptySensorDiaryJSON(),generation=JSON.parse(diaryJSON).generation;
 return replaceProfileWithSensorBoundary({prepare:prepareAll,newDiaryJSON:()=>diaryJSON,commit,clear:clearAll,diaryKey:SENSOR_DIARY_KEY,values:{...values,[SENSOR_SOURCE_PREFERENCE_KEY]:emptySensorPreferenceJSON(generation)}});
}
function WatchMorning(){return <NativeHealthPanel/>;}
function InlineAppleMorning(props){return <NativeMorningApplePanel {...props} beforeStart={prepareAll}/>;}
function StrapAdapter(props){return <StrapHeartRatePanel {...props} beforeStart={()=>prepareWatchForStrap()}/>;}
function WatchAdapter(props){return <WatchHeartRatePanel {...props} beforeStart={prepareStrapProfileReplacement}/>;}
const shared={prepareSource:prepareAll,strapPanel:StrapAdapter,retryCleanup};
export function NativeMorningCheck({day,record,onConfirm,equipmentMode}){
 const latest=useRef({day,record,onConfirm});latest.current={day,record,onConfirm};
 if(!nativeSensorsAvailable())return null;
 const blocked=manualMorningPresent(record);
 const confirm=pair=>{const x=latest.current;if(typeof x.onConfirm!=='function'||x.day!==day)throw Error('Morning check changed. Measure again.');return x.onConfirm(applyMorningPair(x.record,pair,x.day));};
 return <section aria-label="Measure heart rate and HRV here" style={{marginTop:12,minWidth:0,overflowWrap:'anywhere'}}>
  {blocked?<Note>Clear manual entries before saving a scan.</Note>:null}
  <PendingWorkoutHRRecovery/>
  <NativeSensorSourceHub key={day} {...shared} kind="morning" managedLinkedRecovery watchPanel={InlineAppleMorning} onMorningReading={confirm} morningDate={day} morningManualBlocked={blocked} initialMorningSource={equipmentMode==='monitor'?'chest-strap':equipmentMode==='apple'?'apple-watch':null}/>
 </section>;
}
export function NativeSensorSettings({testingExtra=null}){
 const [mode,setMode]=useState('morning');
 if(!nativeSensorsAvailable())return null;
 return <section aria-label="Wearable sensor settings">
  <div role="group" aria-label="Measurement type" style={{display:'grid',gridTemplateColumns:isTestApp()?'repeat(3,minmax(0,1fr))':'1fr 1fr',gap:8,margin:'12px 0'}}>
   <Btn fill={mode==='morning'} on={()=>setMode('morning')}>MORNING</Btn><Btn fill={mode==='workout'} on={()=>setMode('workout')}>WORKOUT</Btn>{isTestApp()?<Btn fill={mode==='bar'} on={()=>setMode('bar')}>BAR SPEED</Btn>:null}
  </div>
  {mode==='bar'&&isTestApp()?<BarSpeedValidation/>:mode==='morning'?<NativeSensorSourceHub key="morning" {...shared} kind="morning" watchPanel={WatchMorning} testingTools testingExtra={testingExtra}/>:<NativeSensorSourceHub key="workout" {...shared} kind="workout" watchPanel={WatchAdapter} motionPanel={WatchWristMotionPanel} testingTools testingExtra={testingExtra}/>}
  {mode!=='bar'?<SensorDiaryHistory/>:null}
 </section>;
}
export function NativeWorkoutSensors({workoutId,workoutPhase,exerciseId,setIndex}){
 if(!nativeSensorsAvailable()||!workoutId)return null;
 return <NativeSensorSourceHub {...shared} kind="workout" workoutId={workoutId} workoutPhase={workoutPhase} exerciseId={exerciseId} setIndex={setIndex} watchPanel={WatchAdapter} motionPanel={WatchWristMotionPanel} historyPanel={SensorDiaryHistory}/>;
}
export function NativeSensorProgress({workoutId=null}){return nativeSensorsAvailable()?<SensorDiaryHistory workoutId={workoutId}/>:null;}
