import React,{useEffect,useState} from 'react';
import {C,FS,RAD,SP} from './ui.jsx';
import {SENSOR_SOURCE_PREFERENCE_KEY,readSensorPreference,selectNativeSensorSource,readWorkoutAutoPreference,setWorkoutAutoPreference} from './native-sensor-source-preference.js';
import {sensorProfileReplacementPending,sensorProfileCleanupRequired} from './native-sensor-profile-boundary.js';
const group={display:'grid',gap:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x3,fontSize:FS.body};
const control={width:'100%',minHeight:48,boxSizing:'border-box',font:'inherit',background:C.raise,color:C.chalk,border:'1px solid '+C.ring,borderRadius:RAD.s,padding:SP.x2};
const labels={none:'No wearable','chest-strap':'Chest strap','apple-watch':'Apple Watch'};
export function NativeSensorSourceHub({kind='workout',workoutId=null,workoutPhase='unstarted',exerciseId=null,setIndex=null,storage=globalThis.window?.storage,prepareSource,strapPanel:Strap,watchPanel:Watch,motionPanel:Motion,historyPanel:History,retryCleanup,onMorningReading,morningDate,morningManualBlocked=false,initialMorningSource=null,managedLinkedRecovery=false,testingTools=false,testingExtra=null}){
 const [prefs,setPrefs]=useState(null),[automatic,setAutomatic]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[showMotion,setShowMotion]=useState(false),[changeMorningSource,setChangeMorningSource]=useState(false);
 useEffect(()=>{let mounted=true;const refresh=async()=>{try{const raw=(await storage?.get(SENSOR_SOURCE_PREFERENCE_KEY))?.value??null;if(mounted){setAutomatic(readWorkoutAutoPreference(raw));if(raw==null&&kind==='morning'&&onMorningReading&&['chest-strap','apple-watch'].includes(initialMorningSource)){try{const chosen=await selectNativeSensorSource({storage,kind,source:initialMorningSource,prepare:prepareSource});if(mounted)setPrefs(chosen);}catch{if(mounted){setPrefs(readSensorPreference(raw));setMessage('Could not restore the default source. Choose it here to try again.');}}}else setPrefs(readSensorPreference(raw));}}catch{if(mounted){setPrefs(null);setMessage('Could not read your sensor preference. No device has been selected.');}}};refresh();const unsub=storage?.subscribe?.(keys=>{if(keys.includes(SENSOR_SOURCE_PREFERENCE_KEY))refresh();});return()=>{mounted=false;unsub?.();};},[storage]);
 const active=prefs?.[kind]??'none',blocked=sensorProfileReplacementPending();
 const change=async source=>{if(busy)return;setBusy(true);setMessage('');try{setPrefs(await selectNativeSensorSource({storage,kind,source,prepare:prepareSource}));setShowMotion(false);setChangeMorningSource(false);}catch(e){setMessage(e?.message||'Could not change sensor source.');}finally{setBusy(false);}};
 const inline=kind==='morning'&&!!onMorningReading;
 const adapterProps={mode:kind,workoutId,workoutPhase,exerciseId,setIndex,replacementPending:sensorProfileReplacementPending,storage,onMorningReading,morningDate,morningManualBlocked,managedLinkedRecovery,automaticWorkoutHR:automatic};
 if(inline)return <section aria-label="Morning sensor measurements" style={{display:'grid',gap:8}}>
  {blocked?<p role="status">A record transfer is in progress. Try again shortly.</p>:null}
  {!prefs?<p role="status">Loading saved source…</p>:null}
  {!blocked&&prefs&&active==='chest-strap'&&Strap?<Strap {...adapterProps}/>:null}
  {!blocked&&prefs&&active==='apple-watch'&&Watch?<Watch {...adapterProps}/>:null}
  {!blocked&&prefs&&active==='none'?<p role="status">Choose a source to start a scan, or enter numbers manually.</p>:null}
  <label style={{fontSize:14,color:C.ash}}>Source<select aria-label="Morning measurement source" style={{...control,display:'block',fontSize:16}} value={active} disabled={!prefs||busy||blocked} onChange={e=>change(e.target.value)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{k==='apple-watch'?'Apple Watch / Apple Health':v}</option>)}</select></label>
  {sensorProfileCleanupRequired()&&retryCleanup?<button type="button" style={control} disabled={busy} onClick={async()=>{setBusy(true);try{setMessage(await retryCleanup()?'Sensor connection reset.':'Reset failed. Try again.');}finally{setBusy(false);}}}>RESET SENSOR CONNECTIONS</button>:null}
  {message?<p role="alert">{message}</p>:null}
 </section>;
 const diagnostics=<>
  {!blocked&&prefs&&active==='chest-strap'&&Strap?<Strap {...adapterProps}/>:null}
  {!blocked&&prefs&&active==='apple-watch'&&Watch?<Watch {...adapterProps}/>:null}
  {!blocked&&prefs&&active!=='none'&&!(active==='chest-strap'?Strap:Watch)?<p role="status">This connection is unavailable in this build. No measurements have been recorded.</p>:null}
  {kind==='workout'&&workoutId&&workoutPhase!=='started'?<p>Only the started workout can begin a new sensor capture. Saved and pending results remain available.</p>:null}
  {kind==='workout'&&!blocked&&prefs&&Motion?<><button type="button" style={control} aria-expanded={showMotion} onClick={()=>setShowMotion(v=>!v)}>{showMotion?'HIDE BAR SPEED':active==='apple-watch'?'RECOVER BAR-SPEED CAPTURE':'BAR SPEED ON THE WATCH'}</button>{showMotion?<Motion {...adapterProps} recoveryOnly={active==='apple-watch'}/>:null}</>:null}
  {kind==='workout'&&!blocked&&active==='apple-watch'&&Motion?<p style={{margin:0}}>Bar speed works in this same recording. Once it is running, pick the lift on the Watch and start the set.</p>:null}
 </>;
 return <section aria-label={kind==='morning'?'Morning sensor measurements':'Workout sensor measurements'} style={group}>
  <h3 style={{margin:0}}>{kind==='morning'?'Morning heart rate and HRV':'Workout monitoring'}</h3>
  <p style={{margin:0}}>Choose one source. Readings don't change training advice yet. The app won't switch devices automatically.</p>
  {((kind==='morning'&&onMorningReading)||(kind==='workout'&&workoutId&&automatic))&&prefs&&active!=='none'&&!changeMorningSource?<div>
    <p role="status">Default {kind==='morning'?'morning':'workout'} source: {active==='chest-strap'?'Chest strap':kind==='morning'?'Apple Health':'Apple Watch'}. Your selection is remembered.</p>
    <button type="button" style={control} disabled={busy||blocked} onClick={()=>setChangeMorningSource(true)}>CHANGE SOURCE</button>
   </div>:<label>{kind==='morning'?'Morning measurement source':'Workout heart-rate source'}<select aria-label={kind==='morning'?'Morning measurement source':'Workout heart-rate source'} style={control} value={active} disabled={!prefs||busy||blocked} onChange={e=>change(e.target.value)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{kind==='morning'&&k==='apple-watch'?'Apple Watch / Apple Health':v}</option>)}</select></label>}
  {kind==='workout'&&prefs&&active!=='none'&&!workoutId?<label style={{display:'flex',gap:8,minHeight:48,alignItems:'center'}}><input type="checkbox" checked={automatic} disabled={busy||blocked} onChange={async e=>{setBusy(true);try{setAutomatic(await setWorkoutAutoPreference(storage,e.target.checked));}catch(err){setMessage(err.message);}finally{setBusy(false);}}}/>Automatically record heart rate during my workouts</label>:null}
  {kind==='workout'&&automatic&&active!=='none'?<p role="status">{active==='apple-watch'?'Open Fighter on your Watch to start recording.':'Your saved strap reconnects automatically.'} Readings save when you finish. If the app closes unexpectedly, unsaved readings may be lost.</p>:null}
  {blocked?<p role="status">Sensor capture is temporarily blocked while your records are being replaced or the previous connection needs resetting.</p>:null}
  {sensorProfileCleanupRequired()&&retryCleanup?<button type="button" style={control} disabled={busy} onClick={async()=>{setBusy(true);try{setMessage(await retryCleanup()?'Sensor connection reset.':'Reset failed. Try again before using sensors.');}catch{setMessage('Reset failed. Try again.');}finally{setBusy(false);}}}>RESET SENSOR CONNECTIONS</button>:null}
  {!prefs?<p>Checking your saved preference…</p>:null}
  {!blocked&&prefs&&active==='none'?<p role="status">No heart-rate device selected. Training and manual logging are still available.</p>:null}
  {testingTools?<details><summary style={{minHeight:44,cursor:'pointer',padding:'11px 0'}}>Testing tools</summary><p>Connection tests are separate from workout readings. Keep this screen open during a test.</p>{diagnostics}{testingExtra}</details>:diagnostics}
  {History?<History workoutId={workoutId} storage={storage}/>:null}
  {message?<p role="alert">{message}</p>:null}
 </section>;
}
