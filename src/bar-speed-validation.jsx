import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,C,Lab,Note,dsp,bdy} from './ui.jsx';
import {beginWatchCapture,saveWatchCapture} from './native-watch.js';
import {firstTwo,knownIncompleteMotion} from './bar-speed-store.js';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
import {BetaWristDiagnosticHistory} from './beta-wrist-diagnostic-history.jsx';
const lifts=[['bench','Bench press'],['squat','Squat'],['tbdl','Trap-bar deadlift']];
const full={width:'100%',marginTop:8};
const isTestCapture=c=>c?.mode==='wrist-motion'&&!c.workoutId;
const key=id=>String(id||'').toLowerCase();
// Only traces explicitly belonging to this standalone test can be exported.
export function selectedBarTestFiles(raw,sets){
 const ids=new Set(sets.map(s=>key(s.id)).filter(Boolean));
 const input=typeof raw==='string'?JSON.parse(raw):raw;
 return {kind:'fighter-bar-speed-validation',version:1,expectedReps:3,sets:(input?.sets||[]).filter(x=>ids.has(key(x?.set?.id)))};
}
export function BarSpeedValidation({bridge:given,storage=globalThis.window?.storage}){
 const bridge=useRef(given||registerPlugin('FighterWatch')).current;
 const [state,setState]=useState(null),[error,setError]=useState(''),[pollError,setPollError]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[files,setFiles]=useState(null);
 const pending=useRef(false),live=useRef(false),version=useRef(0);
 useEffect(()=>{let disposed=false,polling=false;live.current=true;
  const poll=async()=>{if(polling||pending.current)return;polling=true;const v=version.current;try{const s=await bridge.status();if(!disposed&&v===version.current&&!pending.current){setState(s);setPollError('');const c=s.capture;if(isTestCapture(c)){const sets=[...(c.barSets||[]),...(c.barProgress||[])];try{const raw=await bridge.barSetFiles();if(!disposed&&v===version.current&&!pending.current)setFiles({...selectedBarTestFiles(raw.json,sets),sessionId:c.sessionId});}catch{if(!disposed)setFiles(null);}}else setFiles(null);}}catch{if(!disposed)setPollError('Watch connection unavailable.');}finally{polling=false;}};
  poll();const timer=setInterval(poll,1000);return()=>{disposed=true;live.current=false;clearInterval(timer);};
 },[bridge]);
 const run=async fn=>{if(pending.current)return;pending.current=true;version.current++;setBusy(true);setError('');setMessage('');try{await fn();}catch(e){if(live.current)setError(e?.message||'Watch action failed.');}finally{pending.current=false;if(live.current)setBusy(false);}};
 const c=state?.capture,own=isTestCapture(c),sets=own?(c.barSets||[]):[],progress=own?(c.barProgress||[]):[];
 const canStart=state?.supported&&state.activated&&state.paired&&state.watchInstalled&&state.reachable&&!state.storageFault&&!c&&!sensorProfileReplacementPending();
 const start=()=>run(async()=>{setFiles(null);setState(await beginWatchCapture({bridge,storage,mode:'wrist-motion',replacementPending:sensorProfileReplacementPending}));});
 const stop=()=>run(async()=>setState(await bridge.stopSession({sessionId:c.sessionId})));
 const exportPayload=()=>{if(!own||files?.sessionId!==c.sessionId||!files.sets?.length)throw Error('Raw readings are still transferring. Keep both apps open.');const {sessionId,...out}=files;return JSON.stringify(out);};
 const share=()=>run(async()=>{const file=new File([exportPayload()],'fighter-bar-speed-validation.json',{type:'application/json'});if(!navigator.canShare?.({files:[file]})||!navigator.share)throw Error('File sharing is unavailable. Use Copy Test Data.');await navigator.share({files:[file]});setMessage('Test file shared.');});
 const copy=()=>run(async()=>{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable. Keep this test and use Export Test File.');await navigator.clipboard.writeText(exportPayload());setMessage('Test data copied. Paste it in chat.');});
 const rawIds=new Set((files?.sets||[]).map(x=>key(x.set.id)));
 return <section aria-label="Bar speed validation" data-testid="bar-speed-validation" style={{display:'grid',gap:8,margin:'12px 0'}}>
  <h3 style={{margin:0}}>Bar speed test</h3><Note>Three comfortable reps of each lift. Use a light bar. This separate test keeps motion data for a private comparison file, not your training log or weight changes.</Note>
  <div role="status" style={{...dsp,color:C.chalk,fontSize:18}}>{!state?'Checking Watch…':!state.supported?'Watch unavailable':!state.watchInstalled?'Install the Test Beta Watch app':!state.reachable?'Open Fighter BETA Watch':!c?'Watch connected':!own?'Previous capture needs finishing':c.active?(c.watchState==='motion-ready'?'Ready · choose a lift on your Watch':c.watchState==='error'||c.watchState==='permission-error'?'Watch could not start':'Open Fighter and tap START BAR SPEED'):'Test finished'}</div>
  {canStart?<Btn fill s={full} dis={busy} on={start}>START TEST</Btn>:null}
  {own&&c.active?<Note>On Watch: start the displayed lift, hold still until READY, do 3 reps, then END SET. The next lift appears automatically.</Note>:null}
  {lifts.map(([id,name])=>{const done=sets.filter(s=>s.lift===id).at(-1),pendingSet=progress.filter(s=>s.lift===id).sort((a,b)=>a.startedAt-b.startedAt).at(-1),active=pendingSet&&(!done||pendingSet.startedAt>done.startedAt)?pendingSet:null,s=active||done,sourceGap=s?.motionEvidence?.sourceComplete===false||(s?.motionEvidence?.sourceGapCount??0)>0,failed=knownIncompleteMotion(s),mean=done&&!active?firstTwo(done,3):null;return <div key={id} style={{background:C.raise,border:'1px solid '+C.line,borderRadius:12,padding:12}}>
   <Lab>{name}</Lab><div style={{...dsp,fontSize:22,color:C.chalk}}>{s?`${s.reps?.length||0} / 3 reps detected`:'Waiting for test'}</div>
   {s?.motionEvidence?<Note>{s.motionEvidence.movingSamples>5?'Movement detected':'Receiving motion data'} · {s.motionEvidence.sampleCount} samples</Note>:null}
   {!sourceGap&&Array.isArray(s?.filteredCandidates)?<div style={{...bdy,color:C.accent}}>Experimental count: {s.filteredCandidates.length} · not confirmed</div>:null}
   {!failed&&s?.reps?.length?<div style={{...bdy,color:C.chalk}}>{s.reps.map((r,i)=>`${i+1}: ${r.meanMps.toFixed(2)} m/s`).join(' · ')}{active?' · provisional':''}</div>:null}
   {mean!==null?<div style={{...dsp,color:C.accent,fontSize:20}}>First two: {mean.toFixed(2)} m/s · estimate</div>:null}
   {s?<Note>{sourceGap?'Motion data incomplete. No usable mean.':s.lost?(s.motionEvidence?.sourceComplete===true?'Motion captured; legacy tracking lost its reference. No usable mean.':'Signal interrupted. No usable mean.'):active?'Set in progress or interrupted.':mean===null?'Rep count or quality did not pass.':'Count check passed; speed accuracy not yet verified.'} {rawIds.has(key(s.id))?'Raw file ready.':'Waiting for raw file.'}</Note>:null}
  </div>})}
  {own&&c.active?<Btn s={full} dis={busy} on={stop}>FINISH TEST</Btn>:null}
  {own&&files?.sessionId===c.sessionId&&files?.sets?.length?<><Btn fill s={full} dis={busy} on={share}>EXPORT TEST FILE · {files.sets.length}</Btn><Btn small s={full} dis={busy} on={copy}>COPY TEST DATA</Btn></>:null}
  {own&&!c.active?<><Note>Export first, then clear only this test to start another. Nothing is added to your training.</Note><Btn small s={full} dis={busy} on={()=>run(async()=>{if(!files?.sets?.length&&!globalThis.confirm('Clear this test without exporting its readings?'))return;if(files?.sets?.length&&!globalThis.confirm('Clear this test? Export it first if needed.'))return;setState(await bridge.discardSession({sessionId:c.sessionId}));setFiles(null);})}>CLEAR TEST…</Btn></>:null}
  {c&&!own?<><Note>Finish the previous Watch capture before starting this separate test.</Note>{c.active?<Btn s={full} dis={busy} on={stop}>STOP PREVIOUS CAPTURE</Btn>:<>{c.trace?.length||c.barSets?.length||c.motionTrials?.length?<Btn s={full} dis={busy} on={()=>run(async()=>{setState(await saveWatchCapture({bridge,storage,sessionId:c.sessionId,replacementPending:sensorProfileReplacementPending}));setMessage('Previous readings saved privately.');})}>SAVE PREVIOUS READINGS</Btn>:<Btn s={full} dis={busy} on={()=>run(async()=>{if(globalThis.confirm('Discard this empty previous capture?'))setState(await bridge.discardSession({sessionId:c.sessionId}));})}>DISCARD EMPTY CAPTURE…</Btn>}</>}</>:null}
  {state?.storageFault?<p role="alert">Watch storage unavailable. Do not start another test.</p>:null}{error||pollError?<p role="alert">{error||pollError}</p>:null}{message?<p role="status">{message}</p>:null}
  <Note>Wrist speed is an unvalidated estimate until compared against a reference on the same reps.</Note>
  <BetaWristDiagnosticHistory storage={storage}/>
 </section>;
}
