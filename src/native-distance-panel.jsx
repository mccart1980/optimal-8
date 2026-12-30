import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,Note,Lab,C,RAD} from './ui.jsx';
import {diagnosticComparison,knownDistance,manualTrial,locationTrialActive,claimDistanceTrial,releaseDistanceTrial,ownsDistanceTrial} from './native-distance-trial.js';
import {workoutSpeechAllowed} from './sprint-voice-preview.js';
import {liftTempoActive} from './lift-tempo.js';
import {speakNativeInstruction,stopNativeSpeech} from './native-timekeeper.js';
const input={width:'100%',minHeight:44,fontSize:18,background:C.raise,color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.s,padding:8,boxSizing:'border-box'};
const full={width:'100%',marginTop:8};
const bridgeDefault=()=>registerPlugin('FighterDistance');
const fmt=n=>Number.isFinite(n)?n.toFixed(1):'—';
export function NativeDistancePanel({st={},blocked=false,bridge:providedBridge,speak:providedSpeak,clock=()=>performance.now()}){
 const bridge=useRef(providedBridge||bridgeDefault()).current;
 const [state,setState]=useState(null),[mode,setMode]=useState('manual'),[kind,setKind]=useState('sprint'),[ref,setRef]=useState(''),[manual,setManual]=useState(null);
 const [timing,setTiming]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[voiceError,setVoiceError]=useState('');
 const live=useRef(false),pending=useRef(false),version=useRef(0),startAt=useRef(null),current=useRef(null),voiceOwned=useRef(false),speechToken=useRef(0),owner=useRef({});
 const publish=s=>{current.current=s;if(live.current)setState(s);};
 const speech=async(text)=>{
  if(!workoutSpeechAllowed({native:true,spokenCues:st.spokenCues,startFinish:st.spokenStartFinish,kind:'start-end'})||blocked||liftTempoActive()||!ownsDistanceTrial(owner.current))return;
  const token=++speechToken.current;
  try{
   const play=providedSpeak||speakNativeInstruction;
   if(!live.current||speechToken.current!==token||!ownsDistanceTrial(owner.current)||liftTempoActive())return;
   voiceOwned.current=true;
   const result=await play(text,st.spokenVoice||'',true,st.spokenStyle||'motivational');
   if(live.current&&speechToken.current===token&&result?.started!==true)setVoiceError('The voice did not start. Follow the visual buttons.');
  }catch{if(live.current&&speechToken.current===token)setVoiceError('Voice unavailable. Follow the visual buttons.');}
 };
 const stopSpeech=()=>{
  speechToken.current++;
  if(voiceOwned.current&&!providedSpeak&&ownsDistanceTrial(owner.current)&&!liftTempoActive()){try{Promise.resolve(stopNativeSpeech()).catch(()=>{});}catch{}}
  voiceOwned.current=false;
 };
 const release=()=>{voiceOwned.current=false;releaseDistanceTrial(owner.current);};
 const abort=(reason)=>{
  if(!ownsDistanceTrial(owner.current))return;
  version.current++;startAt.current=null;setTiming(false);setManual(null);setError(reason);
  if(locationTrialActive(current.current?.phase)||pending.current){bridge.discard().catch(()=>{});publish({...current.current,phase:'interrupted',message:reason,result:null});}
  stopSpeech();release();
 };
 owner.current.cancel=abort;
 useEffect(()=>{
  live.current=true;let disposed=false,polling=false;
  const poll=async()=>{
   if(polling||pending.current)return;
   polling=true;const v=version.current;
   try{const s=await bridge.status();if(!disposed&&v===version.current&&!pending.current){if(ownsDistanceTrial(owner.current)&&startAt.current===null&&!locationTrialActive(s?.phase)){stopSpeech();release();}publish(s);}}
   catch{if(!disposed)setError('Outdoor location diagnostic unavailable in this build. Manual measurement remains available.');}
   finally{polling=false;}
  };
  poll();const timer=setInterval(poll,1000);
  const hidden=()=>{
   if(document.visibilityState!=='hidden')return;
   if(startAt.current!==null){startAt.current=null;setTiming(false);setManual(null);setError('Manual clock interrupted. Start a fresh attempt.');}
   if(locationTrialActive(current.current?.phase)){
    version.current++;bridge.discard().catch(()=>{});publish({...current.current,phase:'interrupted',message:'App left the foreground. Start a fresh trial.'});
   }
   stopSpeech();release();
  };
  document.addEventListener('visibilitychange',hidden);
  return()=>{disposed=true;live.current=false;version.current++;clearInterval(timer);document.removeEventListener('visibilitychange',hidden);startAt.current=null;stopSpeech();release();bridge.discard().catch(()=>{});};
 },[bridge]);
 useEffect(()=>{
  if(!blocked)return;
  if(startAt.current!==null){startAt.current=null;setTiming(false);setError('Workout timer took priority. Start a fresh attempt later.');}
  if(locationTrialActive(current.current?.phase)){
   version.current++;bridge.discard().catch(()=>{});publish({...current.current,phase:'interrupted',message:'Workout timer took priority.'});
  }
  stopSpeech();release();
 },[blocked,bridge]);
 async function run(method,speakOnSuccess=null){
  if(pending.current)return;
  if((blocked||liftTempoActive())&&!['discard','stop'].includes(method)){setError('Finish the existing workout timer or lift coach first.');return;}
  if(['arm','begin'].includes(method)&&!claimDistanceTrial(owner.current)){setError('Another distance trial is active.');return;}
  pending.current=true;const v=++version.current;setBusy(true);setError('');setVoiceError('');
  try{const s=await bridge[method]();if(live.current&&v===version.current){publish(s);if(speakOnSuccess)speech(speakOnSuccess);if(!locationTrialActive(s?.phase)&&method!=='authorize'){if(!speakOnSuccess)stopSpeech();release();}}else if(locationTrialActive(s?.phase))await bridge.discard();}
  catch(e){if(live.current&&v===version.current){setError(e?.message||'Location trial could not complete.');stopSpeech();release();}}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 const active=locationTrialActive(state?.phase);
 const result=state?.result;
 const comparison=diagnosticComparison(result,ref);
 const select=(next)=>{setMode(next);setManual(null);setError('');setVoiceError('');setRef('');};
 const manualConfirm=()=>{
  const m=manualTrial(ref);if(!m){setError('Enter a positive measured distance in metres.');return;}
  setManual(m);setError('');
 };
 const startClock=()=>{
  if(blocked||liftTempoActive()||knownDistance(ref)==null||startAt.current!==null||!claimDistanceTrial(owner.current))return;
  startAt.current=clock();setTiming(true);setManual(null);setError('');speech('Start when ready.');
 };
 const stopClock=()=>{
  if(startAt.current===null)return;
  const m=manualTrial(ref,clock()-startAt.current);
  startAt.current=null;setTiming(false);setManual(m);
  if(!m)setError('Timing attempt was invalid. Try again.');
  else speech('Finish. Ease down.');
  release();
 };
 return <section aria-label="Distance trials" data-testid="distance-trial" style={{marginTop:18}}>
  <Lab>Distance measurement trials</Lab>
  <Note>Use a helper or a fixed finish marker. Never operate the phone while sprinting or throwing. No camera required. Values stay in this screen; manually enter a verified distance into your workout if appropriate.</Note>
  <div role="group" aria-label="Distance trial type" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
   <Btn fill={mode==='manual'} dis={active||busy||timing} on={()=>select('manual')}>MARKED DISTANCE</Btn>
   <Btn fill={mode==='gps'} dis={active||busy||timing} on={()=>select('gps')}>OUTDOOR GPS TEST</Btn>
  </div>
  {blocked?<Note>Finish or close the current workout timer before starting a trial.</Note>:null}
  {mode==='manual'?<>
   <div role="group" aria-label="Manual measurement type" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:8}}>
    <Btn dis={timing} fill={kind==='sprint'} on={()=>{setKind('sprint');setManual(null);setRef('');}}>SPRINT</Btn>
    <Btn dis={timing} fill={kind==='throw'} on={()=>{setKind('throw');setManual(null);setRef('');}}>THROW</Btn>
   </div>
   <Note>{kind==='sprint'?'Enter a physically marked or taped distance. A helper can optionally start and stop the trial clock. This is hand timing, not electronic timing or measured position.':'Measure from the specified throwing line to the first landing point with a tape or marked course; do not turn steps or GPS into a claimed short throw distance.'}</Note>
   <label>Confirmed marked or taped distance (m)<input style={input} aria-label="Confirmed marked or taped distance" inputMode="decimal" value={ref} disabled={timing} onChange={e=>{setRef(e.target.value);setManual(null);}}/></label>
   {!timing?<Btn s={full} dis={knownDistance(ref)==null} on={manualConfirm}>CONFIRM MANUAL DISTANCE</Btn>:null}
   {kind==='sprint'&&!timing?<Btn s={full} dis={blocked||knownDistance(ref)==null} on={startClock}>START HELPER CLOCK</Btn>:null}
   {timing?<><Note>Helper clock running. The next prompt comes only when your helper stops it at the finish.</Note><Btn s={full} on={stopClock}>STOP AT FINISH</Btn><Btn s={full} on={()=>{startAt.current=null;setTiming(false);setManual(null);stopSpeech();release();}}>CANCEL CLOCK</Btn></>:null}
   {manual?<div role="status" data-testid="manual-distance-result"><Note>Manual distance: {fmt(manual.metres)} m{manual.elapsedSeconds!=null?' · hand-timed '+fmt(manual.elapsedSeconds)+' s':''}. Not an automatically measured result.</Note></div>:null}
  </>:<>
   <Note>For a straight, open-sky outdoor course of at least 100 m. Phone location is an unvalidated estimate; short sprints (5–20 m), throws, indoor runs and measured distance speech are not supported by GPS here. Keep the app foregrounded; stopping or losing location interrupts the trial.</Note>
   <label>Optional measured reference course (m)<input style={input} aria-label="Measured reference course" inputMode="decimal" value={ref} disabled={active} onChange={e=>setRef(e.target.value)}/></label>
   {!state?<Note>Checking location permission…</Note>:state.authorization==='notDetermined'?<Btn s={full} dis={busy||blocked} on={()=>run('authorize')}>ALLOW FOREGROUND LOCATION</Btn>:state.authorization!=='precise'?<Note>Precise location access is unavailable. Enable it in iPhone Settings only if you want this diagnostic, or use Marked Distance.</Note>:null}
   {state?.authorization==='precise'&&!active?<Btn s={full} dis={busy||blocked} on={()=>run('arm')}>FIND STARTING FIX</Btn>:null}
   {state?.phase==='arming'?<Note>Stand still on your known starting mark. Waiting for a fresh accurate fix.</Note>:null}
   {state?.phase==='ready'?<><Note>Starting fix available; reported accuracy radius {fmt(state.accuracyM)} m. Begin only when you are ready.</Note><Btn s={full} dis={busy||blocked} on={()=>run('begin','Start when ready.')}>BEGIN OUTDOOR TRIAL</Btn></>:null}
   {state?.phase==='recording'?<><Note>Location diagnostic running. Accepted fixes {state.accepted||0}; rejected {state.rejected||0}. No live distance is trusted for voice cues.</Note><Btn s={full} dis={busy} on={()=>run('stop','Finish. Ease down.')}>STOP AT FINISH</Btn></>:null}
   {active||result?<Btn s={full} dis={busy} on={()=>run('discard')}>DISCARD TRIAL</Btn>:null}
   {state?.message?<Note>{state.message}</Note>:null}
   {result?<div role="status" data-testid="gps-distance-result">
    {comparison?<Note>Unvalidated straight-line estimate: {fmt(comparison.straightLineM)} m. Sampled path: {fmt(comparison.pathM)} m.{comparison.referenceM!=null?' Marked reference: '+fmt(comparison.referenceM)+' m. Difference: '+fmt(comparison.differenceM)+' m.':''}</Note>:<Note>Distance withheld: {result.reason||'Insufficient valid location evidence.'} Confirm a marked distance instead.</Note>}
    <Note>Fixes accepted {result.accepted||0}; rejected {result.rejected||0}; gaps {result.gaps||0}; coverage {Number.isFinite(result.coverage)?Math.round(result.coverage*100)+'%':'unknown'}. Endpoint reported radius sum {fmt(result.endpointRadiusSumM)} m (not a guaranteed error bound).</Note>
   </div>:null}
   <Note>{state?.variant==='beta'?'Development beta only. ':''}No route, coordinates or result is written to your profile, backups, Apple Health or server. Closing this screen discards the diagnostic. Compare repeat trials against a physical reference before trusting them.</Note>
  </>}
  {error?<Note>{error}</Note>:null}{voiceError?<Note>{voiceError}</Note>:null}
 </section>;
}
