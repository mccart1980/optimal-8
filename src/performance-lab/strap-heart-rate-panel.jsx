import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {withHeartRateStart} from '../native-hr-start-lock.js';
import {Lab,Note,Btn,C,bdy,dsp} from '../ui.jsx';
import {classifyStrapMeasurement,countStrapRejection,STRAP_REJECTION_LIMIT,STRAP_REJECTION_LABELS} from './heart-rate-protocol.js';
import {STRAP_CAPTURE,MORNING_QUICK_PROTOCOL,startStrapCapture,acceptStrapCapturePacket,interruptStrapCapture,strapCaptureActive,strapCaptureSecondsRemaining} from './guided-strap-capture.js';
import {holdScreen} from '../screen.js';
import {LiveHeartRateTrace} from '../live-heart-rate-trace.jsx';
import {liveTracePointFrame,sensorTraceName,strapStatusPoint} from '../live-heart-rate-trace.js';
import {isTestApp} from '../beta-report.js';
import {newMorningValidation,appendMorningValidation,morningValidationFile} from './hrv-validation-export.js';
import {strapMorningPair} from '../native-morning-observation.js';
import {freshSensorId,getSensorDiaryGeneration,readSensorDiary,saveWorkoutReading,saveMorningReading} from './sensor-diary.js';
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
 if(s.workoutProof||s.checkpointFault||strapCaptureActive(morningDraft)||morningDraft.phase==='captured')throw Error('Finish and save or discard your current sensor capture first.');
}
export async function clearStrapCapture(bridge=defaultBridge()){
 const s=await bridge.clearCapture();
 if(s?.workoutProof||s?.checkpointFault)throw Error('Sensor capture could not clear.');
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
export function StrapHeartRatePanel({workoutId=null,workoutPhase=null,mode=workoutId?'workout':'both',bridge:providedBridge,storage=globalThis.window?.storage,replacementPending=()=>false,beforeStart=async()=>{},onMorningReading,morningDate,morningManualBlocked=false,managedLinkedRecovery=false}){
 const bridge=useRef(providedBridge||defaultBridge()).current;
 const context=useRef(null);context.current={workoutId,workoutPhase,mode,morningDate};
 const stillHere=()=>live.current&&context.current.workoutId===workoutId&&context.current.workoutPhase===workoutPhase&&context.current.mode===mode&&context.current.morningDate===morningDate;
 const [state,setState]=useState(initial),ref=useRef(initial);
 const [reading,setReading]=useState(null),packet=useRef(null);
 const [rejections,setRejections]=useState({}),lastReceipt=useRef(null),lastBeat=useRef(null);
 const countRejection=reason=>{if(live.current)setRejections(old=>countStrapRejection(old,reason));};
 const [morning,setMorning]=useState(morningDraft),morningRef=useRef(morningDraft);
 const [max,setMax]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const live=useRef(false),pending=useRef(false);
 const inline=!!onMorningReading;
 const auditAllowed=inline&&isTestApp();
 const auditOptIn=useRef(false),auditTrace=useRef(null);
 const [auditArmed,setAuditArmed]=useState(false),[auditShared,setAuditShared]=useState('');
 const [scanRequested,setScanRequested]=useState(false),[manualDeviceChoice,setManualDeviceChoice]=useState(false),[beats,setBeats]=useState([]),[liveTrace,setLiveTrace]=useState(null),[workoutTrace,setWorkoutTrace]=useState(null);
 const publishMorning=s=>{if(s.phase==='idle'||s.phase==='retake'){auditTrace.current=null;auditOptIn.current=false;if(live.current){setAuditArmed(false);setAuditShared('');setLiveTrace(null);}}morningRef.current=s;morningDraft=s;if(live.current)setMorning(s);};
 const clearPacket=()=>{packet.current=null;if(live.current){setReading(null);setBeats([]);setLiveTrace(null);}};
 const interrupt=reason=>{if(strapCaptureActive(morningRef.current))publishMorning(interruptStrapCapture(morningRef.current,reason));};
 const applyState=s=>{
  if(!s||!Number.isInteger(s.stateVersion)||s.stateVersion<ref.current.stateVersion)return;
  if(s.connectionId!==ref.current.connectionId){lastReceipt.current=null;lastBeat.current=null;if(live.current)setRejections({});}
  if(s.phase!=='connected'||s.connectionId!==ref.current.connectionId||s.workoutProof?.active){clearPacket();interrupt('Sensor changed or contact was lost. Retake the morning reading.');}
  ref.current=s;if(live.current){setState(s);
   const p=s.workoutProof,now=Date.now(),point=s.phase==='connected'?strapStatusPoint(p,now):null;
   if(p?.active&&p.sessionId)setWorkoutTrace(old=>liveTracePointFrame(old,{source:'chest-strap',session:p.sessionId,name:sensorTraceName('chest-strap',s.devices?.find(x=>x.id===s.selectedId)?.name),point,fresh:!!point,reason:point?'':'Waiting for a fresh strap reading.',now}));else setWorkoutTrace(null);
  }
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
   if(inline&&d.rrAvailable)setBeats(old=>[...old,...d.rrTicks.map((tick,i)=>({id:p.sequence+'-'+i,ms:tick*1000/1024}))].slice(-12));
   if(strapCaptureActive(morningRef.current)){
    const previous=morningRef.current,next=acceptStrapCapturePacket(previous,p);
    if(inline&&next.phase!=='retake')setLiveTrace(old=>liveTracePointFrame(old,{source:'chest-strap',session:previous.sessionId||p.connectionId,name:sensorTraceName('chest-strap',s.devices?.find(x=>x.id===s.selectedId)?.name),point:{at:p.receivedAt,bpm:d.bpm,segment:0},fresh:true,now}));
    if(auditAllowed&&auditTrace.current)auditTrace.current=appendMorningValidation(auditTrace.current,previous,next,d.rrTicks);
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
  return ()=>{disposed=true;live.current=false;clearInterval(timer);document.removeEventListener('visibilitychange',visibility);handles.forEach(h=>h.remove().catch(()=>{}));interrupt('Morning reading interrupted.');if(onMorningReading)publishMorning({phase:'idle'});bridge.releaseDiagnostic().catch(()=>{});};
 },[bridge]);
 useEffect(()=>{if(workoutId&&endedPhases.includes(workoutPhase))stopStrapWorkoutForRecord(workoutId,bridge).then(s=>s&&applyState(s)).catch(()=>{if(live.current)setError('Could not stop linked capture. Stop manually in Measurements.');});},[workoutId,workoutPhase,bridge]);
 // Six minutes lying still is longer than the phone's own auto-lock, and a locked phone ends the reading.
 const holding=strapCaptureActive(morning)||(inline&&scanRequested);
 useEffect(()=>{holdScreen('strap-morning',holding);return()=>holdScreen('strap-morning',false);},[holding]);
 const run=async action=>{
  if(pending.current)return;
  if(replacementPending()){setError('Wait for the record transfer to finish.');return;}
  pending.current=true;setBusy(true);setError('');setMsg('');
  try{await action();}catch(e){if(live.current){setError(e?.message||'Could not complete sensor action.');if(inline)setScanRequested(false);}}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 const call=(method,args)=>run(async()=>applyState(await bridge[method](args)));
 const beginMorning=()=>run(()=>withHeartRateStart(async()=>{
  if(!stillHere())throw Error('The measurement screen changed. Open it again.');
  if(mode==='workout'||workoutId||ref.current.workoutProof||strapCaptureActive(morningRef.current)||morningRef.current.phase==='captured')throw Error('Finish and save or discard your current capture first.');
  await beforeStart();const generation=await getSensorDiaryGeneration(storage);
  if(!stillHere()||replacementPending())throw Error('The measurement screen changed. Start again.');
  const p=packet.current;if(!p||Date.now()-p.arrivalAt>5000||ref.current.phase!=='connected')throw Error('Connect and wait for current beat intervals.');
  auditTrace.current=newMorningValidation(auditAllowed&&auditOptIn.current);
  publishMorning(startStrapCapture(p,{sessionId:freshSensorId(),profileGeneration:generation,startedAt:Date.now(),beatGapsSeen:p.beatGapsSeen,...(inline?{protocol:MORNING_QUICK_PROTOCOL}:{})}));
  setScanRequested(false);
 }));
 const beginWorkout=()=>run(()=>withHeartRateStart(async()=>{
  if(!stillHere())throw Error('The workout screen changed. Open it again.');
  if(mode==='morning'||(workoutId&&workoutPhase!=='started'))throw Error('Start the linked workout first.');
  if(strapCaptureActive(morningRef.current)||morningRef.current.phase==='captured')throw Error('Finish and save or discard your morning reading first.');
  await beforeStart();const generation=await getSensorDiaryGeneration(storage);
  if(!stillHere()||replacementPending())throw Error('The workout screen changed. Start again.');
  if(max!==''&&(!/^\d+$/.test(max)||Number(max)<40||Number(max)>250))throw Error('Enter your confirmed maximum or leave blank.');
  applyState(await bridge.startWorkoutCapture({...(workoutId?{workoutId}:{}),...(generation!=null?{profileGeneration:generation}:{}),...(max!==''?{confirmedMaxBpm:Number(max)}:{})}));
 }));
 const saveMorning=()=>run(async()=>{
  if(onMorningReading){
   const captured=morningRef.current,generation=await getSensorDiaryGeneration(storage);
   if(!live.current)return;
   if(replacementPending()||generation!==captured.profileGeneration||morningRef.current!==captured)throw Error('The profile or measurement changed. Retake the reading.');
   if(morningManualBlocked)throw Error('Clear existing manual entries first.');
   await onMorningReading(strapMorningPair(captured,morningDate));
   publishMorning({phase:'idle'});setMsg('Readings recorded. Tap Done.');
  }else{await saveMorningReading(morningRef.current,storage);publishMorning({phase:'idle'});setMsg('Morning observation saved privately.');}
 });
 const exactStoppedWorkout=async()=>{
  const expected=ref.current.workoutProof;
  const result=await bridge.workoutResult();
  if(!expected||expected.active!==false||result?.active!==false||result.sessionId!==expected.sessionId||result.workoutId!==expected.workoutId||result.sourceKind!=='chest-strap'||replacementPending())throw Error('The workout reading changed. Check it again.');
  return result;
 };
 const saveWorkout=()=>run(async()=>{
  const result=await exactStoppedWorkout();
  await saveWorkoutReading(result,storage);
  if(replacementPending())throw Error('Wait for the record transfer to finish.');
  applyState(await bridge.acknowledgeWorkout({sessionId:result.sessionId}));
  setMsg('Workout observations saved privately.');
 });
 const discardEmptyWorkout=()=>run(async()=>{
  const result=await exactStoppedWorkout();
  const diary=await readSensorDiary(storage);
  if(result.observedCount!==0||!Array.isArray(result.trace)||result.trace.length||result.profileGeneration!==diary.generation||diary.records.some(r=>r.sessionId===result.sessionId)||replacementPending())throw Error('The pending capture changed. No reading was discarded.');
  if(!globalThis.confirm('Discard this empty workout capture? No heart-rate observations were recorded.'))return;
  applyState(await bridge.acknowledgeWorkout({sessionId:result.sessionId}));setMsg('Empty workout capture cleared.');
 });
 const proof=state.workoutProof,connected=state.phase==='connected',active=proof?.active===true,morningActive=strapCaptureActive(morning),morningDone=morning.phase==='captured';
 const allowed=(!workoutId||workoutPhase==='started'),canScan=!state.checkpointFault&&!proof&&allowed&&!state.selectedId&&!state.closing&&!['checking-bluetooth','scanning','disconnecting'].includes(state.phase);
 // The user starts once. A named device must be chosen the first time; a remembered
 // morning device reconnects without selecting a different advertised sensor.
 useEffect(()=>{
  if(inline&&scanRequested&&connected&&reading?.rr&&!busy&&!morningActive&&!morningDone){setScanRequested(false);beginMorning();}
 },[inline,scanRequested,connected,reading?.rr,busy,morningActive,morningDone]);
 const startInline=(validation=false)=>{
  if(state.checkpointFault){setError('Pending workout storage unavailable. Resolve that capture first.');return;}
  // The separate Beta action is the explicit consent for this single scan.
  const armed=auditAllowed&&validation===true;auditOptIn.current=armed;setAuditArmed(armed);setAuditShared('');
  if(connected&&reading?.rr){setScanRequested(false);beginMorning();return;}
  setScanRequested(true);setManualDeviceChoice(!state.rememberedMorningDevice);setMsg('');setError('');
  if(canScan)call('scan',state.rememberedMorningDevice?{rememberedMorningDevice:true}:undefined);
 };
 const cancelInline=()=>{setScanRequested(false);interrupt('Scan cancelled.');if(!connected)call('close');};
 const auditFile=auditAllowed&&morningDone?morningValidationFile(auditTrace.current,morning):null;
 const exportAudit=async(copy=false)=>{
  if(!auditFile||!auditAllowed)return;
  try{const json=JSON.stringify(auditFile),file=new File([json],'fighter-morning-rr-comparison.json',{type:'application/json'});
   if(copy!==true&&navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file]});setAuditShared('Comparison file shared.');}
   else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(json);setAuditShared('Comparison data copied.');}
   else setAuditShared('Unable to export on this device. Your scan is still available.');
  }catch{setAuditShared('Sharing cancelled or unavailable. Your scan is still available.');}
 };
 const left=strapCaptureSecondsRemaining(morning),time=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
 const checkpointWarning=state.checkpointFault&&(!managedLinkedRecovery||proof)?<div role="alert"><Note>Private workout checkpoint is unavailable. A new capture is blocked until it can be opened or safely removed.</Note>{!proof?<Btn small s={full} dis={busy} on={()=>{if(globalThis.confirm('Discard the unreadable pending workout receipt only? This cannot be undone.'))call('discardInvalidCheckpoint',{confirmed:true});}}>DISCARD UNREADABLE PENDING READING…</Btn>:<Note>Keep Fighter open and save the received observations when finished.</Note>}</div>:null;
 const connectionFailed=['connection-timeout','connection-failed','disconnected','bluetooth-off','permission-denied','unsupported','heart-rate-service-unavailable','heart-rate-measurement-unavailable','notification-unavailable','measurement-unavailable'].includes(state.phase);
 if(inline)return <section aria-label="Chest strap scan" style={{display:'grid',gap:6,minWidth:0}}>
  {morningActive?<div style={{border:'1px solid '+C.line,borderRadius:14,padding:12,textAlign:'center',background:C.card}}>
   <div style={{color:C.ash,fontSize:15,fontWeight:700}}>{morning.phase==='settling'?'Settling':'Measuring'} · {morning.phase==='settling'?'1 of 2':'2 of 2'}</div>
   <div role="timer" aria-label="Time remaining" data-testid="strap-morning-countdown" style={{...dsp,fontSize:52,fontVariantNumeric:'tabular-nums',color:C.accent,lineHeight:1.1}}>{time}</div>
   <div aria-hidden="true" style={{height:5,borderRadius:4,background:C.raise,margin:'8px 0'}}><div style={{height:'100%',borderRadius:4,background:C.accent,width:Math.max(0,Math.min(100,100*(1-left/(morning.phase==='settling'?60:120))))+'%'}}/></div>
   <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
    <div><div style={{color:C.ash,fontSize:14}}>HR · bpm</div><strong style={{...dsp,fontSize:28}}>{reading?.bpm??'—'}</strong></div>
    <div><div style={{color:C.ash,fontSize:14}}>HRV · ms</div><strong style={{...dsp,fontSize:28}}>{morning.phase==='recording'?'…':'—'}</strong></div>
   </div>
   {liveTrace?<LiveHeartRateTrace frame={liveTrace} compact/>:null}
   <div style={{fontSize:14,color:C.ash,textAlign:"left"}}>Received beat intervals · last {beats.length} (not ECG)</div>
   <style>{'@media (prefers-reduced-motion: no-preference) { .fighter-rr-beat { transition: transform 220ms ease-out; } }'}</style><svg viewBox="0 0 240 28" width="100%" height="28" role="img" aria-label="Received heartbeat intervals" style={{display:'block',marginTop:6}}>{beats.map((beat,i)=><rect key={beat.id} x={0} className="fighter-rr-beat" style={{transform:'translateX('+(240-(beats.length-i)*20+7)+'px)'}} y={28-Math.min(25,Math.max(5,beat.ms/70))} width="6" height={Math.min(25,Math.max(5,beat.ms/70))} rx="3" fill={C.accent} opacity={.25+.75*(i+1)/beats.length}/>)}</svg>
   <div style={{fontSize:14,color:C.ash}}>{morning.phase==='settling'?'Sit still and breathe normally.':'Keep still · HRV calculating'}</div>
   <Btn small s={full} on={cancelInline}>CANCEL SCAN</Btn>
  </div>:morningDone?<div style={{border:'1px solid '+C.line,borderRadius:14,padding:12}}>
    <div style={{color:C.accent,fontWeight:700}}>✓ Scan complete</div>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:8}}><div><Lab>Heart rate</Lab><strong style={{...dsp,fontSize:28}}>{rounded(morning.restingBpm)} bpm</strong></div><div><Lab>HRV</Lab><strong style={{...dsp,fontSize:28}}>{rounded(morning.rrRmssdMs)} ms</strong></div></div>
    {auditAllowed&&auditArmed?<div aria-label="Validation file" style={{display:'grid',gap:6,marginTop:8}}>
      {auditFile?<><Btn fill s={full} on={()=>exportAudit()}>EXPORT COMPARISON FILE</Btn><Btn small s={full} on={()=>exportAudit(true)}>COPY COMPARISON DATA</Btn><Note>Private beat data stays here until you save, retake or leave. You choose where to share it.</Note></>:<p role="alert">Complete beat data unavailable. Retake the validation scan.</p>}
      {auditShared?<p role="status">{auditShared}</p>:null}
    </div>:null}
    <Btn fill={!(auditAllowed&&auditArmed)} s={full} dis={busy||morningManualBlocked} on={saveMorning}>USE THESE READINGS</Btn><Btn small s={full} on={()=>publishMorning({phase:'idle'})}>RETAKE</Btn>
  </div>:<>
    {!scanRequested?<><Btn fill s={full} dis={busy||!!proof||state.closing||state.checkpointFault} on={()=>startInline(false)}>START SCAN</Btn>
    <div style={{fontSize:14,color:C.ash,textAlign:'center'}}>1 min settle · 2 min scan{connected&&reading?' · Strap connected':''}</div>
    {auditAllowed?<><Btn small s={full} dis={busy||!!proof||state.closing||state.checkpointFault} on={()=>startInline(true)}>START VALIDATION SCAN</Btn><div style={{fontSize:14,color:C.ash,textAlign:'center'}}>Keeps beat intervals for this scan only. Share after it finishes.</div></>:null}</>:<div aria-label="Scan waiting for signal" style={{border:'1px solid '+C.line,borderRadius:14,padding:12,textAlign:'center',background:C.card}}><div style={{color:C.ash,fontSize:15}}>Waiting for signal</div><div style={{...dsp,fontSize:52,color:C.ash}}>01:00</div><div style={{fontSize:14,color:C.ash}}>Countdown starts with your first valid heartbeat.</div></div>}
    {scanRequested?<><div role="status" style={{fontSize:15}}>{connected?'Waiting for a heartbeat…':connectionFailed?(label[state.phase]||'Could not connect.'):state.phase==='scan-finished'?(manualDeviceChoice?'Choose your strap':'Remembered strap not found'):'Connecting to your strap…'}</div>
      {manualDeviceChoice&&state.devices?.length&&!state.selectedId&&!state.closing?state.devices.map(d=><Btn small key={d.id} dis={busy} s={full} on={()=>call('connect',{deviceId:d.id,rememberMorningDevice:true})}>CONNECT {d.name}</Btn>):null}
      {connectionFailed?<Btn small s={full} dis={busy||state.closing} on={()=>{setScanRequested(false);call('close');}}>TRY AGAIN</Btn>:null}
      {state.phase==='scan-finished'&&(!state.devices?.length||!manualDeviceChoice)?<div role="status" style={{fontSize:14}}>Your strap was not found. Wet the pads and try again, or choose another strap.</div>:null}
      <Btn small s={full} on={cancelInline}>CANCEL SCAN</Btn></>:null}
    {morning.phase==='retake'?<div role="alert" style={{fontSize:15,color:C.warn}}>{morning.reason} Start again.</div>:null}
    {proof&&(!managedLinkedRecovery||!proof.workoutId||active)?<div role="status">{active?'Finish the current workout capture first.':<>
     <Note>{proof.reason==='phone-relaunched'?'Partial workout reading recovered after app closure.':'A previous workout reading is waiting.'} {proof.observedCount>0?'Save the received observations before scanning.':'No heart-rate observations were received.'}</Note>
     {proof.observedCount>0?<Btn small s={full} dis={busy} on={saveWorkout}>SAVE PREVIOUS WORKOUT HR</Btn>:proof.observedCount===0?<Btn small s={full} dis={busy} on={discardEmptyWorkout}>DISCARD EMPTY WORKOUT CAPTURE…</Btn>:null}
    </>}</div>:null}
    {checkpointWarning}
    {msg?<div role="status" style={{fontSize:14,color:C.accent}}>{msg}</div>:null}
    <details><summary style={{fontSize:14,color:C.ash,cursor:'pointer'}}>Connection details</summary>
     <p role="status">{label[state.phase]||'Connection unavailable'}</p>
     {connected?<><RejectionDetails counts={rejections} connected liveReading={!!reading}/><Btn small s={full} on={()=>call('close')}>DISCONNECT STRAP</Btn></>:null}
     {canScan?<Btn small s={full} on={()=>{setScanRequested(true);setManualDeviceChoice(true);call('scan');}}>CHOOSE ANOTHER STRAP</Btn>:null}
     <Note>RMSSD from recorded heartbeats. Not used for training advice yet. Not an ECG.</Note>
    </details>
  </>}
  {error?<p role="alert" style={{margin:0,color:C.warn,fontSize:15}}>{error}</p>:null}
 </section>;
 return <section aria-label="Chest strap readings" style={{marginTop:12}}>
  <Lab>Chest strap</Lab>
  <Note>Choose your strap. Readings stay on this phone.</Note>
  {checkpointWarning}
  <p role="status">{label[state.phase]||'Connection unavailable'}</p>
  {canScan?<Btn s={full} dis={busy} on={()=>call('scan')}>SCAN FOR CHEST STRAPS</Btn>:null}
  {allowed&&!state.checkpointFault&&!proof&&!state.selectedId&&!state.closing&&state.devices?.map(d=><Btn key={d.id} dis={busy} s={full} on={()=>call('connect',{deviceId:d.id})}>CONNECT {d.name}</Btn>)}
  {canScan&&state.phase==='scan-finished'&&!state.devices?.length?<Note>No strap found. Put it on, wet both pads, and close any other heart-rate app. Then scan again.</Note>:null}
  {state.phase==='scanning'?<Btn dis={busy} s={full} on={()=>call('close')}>STOP SCAN</Btn>:null}
  {reading&&connected&&!proof?<div style={{...dsp,fontSize:24,color:C.chalk}}>{reading.bpm} bpm observed</div>:null}
  {connected&&!proof?<RejectionDetails counts={rejections} connected liveReading={!!reading}/>:null}
  {connected&&!proof?<Btn dis={busy} s={full} on={()=>call('close')}>DISCONNECT STRAP</Btn>:null}
  {mode!=='workout'&&!workoutId&&connected&&!proof&&!morningActive&&!morningDone?<><Lab>Morning heart rate and RR variability</Lab><Note>Sit or lie still; settle one minute, then record for five minutes. Keep this screen open. Missing or poor-quality beat data requires retaking the entire reading.</Note><Btn dis={busy||!reading?.rr} s={full} on={beginMorning}>{onMorningReading?'START MORNING MEASUREMENT':'START MORNING READING'}</Btn></>:null}
  {morningActive?<><div role="status" data-testid="strap-morning-countdown">{morning.phase==='settling'?'Settle':'Recording'} · {strapCaptureSecondsRemaining(morning)} seconds left{onMorningReading?' · '+String(Math.floor(strapCaptureSecondsRemaining(morning)/60)).padStart(2,'0')+':'+String(strapCaptureSecondsRemaining(morning)%60).padStart(2,'0'):''}</div><Btn s={full} on={()=>interrupt('Reading cancelled.')}>CANCEL MORNING READING</Btn></>:null}
  {morning.phase==='retake'?<Note>{morning.reason}</Note>:null}
  {morningDone?<><Note>Resting HR {rounded(morning.restingBpm)} bpm · uncorrected RR RMSSD {rounded(morning.rrRmssdMs)} ms; not validated normal-beat HRV.</Note>{onMorningReading?<Note>Captured today · {Number.isFinite(morning.measuredAt)?new Date(morning.measuredAt).toLocaleString('en-GB'):'Timestamp unavailable'} · chest strap · unvalidated, display only. Review both values before filling the fields.</Note>:null}<Btn dis={busy||(!!onMorningReading&&morningManualBlocked)} s={full} on={saveMorning}>{onMorningReading?'USE THESE READINGS':'SAVE MORNING READING PRIVATELY'}</Btn><Btn dis={busy} s={full} on={()=>publishMorning({phase:'idle'})}>DISCARD MORNING READING</Btn></>:null}
  {mode!=='morning'&&allowed&&connected&&!proof&&!morningActive&&!morningDone?<><Lab>Workout heart rate</Lab><label style={{...bdy}}>Confirmed maximum HR (optional; don't guess)<input type="text" inputMode="numeric" value={max} onChange={e=>setMax(e.target.value)} style={{display:'block',width:'100%',minHeight:44}}/></label><Btn dis={busy} s={full} on={beginWorkout}>START WORKOUT HR CAPTURE</Btn><Note>Stop when finished; four-hour safeguard. Linked readings are checkpointed privately; a forced closure can leave a partial reading. Standalone unsaved observations may be lost. Gaps are never filled.</Note></>:null}
  {proof?<div><Lab>{active?'Workout capture running':'Workout capture finished'}</Lab>{workoutId&&proof.workoutId!==workoutId?<Note>This capture belongs to another workout and stays linked to it.</Note>:null}
   <div style={{...dsp,fontSize:24,color:C.chalk}}>{active&&proof.currentBpm!=null?rounded(proof.currentBpm)+' bpm':'No live reading'}</div>
   {workoutTrace?<LiveHeartRateTrace frame={workoutTrace} compact/>:null}
   <Note>{proof.observedCount} observations · sampled mean {rounded(proof.meanSampledBpm)} bpm · observed peak {rounded(proof.observedPeakBpm)} bpm</Note>
   <Note>{seconds(proof.sampledCoverageMs)} sampled of {seconds(proof.elapsedMs)} · {proof.interruptions} disconnects · {proof.invalidCount} invalid packets</Note>
   <RejectionDetails counts={proof.rejectionCounts} connected={active&&connected} liveReading={proof.currentBpm!=null} total={proof.invalidCount}/>
   {proof.confirmedMaxBpm==null?<Note>No confirmed maximum; no estimated 90% zone time.</Note>:<Note>Observed at or above 90%: {seconds(proof.atOrAbove90Ms)} · uncertain transitions {seconds(proof.uncertainTransitionMs)}</Note>}
   {active?<Btn dis={busy} s={full} on={()=>call('endWorkoutCapture')}>STOP WORKOUT HR CAPTURE</Btn>:<><Note>Review actual observations before saving. {proof.reason==='ended-by-athlete'?'Capture ended.':proof.reason==='phone-relaunched'?'Recovered partial reading after app closure. No missing observations were filled.':'Capture interruption: '+proof.reason}</Note><Btn dis={busy||proof.observedCount<1} s={full} on={saveWorkout}>SAVE WORKOUT HR PRIVATELY</Btn><Btn dis={busy} s={full} on={()=>call('acknowledgeWorkout',{sessionId:proof.sessionId})}>DISCARD WORKOUT READING</Btn></>}</div>:null}
  {error?<p role="alert">{error}</p>:null}{msg?<p role="status">{msg}</p>:null}
 </section>;
}
