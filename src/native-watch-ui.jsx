import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {C,Btn,Note,Lab,bdy,dsp} from './ui.jsx';
import {normalizeWorkoutReading} from './performance-lab/sensor-diary.js';
import {STOPPED_WORKOUT_PHASES,stopWatchWorkoutForRecord,beginWatchCapture,saveWatchCapture,currentWatchReading,shareBarSpeedTest} from './native-watch.js';
import {SetLine} from './watch-speed-ui.jsx';
export {stopWatchWorkoutForRecord,prepareWatchProfileReplacement,clearWatchCapture} from './native-watch.js';
const full={width:'100%',marginTop:8};
const fmt=v=>Number.isFinite(v)?v.toFixed(2):'Not measured';
function WristTrials({trials=[]}){
 return trials.length?<div data-testid="wrist-trial-results">
  <Lab>Wrist-motion diagnostic</Lab>
  <Note>These estimates are not measured bar speed. Compare with a reference device before using them; they never affect your exercise advice.</Note>
  {trials.slice(-5).reverse().map(t=><div key={t.id} style={{borderTop:'1px solid '+C.line,padding:'8px 0',...bdy,fontSize:14}}>
    <div>{new Date(t.measuredAt).toLocaleTimeString('en-GB')} · {t.accepted?'Unverified wrist estimate':'Rejected'}</div>
    {t.accepted?<Note>Mean {fmt(t.meanMps)} m/s · peak {fmt(t.peakMps)} m/s · vertical travel {fmt(t.travelM)} m</Note>:<Note>{t.reason}</Note>}
  </div>)}
 </div>:null;
}
function BarSets({sets=[]}){
 return sets.length?<div data-testid="bar-sets"><Lab>Sets from the Watch · test readings</Lab>{sets.slice().reverse().map(s=><SetLine key={s.id} set={s} name/>)}</div>:null;
}
function WatchCapturePanel({workoutId=null,workoutPhase=null,exerciseId=null,setIndex=null,bridge:providedBridge,storage=globalThis.window?.storage,replacementPending=()=>false,beforeStart=async()=>{},mode='heart-rate'}){
 const bridge=useRef(providedBridge||registerPlugin('FighterWatch')).current;
 const [fitnessOptIn,setFitnessOptIn]=useState(false);
 const [state,setState]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[max,setMax]=useState(''),[discard,setDiscard]=useState(false),[now,setNow]=useState(Date.now());
 const pending=useRef(false),live=useRef(false),polling=useRef(false),opVersion=useRef(0);
 const publish=s=>{if(live.current)setState(s);};
 useEffect(()=>setFitnessOptIn(false),[workoutId]);
 useEffect(()=>{
  let disposed=false;live.current=true;
  const poll=async()=>{
   if(polling.current||pending.current)return;
   polling.current=true;const version=opVersion.current;
   try{const s=await bridge.status();if(!disposed&&version===opVersion.current&&!pending.current)publish(s);}
   catch{if(!disposed)setError('Apple Watch connection is unavailable in this build.');}
   finally{polling.current=false;if(!disposed)setNow(Date.now());}
  };
  poll();const timer=setInterval(poll,1500);
  const visible=()=>{if(document.visibilityState==='visible')poll();};
  document.addEventListener('visibilitychange',visible);
  return()=>{disposed=true;live.current=false;clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
 },[bridge]);
 useEffect(()=>{
  if(!workoutId||!STOPPED_WORKOUT_PHASES.includes(workoutPhase))return;
  const discardIfStillActive=()=>stopWatchWorkoutForRecord(workoutId,bridge).then(s=>s&&publish(s)).catch(()=>setError('Could not finish linked Watch capture. Stop manually in Measurements.'));
  // The successful live completion hook writes first; a stale completed screen
  // after crash/reopen never exports and may only stop an abandoned capture.
  if(workoutPhase==='completed'){const timer=setTimeout(discardIfStillActive,20_000);return()=>clearTimeout(timer);}
  discardIfStillActive();
 },[workoutId,workoutPhase,bridge,mode]);
 const run=async action=>{
  if(pending.current)return;
  if(replacementPending()){setError('Wait for the record transfer to finish.');return;}
  pending.current=true;opVersion.current+=1;setBusy(true);setError('');setMessage('');
  try{await action();}catch(e){if(live.current)setError(e?.message||'Could not complete the Watch action.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 const c=state?.capture,matching=!c||c.mode===mode,linkedElsewhere=workoutId&&c?.workoutId&&c.workoutId!==workoutId;
 const reading=currentWatchReading(c,now);
 let summary=null;if(c&&!c.active&&c.trace?.length){try{summary=normalizeWorkoutReading(c);}catch{}}
 const canBegin=state?.activated&&state?.paired&&state?.watchInstalled&&!state?.storageFault&&!c&&(!workoutId||workoutPhase==='started');
 const begin=()=>run(async()=>{
  if(mode==='heart-rate')await beforeStart();
  if(replacementPending())throw Error('Wait for the record transfer to finish.');
  if(max!==''&&(!/^\d+$/.test(max)||Number(max)<40||Number(max)>250))throw Error('Use a confirmed whole-number maximum, or leave it empty.');
  publish(await beginWatchCapture({bridge,storage,mode,workoutId,workoutPhase,exerciseId,setIndex,confirmedMaxBpm:max===''?null:Number(max),fitnessOptIn:mode==='heart-rate'&&!!workoutId&&workoutPhase==='started'&&state?.fitnessAvailable===true&&fitnessOptIn,replacementPending}));
  setFitnessOptIn(false);
 });
 return <section data-testid={mode==='heart-rate'?'watch-heart-rate-panel':'watch-motion-panel'} aria-label={mode==='heart-rate'?'Apple Watch heart rate':'Watch bar speed'} style={{marginTop:12}}>
  <Lab>{mode==='heart-rate'?'Apple Watch heart rate':'Bar speed on the Watch'}</Lab>
  <Note>{mode==='heart-rate'?'Wear your paired Apple Watch, start here, and open Fighter on the Watch to accept and start the capture. Only observed heart rate is recorded; Apple Health HRV (SDNN) is a separate reading.':'Counts every rep of a set and shows its speed on your wrist, with a tap when a rep is too slow. Start here, then open Fighter on the Watch, pick the lift and start the set. Pause for a moment at the top of each rep, and end the set once the bar is racked. It is a test reading, not validated bar speed. Reps slower than about 0.25 m/s can be missed, so stop on feel if it goes quiet. Close Spleeft first: a Watch runs one workout at a time.'}</Note>
  <Note>On your phone only. No readiness or load changes. A physical paired-device test is required.</Note>
  {!state?<Note>Checking Watch connection…</Note>:!state.supported?<Note>Watch connectivity unavailable on this device.</Note>:!state.activated?<Note>Activating Watch connection…</Note>:!state.paired?<Note>Pair Apple Watch in iPhone Settings.</Note>:!state.watchInstalled?<Note>Install Fighter’s Watch companion from the Watch app.</Note>:<div role="status" style={{...bdy,color:C.chalk}}>{state.reachable?'Watch companion reachable':'Watch companion not currently reachable; transfers may be queued.'}</div>}
  {state?.paired&&!state.reachable&&!state.capture?<Note>If the Watch says “Requires iPhone App”: open this app here once, then restart the iPhone and the Watch and try again. Don't delete the iPhone app to fix it. That would delete your records.</Note>:null}
  {state?.storageFault?<Note>Capture storage unavailable. Do not start another reading.</Note>:null}
  {state?.message?<Note>{state.message}</Note>:null}
  {canBegin?<>{mode==='heart-rate'?<label style={{...bdy,fontSize:14}}>Confirmed maximum heart rate (optional)<input aria-label="Confirmed maximum heart rate" inputMode="numeric" value={max} onChange={e=>setMax(e.target.value)} style={{width:'100%',boxSizing:'border-box'}}/></label>:null}
   {mode==='heart-rate'&&workoutId&&workoutPhase==='started'&&state?.fitnessAvailable===true?<div>
     <label style={{...bdy,fontSize:14}}><input type="checkbox" checked={fitnessOptIn} onChange={e=>setFitnessOptIn(e.target.checked)}/> Save this completed live Watch workout to Apple Fitness</label>
     <Note>Optional for this one workout only. Recorded as Other/mixed training from the Watch's actual start to finish, not your planned duration. Open Fighter on the Watch first, then start the live capture and finish every required exercise and tap Finish workout on the phone while the Watch is reachable. If interrupted or stopped early, no Fitness export. Do not start a separate Apple Workout app at the same time. Apple decides ring credit; no calorie estimate or invented heart-rate readings are sent by Fighter.</Note>
   </div>:null}
   <Btn s={full} dis={busy} on={begin}>{mode==='heart-rate'?'START WATCH CAPTURE':'START BAR SPEED'}</Btn>
  </>:null}
  {c&&!matching?<Note>Finish and save or discard the existing {c.mode==='heart-rate'?'Watch heart-rate capture':'bar-speed recording'} before starting another.</Note>:null}
  {c&&matching?<div>
    {c.fitnessOptedIn?<Note>{c.active?'Apple Fitness opted in for this real session. Stop here to cancel export; finish the workout on iPhone to request a save.':c.fitnessFinishRequested?'Fitness save requested. Check the Watch and Apple Fitness for the result. Do not retry the same workout.':'Fitness export not requested (ended early, interrupted or Watch unavailable).'}</Note>:null}
    {linkedElsewhere?<Note>This capture belongs to another workout; it will stay linked to that workout.</Note>:null}
    <div role="status" style={{...dsp,fontSize:18,color:C.chalk}}>{c.active?(!c.watchState||c.watchState==='waiting'?'Now open Fighter on the Watch and tap START there':c.watchState==='motion-ready'?'Bar speed is on. Start each set on the Watch':'Capture requested: '+c.watchState):'Capture stopped'}</div>
    {mode==='heart-rate'&&reading?<div style={{...dsp,fontSize:24,color:C.chalk}}>{reading.bpm} bpm <span style={{fontSize:14}}>measured {new Date(reading.measuredAt).toLocaleTimeString('en-GB')}</span></div>:c.active&&mode==='heart-rate'?<Note>Waiting for a fresh measured heart-rate reading. Older readings are not shown as live.</Note>:null}
    {mode==='heart-rate'?<Note>{c.observedCount??0} unique heart-rate observations received on this phone. {c.invalidCount??0} invalid packets rejected.</Note>:null}
    {mode==='heart-rate'&&c.active&&!c.fitnessOptedIn&&state?.fitnessAvailable===true&&workoutId&&c.workoutId===workoutId&&workoutPhase==='started'&&(!c.watchState||c.watchState==='waiting')?<><Note>Automatic recording has asked the Watch already. To have this one workout in Apple Fitness as well, choose it before you tap START on the Watch.</Note><Btn s={full} dis={busy} on={()=>run(async()=>{
      if(state?.reachable!==true)throw Error('Open Fighter on the Watch first.');
      const now_=await bridge.status();if(now_.capture?.sessionId!==c.sessionId||now_.capture.watchState&&now_.capture.watchState!=='waiting')throw Error('The Watch has already started this recording.');
      await bridge.stopSession({sessionId:c.sessionId});await bridge.discardSession({sessionId:c.sessionId});
      publish(await beginWatchCapture({bridge,storage,mode,workoutId,workoutPhase,fitnessOptIn:true,replacementPending}));
    })}>ALSO SAVE THIS WORKOUT TO APPLE FITNESS</Btn></>:null}
    <BarSets sets={c.barSets}/>
    <WristTrials trials={c.motionTrials}/>
    {c.active?<Btn s={full} dis={busy} on={()=>run(async()=>publish(await bridge.stopSession({sessionId:c.sessionId})))}>STOP WATCH CAPTURE</Btn>:<>
      {summary?<Note>Observed peak {summary.observedPeakBpm} bpm · sampled mean {summary.meanSampledBpm==null?'Not measured':Math.round(summary.meanSampledBpm)+' bpm'} · {Math.round(100*summary.sampledCoverageMs/summary.elapsedMs)}% time covered. Gaps are not filled.</Note>:null}
      <Note>Queued Watch readings may still arrive until you save. Save only what this phone received; incomplete coverage remains visible.</Note>
      {(c.trace?.length>0||c.motionTrials?.length>0||c.barSets?.length>0)?<Btn s={full} dis={busy} on={()=>run(async()=>{publish(await saveWatchCapture({bridge,storage,sessionId:c.sessionId,replacementPending}));setMessage('Received readings saved privately.');})}>SAVE RECEIVED READINGS</Btn>:<Note>No suitable reading received yet. Reopen Fighter on the Watch, wait for transfers, or discard and retry.</Note>}
      {discard?<><Note>Discard only this pending capture?</Note><Btn s={full} dis={busy} on={()=>run(async()=>{const s=await bridge.discardSession({sessionId:c.sessionId});if(s.capture||s.storageFault)throw Error('Could not discard capture.');publish(s);setDiscard(false);})}>CONFIRM DISCARD</Btn><Btn s={full} on={()=>setDiscard(false)}>CANCEL</Btn></>:<Btn s={full} dis={busy} on={()=>setDiscard(true)}>DISCARD CAPTURE…</Btn>}
    </>}
  </div>:null}
  {state?.supported?<Btn s={full} dis={busy} on={()=>run(async()=>{const n=await shareBarSpeedTest(bridge);setMessage(n+(n===1?' set':' sets')+' shared.');})}>SHARE BAR SPEED TEST FILE</Btn>:null}
  {error?<p role="alert">{error}</p>:null}
  {message?<p role="status">{message}</p>:null}
 </section>;
}
export function WatchHeartRatePanel(props){return <WatchCapturePanel {...props} mode="heart-rate"/>;}
export function WatchWristMotionPanel(props){return <WatchCapturePanel {...props} mode="wrist-motion"/>;}
