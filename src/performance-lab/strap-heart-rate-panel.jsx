import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Lab,Note,Btn,C,bdy,dsp} from '../ui.jsx';
import {classifyStrapMeasurement,countStrapRejection,STRAP_REJECTION_LIMIT,STRAP_REJECTION_LABELS} from './heart-rate-protocol.js';
import {STRAP_CAPTURE,startStrapCapture,acceptStrapCapturePacket,interruptStrapCapture,strapCaptureActive,strapCaptureSecondsRemaining} from './guided-strap-capture.js';
import {holdScreen} from '../screen.js';
import {strapMorningPair} from '../native-morning-observation.js';
import {freshSensorId,getSensorDiaryGeneration,saveWorkoutReading,saveMorningReading} from './sensor-diary.js';
export {SensorDiaryHistory} from './sensor-diary-ui.jsx';
const defaultBridge=()=>registerPlugin('FighterHeartRate');
const initial={phase:'idle',stateVersion:-1,devices:[],connectionId:null,selectedId:null,workoutProof:null};
let morningDraft={phase:'idle'};
export async function stopStrapWorkoutForRecord(workoutId,bridge=defaultBridge()){
 if(typeof workoutId!=='string'||!workoutId)return;
 const s=await bridge.status();
 if(s.workoutProof?.active&&s.workoutProof.workoutId===workoutId)return bridge.endWorkoutCapture({workoutId});
}
export async function prepareStrapProfileReplacement(bridge=defaultBridge()){
 const s=await bridge.status();
 if(s.workoutProof||strapCaptureActive(morningDraft)||morningDraft.phase==='captured')throw Error('Finish and save or discard your current sensor capture first.');
}
export async function clearStrapCapture(bridge=defaultBridge()){
 const s=await bridge.clearCapture();
 if(s?.workoutProof)throw Error('Sensor capture could not clear.');
 morningDraft={phase:'idle'};
}
const label={idle:'Disconnected','checking-bluetooth':'Checking Bluetooth',scanning:'Looking for heart-rate sensors…','scan-finished':'Scan complete',connecting:'Connecting…','discovering-services':'Checking sensor services…',connected:'Connected',disconnecting:'Disconnecting…',reconnecting:'Signal lost. Trying the same strap again…','permission-denied':'Bluetooth permission denied. Enable access in iPhone Settings.','bluetooth-off':'Bluetooth is off.','bluetooth-resetting':'Bluetooth is restarting.',unsupported:'Bluetooth unavailable.','connection-timeout':'Connection timed out.',disconnected:'Strap disconnected. Scan to reconnect.','connection-failed':'Connection failed.','heart-rate-service-unavailable':'No heart-rate service.','heart-rate-measurement-unavailable':'Sensor cannot send HR readings.','notification-unavailable':'Sensor subscription unavailable.','measurement-unavailable':'Sensor readings stopped.'};
const full={width:'100%',marginTop:8},rounded=x=>Number.isFinite(x)?Math.round(x*10)/10:'—';
const seconds=ms=>Math.round(ms/1000)+' s';
function RejectionDetails({counts,connected=false,liveReading=false,total=0}){
 const rows=Object.entries(STRAP_REJECTION_LABELS).map(([key,label])=>({key,label,n:counts?.[key]})).filter(x=>Number.isSafeInteger(x.n)&&x.n>0&&x.n<=STRAP_REJECTION_LIMIT);
 if(!rows.length&&!total&&!connected)return null;
 const reasonCount=rows.reduce((t,x)=>t+x.n,0);
 return <div data-testid="strap-rejection-details">
  {connected&&!liveReading?<Note>Connected to the strap, but no usable heart-rate reading yet. Bluetooth connection alone does not confirm heart-rate measurement.</Note>:null}
  {rows.length?<Note>Rejected packets (this capture or connection): {rows.map(({key,label,n})=><React.Fragment key={key}>{label}: {n===STRAP_REJECTION_LIMIT?n+'+':n}; </React.Fragment>)}</Note>:null}
  {total>reasonCount?<Note>Additional rejected packets (including counts above display cap): {total-reasonCount}</Note>:null}
  {connected&&!liveReading?<Note>{counts?.['contact-not-detected']?'Wet both chest-strap electrode pads, fasten the strap snugly and check both snaps. ':counts?.['timestamp-sequence']?'Keep the phone and strap close, and keep other sensor apps disconnected while testing. ':counts?.['malformed-layout-rr']?'Packets were rejected because their layout or RR fields are unusable. No readings are estimated. ':counts?.['invalid-bpm']?'The sensor reported a BPM value outside the diagnostic capture range. No reading is estimated. ':''}Stop any running capture first. Disconnect Fighter, then check for a live BPM reading in the sensor maker’s app alone (Polar Flow or Beat for H10). If that app also shows no BPM, check the strap/electrodes and battery; do not factory-reset before any saved activity is synced. Reconnect Fighter only after the sensor is producing live readings.</Note>:null}
 </div>;
}
const endedPhases=['completed','cancelled','ended','closed','stopped'];
export function StrapHeartRatePanel({workoutId=null,workoutPhase=null,mode=workoutId?'workout':'both',bridge:providedBridge,storage=globalThis.window?.storage,replacementPending=()=>false,beforeStart=async()=>{},onMorningReading,morningDate,morningManualBlocked=false}){
 const bridge=useRef(providedBridge||defaultBridge()).current;
 const [state,setState]=useState(initial),ref=useRef(initial);
 const [reading,setReading]=useState(null),packet=useRef(null);
 const [rejections,setRejections]=useState({}),lastReceipt=useRef(null),lastBeat=useRef(null);
 const countRejection=reason=>{if(live.current)setRejections(old=>countStrapRejection(old,reason));};
 const [morning,setMorning]=useState(morningDraft),morningRef=useRef(morningDraft);
 const [max,setMax]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const live=useRef(false),pending=useRef(false);
 const publishMorning=s=>{morningRef.current=s;morningDraft=s;if(live.current)setMorning(s);};
 const clearPacket=()=>{packet.current=null;if(live.current)setReading(null);};
 const interrupt=reason=>{if(strapCaptureActive(morningRef.current))publishMorning(interruptStrapCapture(morningRef.current,reason));};
 const applyState=s=>{
  if(!s||!Number.isInteger(s.stateVersion)||s.stateVersion<ref.current.stateVersion)return;
  if(s.connectionId!==ref.current.connectionId){lastReceipt.current=null;lastBeat.current=null;if(live.current)setRejections({});}
  if(s.phase!=='connected'||s.connectionId!==ref.current.connectionId||s.workoutProof?.active){clearPacket();interrupt('Sensor changed or contact was lost. Retake the morning reading.');}
  ref.current=s;if(live.current)setState(s);
 };
 useEffect(()=>{
  let disposed=false;live.current=true;const handles=[];
  const add=async(name,handler)=>{const h=await bridge.addListener(name,handler);if(disposed)await h.remove();else handles.push(h);};
  const receive=p=>{
   const s=ref.current;
   if(disposed||s.phase!=='connected'||s.workoutProof?.active||p?.deviceId!==s.selectedId||p?.connectionId!==s.connectionId)return;
   if(!Number.isSafeInteger(p.sequence)||p.sequence<1||!Number.isFinite(p.receivedAt)||!Number.isFinite(p.receiptMonotonicMs)||p.receiptMonotonicMs<0){
    countRejection('timestamp-sequence');clearPacket();interrupt('Invalid sensor timing. Retake the morning reading.');return;
   }
   const now=Date.now(),last=lastReceipt.current;
   // An old callback never replaces a newer reading or is counted as a beat.
   if(last&&p.sequence<=last.sequence){countRejection('timestamp-sequence');return;}
   if(p.receivedAt<now-5000||p.receivedAt>now+1000||(last&&p.receiptMonotonicMs<=last.receiptMonotonicMs)){
    countRejection('timestamp-sequence');clearPacket();interrupt('Stale readings. Retake the morning reading.');return;
   }
   lastReceipt.current={sequence:p.sequence,receiptMonotonicMs:p.receiptMonotonicMs};
   const {reading:d,reason}=classifyStrapMeasurement(p.bytes);
   if(!d){countRejection(reason);clearPacket();interrupt('Sensor contact or data lost. Retake the morning reading.');return;}
   // A resting heart rate under 60 leaves some one-second packets with no finished beat. The strap is still sending them.
   if(d.rrAvailable)lastBeat.current=p.receiptMonotonicMs;
   const beatGapsSeen=lastBeat.current!==null&&p.receiptMonotonicMs-lastBeat.current<=STRAP_CAPTURE.maxBeatGapMs;
   packet.current={...p,arrivalAt:now,beatGapsSeen};setReading({bpm:d.bpm,rr:beatGapsSeen,contact:d.contact});
   if(strapCaptureActive(morningRef.current)){
    const next=acceptStrapCapturePacket(morningRef.current,p);
    publishMorning(next.phase==='captured'?{...next,measuredAt:p.receivedAt}:next);
   }
  };
  Promise.all([add('state',s=>{if(!disposed)applyState(s);}),add('packet',receive)]).then(()=>bridge.status()).then(s=>{if(!disposed)applyState(s);}).catch(()=>{if(!disposed)setError('Native sensor bridge is unavailable.');});
  let polling=false;const timer=setInterval(()=>{
   if(disposed)return;
   if(packet.current&&Date.now()-packet.current.arrivalAt>5000){clearPacket();interrupt('No recent beat packets. Retake the morning reading.');}
   if(!pending.current&&!polling){polling=true;bridge.status().then(s=>{if(!disposed)applyState(s);}).catch(()=>{}).finally(()=>{polling=false;});}
  },1000);
  const visibility=()=>{if(document.visibilityState==='hidden')interrupt('Keep the morning recording screen open. Retake the reading.');};
  document.addEventListener('visibilitychange',visibility);
  return ()=>{disposed=true;live.current=false;clearInterval(timer);document.removeEventListener('visibilitychange',visibility);handles.forEach(h=>h.remove().catch(()=>{}));interrupt('Morning reading interrupted.');if(onMorningReading&&morningRef.current.phase==='captured')publishMorning({phase:'idle'});bridge.releaseDiagnostic().catch(()=>{});};
 },[bridge]);
 useEffect(()=>{if(workoutId&&endedPhases.includes(workoutPhase))stopStrapWorkoutForRecord(workoutId,bridge).then(s=>s&&applyState(s)).catch(()=>{if(live.current)setError('Could not stop linked capture. Stop manually in Measurements.');});},[workoutId,workoutPhase,bridge]);
 // Six minutes lying still is longer than the phone's own auto-lock, and a locked phone ends the reading.
 const holding=strapCaptureActive(morning);
 useEffect(()=>{holdScreen('strap-morning',holding);return()=>holdScreen('strap-morning',false);},[holding]);
 const run=async action=>{
  if(pending.current)return;
  if(replacementPending()){setError('Wait for the record transfer to finish.');return;}
  pending.current=true;setBusy(true);setError('');setMsg('');
  try{await action();}catch(e){if(live.current)setError(e?.message||'Could not complete sensor action.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 const call=(method,args)=>run(async()=>applyState(await bridge[method](args)));
 const beginMorning=()=>run(async()=>{
  if(mode==='workout'||workoutId||ref.current.workoutProof||morningRef.current.phase==='captured')throw Error('Finish and save or discard your current capture first.');
  await beforeStart();const generation=await getSensorDiaryGeneration(storage);
  if(replacementPending())throw Error('Wait for the record transfer to finish.');
  const p=packet.current;if(!p||Date.now()-p.arrivalAt>5000||ref.current.phase!=='connected')throw Error('Connect and wait for current beat intervals.');
  publishMorning(startStrapCapture(p,{sessionId:freshSensorId(),profileGeneration:generation,startedAt:Date.now(),beatGapsSeen:p.beatGapsSeen}));
 });
 const beginWorkout=()=>run(async()=>{
  if(mode==='morning'||(workoutId&&workoutPhase!=='started'))throw Error('Start the linked workout first.');
  if(strapCaptureActive(morningRef.current)||morningRef.current.phase==='captured')throw Error('Finish and save or discard your morning reading first.');
  await beforeStart();const generation=await getSensorDiaryGeneration(storage);
  if(replacementPending())throw Error('Wait for the record transfer to finish.');
  if(max!==''&&(!/^\d+$/.test(max)||Number(max)<40||Number(max)>250))throw Error('Enter your confirmed maximum or leave blank.');
  applyState(await bridge.startWorkoutCapture({...(workoutId?{workoutId}:{}),...(generation!=null?{profileGeneration:generation}:{}),...(max!==''?{confirmedMaxBpm:Number(max)}:{})}));
 });
 const saveMorning=()=>run(async()=>{
  if(onMorningReading){
   const captured=morningRef.current,generation=await getSensorDiaryGeneration(storage);
   if(!live.current)return;
   if(replacementPending()||generation!==captured.profileGeneration||morningRef.current!==captured)throw Error('The profile or measurement changed. Retake the reading.');
   if(morningManualBlocked)throw Error('Clear existing manual entries first.');
   await onMorningReading(strapMorningPair(captured,morningDate));
   publishMorning({phase:'idle'});setMsg('Today’s fields are filled. Review them and finish the morning check.');
  }else{await saveMorningReading(morningRef.current,storage);publishMorning({phase:'idle'});setMsg('Morning observation saved privately.');}
 });
 const saveWorkout=()=>run(async()=>{const result=await bridge.workoutResult();await saveWorkoutReading(result,storage);applyState(await bridge.acknowledgeWorkout({sessionId:result.sessionId}));setMsg('Workout observations saved privately.');});
 const proof=state.workoutProof,connected=state.phase==='connected',active=proof?.active===true,morningActive=strapCaptureActive(morning),morningDone=morning.phase==='captured';
 const allowed=(!workoutId||workoutPhase==='started'),canScan=!proof&&allowed&&!state.selectedId&&!state.closing&&!['checking-bluetooth','scanning','disconnecting'].includes(state.phase);
 return <section aria-label="Chest strap readings" style={{marginTop:12}}>
  <Lab>Chest strap · private diagnostic</Lab>
  <Note>Choose your actual strap. Readings stay on your device and never change readiness or load. Locked-phone reliability requires physical testing.</Note>
  <p role="status">{label[state.phase]||'Connection unavailable'}</p>
  {canScan?<Btn s={full} dis={busy} on={()=>call('scan')}>SCAN FOR CHEST STRAPS</Btn>:null}
  {allowed&&!proof&&!state.selectedId&&!state.closing&&state.devices?.map(d=><Btn key={d.id} dis={busy} s={full} on={()=>call('connect',{deviceId:d.id})}>CONNECT {d.name}</Btn>)}
  {canScan&&state.phase==='scan-finished'&&!state.devices?.length?<Note>No strap found. Put it on, wet both pads, and close any other heart-rate app. Then scan again.</Note>:null}
  {state.phase==='scanning'?<Btn dis={busy} s={full} on={()=>call('close')}>STOP SCAN</Btn>:null}
  {reading&&connected&&!proof?<div style={{...dsp,fontSize:24,color:C.chalk}}>{reading.bpm} bpm observed</div>:null}
  {connected&&!proof?<RejectionDetails counts={rejections} connected liveReading={!!reading}/>:null}
  {connected&&!proof?<Btn dis={busy} s={full} on={()=>call('close')}>DISCONNECT STRAP</Btn>:null}
  {mode!=='workout'&&!workoutId&&connected&&!proof&&!morningActive&&!morningDone?<><Lab>Morning heart rate and RR variability</Lab><Note>Sit or lie still; settle one minute, then record for five minutes. Keep this screen open. Missing or poor-quality beat data requires retaking the entire reading.</Note><Btn dis={busy||!reading?.rr} s={full} on={beginMorning}>{onMorningReading?'START MORNING MEASUREMENT':'START MORNING READING'}</Btn></>:null}
  {morningActive?<><div role="status" data-testid="strap-morning-countdown">{morning.phase==='settling'?'Settle':'Recording'} · {strapCaptureSecondsRemaining(morning)} seconds left{onMorningReading?' · '+String(Math.floor(strapCaptureSecondsRemaining(morning)/60)).padStart(2,'0')+':'+String(strapCaptureSecondsRemaining(morning)%60).padStart(2,'0'):''}</div><Btn s={full} on={()=>interrupt('Reading cancelled.')}>CANCEL MORNING READING</Btn></>:null}
  {morning.phase==='retake'?<Note>{morning.reason}</Note>:null}
  {morningDone?<><Note>Resting HR {rounded(morning.restingBpm)} bpm · uncorrected RR RMSSD {rounded(morning.rrRmssdMs)} ms; not validated normal-beat HRV.</Note>{onMorningReading?<Note>Captured today · {Number.isFinite(morning.measuredAt)?new Date(morning.measuredAt).toLocaleString('en-GB'):'Timestamp unavailable'} · chest strap · unvalidated, display only. Review both values before filling the fields.</Note>:null}<Btn dis={busy||(!!onMorningReading&&morningManualBlocked)} s={full} on={saveMorning}>{onMorningReading?'USE THESE READINGS':'SAVE MORNING READING PRIVATELY'}</Btn><Btn dis={busy} s={full} on={()=>publishMorning({phase:'idle'})}>DISCARD MORNING READING</Btn></>:null}
  {mode!=='morning'&&allowed&&connected&&!proof&&!morningActive&&!morningDone?<><Lab>Workout heart rate</Lab><label style={{...bdy}}>Confirmed maximum HR (optional; don't guess)<input type="text" inputMode="numeric" value={max} onChange={e=>setMax(e.target.value)} style={{display:'block',width:'100%',minHeight:44}}/></label><Btn dis={busy} s={full} on={beginWorkout}>START WORKOUT HR CAPTURE</Btn><Note>Stop when finished; four-hour safeguard. Unsaved observations may be lost if iOS kills the app. Gaps are never filled.</Note></>:null}
  {proof?<div><Lab>{active?'Workout capture running':'Workout capture finished'}</Lab>{workoutId&&proof.workoutId!==workoutId?<Note>This capture belongs to another workout and stays linked to it.</Note>:null}
   <div style={{...dsp,fontSize:24,color:C.chalk}}>{active&&proof.currentBpm!=null?rounded(proof.currentBpm)+' bpm':'No live reading'}</div>
   <Note>{proof.observedCount} observations · sampled mean {rounded(proof.meanSampledBpm)} bpm · observed peak {rounded(proof.observedPeakBpm)} bpm</Note>
   <Note>{seconds(proof.sampledCoverageMs)} sampled of {seconds(proof.elapsedMs)} · {proof.interruptions} disconnects · {proof.invalidCount} invalid packets</Note>
   <RejectionDetails counts={proof.rejectionCounts} connected={active&&connected} liveReading={proof.currentBpm!=null} total={proof.invalidCount}/>
   {proof.confirmedMaxBpm==null?<Note>No confirmed maximum; no estimated 90% zone time.</Note>:<Note>Observed at or above 90%: {seconds(proof.atOrAbove90Ms)} · uncertain transitions {seconds(proof.uncertainTransitionMs)}</Note>}
   {active?<Btn dis={busy} s={full} on={()=>call('endWorkoutCapture')}>STOP WORKOUT HR CAPTURE</Btn>:<><Note>Review actual observations before saving. {proof.reason==='ended-by-athlete'?'Capture ended.':'Capture interruption: '+proof.reason}</Note><Btn dis={busy||proof.observedCount<1} s={full} on={saveWorkout}>SAVE WORKOUT HR PRIVATELY</Btn><Btn dis={busy} s={full} on={()=>call('acknowledgeWorkout',{sessionId:proof.sessionId})}>DISCARD WORKOUT READING</Btn></>}</div>:null}
  {error?<p role="alert">{error}</p>:null}{msg?<p role="status">{msg}</p>:null}
 </section>;
}
