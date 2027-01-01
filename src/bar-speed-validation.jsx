import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,C,Lab,Note,dsp,bdy} from './ui.jsx';
import {beginWatchCapture} from './native-watch.js';
import {firstTwo,knownIncompleteMotion,validWristRepTimeline} from './bar-speed-store.js';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
const lifts=[['bench','Bench press'],['squat','Squat'],['tbdl','Trap-bar deadlift']];
const full={width:'100%',marginTop:8};
const isTestCapture=c=>c?.mode==='wrist-motion'&&!c.workoutId;
const key=id=>String(id||'').toLowerCase();
// Only raw traces that match a set in this exact standalone capture may be exported.
const validBase64=(s,rowBytes)=>{
 if(s==='')return 0;
 if(typeof s!=='string'||s.length%4!==0||!(/^[A-Za-z0-9+/]+={0,2}$/).test(s))return null;
 const bytes=s.length/4*3-(s.endsWith('==')?2:s.endsWith('=')?1:0);
 return bytes>0&&bytes%rowBytes===0?bytes/rowBytes:null;
};
const rawSourceStatus=raw=>{
 if(!raw?.sourceTrace)return 'legacy-grid-only';
 const t=raw.sourceTrace,n=validBase64(t.data,24);
 if(t.version!==1||!Number.isInteger(t.sampleCount)||t.sampleCount<0||t.sampleCount>25000||!Number.isInteger(t.invalidCount)||t.invalidCount<0||t.invalidCount>1000||typeof t.truncated!=='boolean'||(t.sampleCount===0?t.data!=='' : n!==t.sampleCount))return 'invalid-source-trace';
 if(t.truncated||t.invalidCount>0||t.sampleCount<2)return 'incomplete-source-trace';
 if(raw.set?.motionEvidence?.sourceComplete!==true)return 'source-timing-not-confirmed';
 return 'source-callbacks-captured';
};
function uniqueObserved(sets){
 const byId=new Map();
 for(const s of Array.isArray(sets)?sets:[]){const id=key(s?.id);if(!id||!lifts.some(([lift])=>lift===s?.lift))continue;
  const prev=byId.get(id);
  if(!prev||prev.complete!==true&&s.complete===true)byId.set(id,s);
 }
 return byId;
}
export function selectedBarTestFiles(raw,sets){
 const observed=uniqueObserved(sets),input=typeof raw==='string'?JSON.parse(raw):raw;
 const byId=new Map(),ambiguous=new Set();
 for(const x of Array.isArray(input?.sets)?input.sets:[]){
  const id=key(x?.set?.id),s=observed.get(id),rows=validBase64(x?.data,10);
  if(!s||x.set.lift!==s.lift||x.version!==1||x.rate!==100||rows===null||rows>60000)continue;
  if(byId.has(id)){ambiguous.add(id);continue;}
  byId.set(id,x);
 }
 for(const id of ambiguous)byId.delete(id);
 const received=[...observed.keys()].flatMap(id=>byId.has(id)?[byId.get(id)]:[]);
 const status=[...observed.keys()].map(id=>{const s=observed.get(id),x=byId.get(id);return {lift:s.lift,complete:s.complete===true,edited:s.edited===true,detectedReps:Array.isArray(s.reps)?s.reps.length:null,rawReceived:!!x,rawComplete:!!x&&x.set.complete===true&&validBase64(x.data,10)>0,sourceTrace:x?rawSourceStatus(x):'not-received'};});
 const completeLifts=lifts.map(([id])=>id).filter(id=>status.some(s=>s.lift===id&&s.complete&&s.rawComplete));
 return {kind:'fighter-bar-speed-validation',version:1,expectedReps:3,sets:received,captureSummary:{observedSets:observed.size,rawFilesReceived:received.length,missingRawFiles:observed.size-received.length,missingCompletedLifts:lifts.map(([id])=>id).filter(id=>!completeLifts.includes(id)),setStatus:status}};
}
const sourceSay=s=>s==='source-callbacks-captured'?'Original callback trace received.':s==='legacy-grid-only'?'Legacy grid only; original callback timing unavailable.':s==='incomplete-source-trace'||s==='invalid-source-trace'?'Callback trace incomplete or invalid.':s==='source-timing-not-confirmed'?'Callback trace received; continuity not confirmed.':'';
export function BarSpeedValidation({bridge:given,storage=globalThis.window?.storage}){
 const bridge=useRef(given||registerPlugin('FighterWatch')).current;
 const [state,setState]=useState(null),[error,setError]=useState(''),[pollError,setPollError]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[files,setFiles]=useState(null);
 const pending=useRef(false),live=useRef(false),version=useRef(0);
 useEffect(()=>{let disposed=false,polling=false;live.current=true;
  const poll=async()=>{if(polling||pending.current)return;polling=true;const v=version.current;try{const s=await bridge.status();if(!disposed&&v===version.current&&!pending.current){setState(s);setPollError('');const c=s.capture;if(isTestCapture(c)){const sets=[...(c.barSets||[]),...(c.barProgress||[])];try{const raw=await bridge.barSetFiles();if(!disposed&&v===version.current&&!pending.current)setFiles({...selectedBarTestFiles(raw.json,sets),sessionId:c.sessionId});}catch{if(!disposed&&v===version.current&&!pending.current)setFiles(null);}}else setFiles(null);}}catch{if(!disposed)setPollError('Watch connection unavailable.');}finally{polling=false;}};
  poll();const timer=setInterval(poll,1000);return()=>{disposed=true;live.current=false;clearInterval(timer);};
 },[bridge]);
 const run=async fn=>{if(pending.current)return;pending.current=true;version.current++;setBusy(true);setError('');setMessage('');try{await fn();}catch(e){if(live.current)setError(e?.message||'Watch action failed.');}finally{pending.current=false;if(live.current)setBusy(false);}};
 const c=state?.capture,own=isTestCapture(c),sets=own?(c.barSets||[]):[],progress=own?(c.barProgress||[]):[];
 const canStart=state?.supported&&state.activated&&state.paired&&state.watchInstalled&&state.reachable&&!state.storageFault&&!c&&!sensorProfileReplacementPending();
 const start=()=>run(async()=>{setFiles(null);setState(await beginWatchCapture({bridge,storage,mode:'wrist-motion',replacementPending:sensorProfileReplacementPending}));});
 const stop=()=>run(async()=>setState(await bridge.stopSession({sessionId:c.sessionId})));
 const exportPayload=()=>{if(!own||files?.sessionId!==c.sessionId||!files.sets?.length)throw Error('Raw readings are still transferring. Keep both apps open.');const out=selectedBarTestFiles({sets:files.sets},[...sets,...progress]);if(!out.sets.length)throw Error('Raw readings are still transferring. Keep both apps open.');return JSON.stringify(out);};
 const share=()=>run(async()=>{const file=new File([exportPayload()],'fighter-bar-speed-validation.json',{type:'application/json'});if(!navigator.canShare?.({files:[file]})||!navigator.share)throw Error('File sharing is unavailable. Use Copy Test Data.');await navigator.share({files:[file]});setMessage('Test file shared.');});
 const copy=()=>run(async()=>{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable. Keep this test and use Export Test File.');await navigator.clipboard.writeText(exportPayload());setMessage('Test data copied. Paste it in chat.');});
 const currentFiles=own&&files?.sessionId===c.sessionId?files:null;
 const currentExport=selectedBarTestFiles(currentFiles&&{sets:currentFiles.sets},[...sets,...progress]);
 const summary=currentExport.captureSummary;
 const rawByID=new Map(currentExport.sets.map(x=>[key(x.set.id),x]));
 const partial=summary.missingRawFiles>0||summary.missingCompletedLifts.length>0;
 const missingNames=summary.missingCompletedLifts.map(id=>lifts.find(([lift])=>lift===id)?.[1]).filter(Boolean);
 return <section aria-label="Bar speed validation" data-testid="bar-speed-validation" style={{display:'grid',gap:8,margin:'12px 0'}}>
  <h3 style={{margin:0}}>Bar speed test</h3><Note>Three comfortable reps of each lift. Use a light bar. This separate test keeps motion data for a private comparison file, not your training log or weight changes.</Note>
  <div role="status" style={{...dsp,color:C.chalk,fontSize:18}}>{!state?'Checking Watch…':!state.supported?'Watch unavailable':!state.watchInstalled?'Install the Test Beta Watch app':!state.reachable?'Open Fighter BETA Watch':!c?'Watch connected':!own?'Previous capture needs finishing':c.active?(c.watchState==='motion-ready'?'Ready · choose a lift on your Watch':c.watchState==='error'||c.watchState==='permission-error'?'Watch could not start':'Open Fighter and tap START BAR SPEED'):'Test finished'}</div>
  {canStart?<Btn fill s={full} dis={busy} on={start}>START TEST</Btn>:null}
  {own&&c.active?<Note>On Watch: start the displayed lift, hold still until READY, do 3 reps, then END SET. The next lift appears automatically.</Note>:null}
  {lifts.map(([id,name])=>{const done=sets.filter(s=>s.lift===id).at(-1),pendingSet=progress.filter(s=>s.lift===id).sort((a,b)=>a.startedAt-b.startedAt).at(-1),active=pendingSet&&(!done||pendingSet.startedAt>done.startedAt)?pendingSet:null,s=active||done,sourceGap=s?.motionEvidence?.sourceComplete===false||(s?.motionEvidence?.sourceGapCount??0)>0,failed=knownIncompleteMotion(s),invalid=s&&!validWristRepTimeline(s),mean=done&&!active?firstTwo(done,3):null;return <div key={id} style={{background:C.raise,border:'1px solid '+C.line,borderRadius:12,padding:12}}>
   <Lab>{name}</Lab><div style={{...dsp,fontSize:22,color:C.chalk}}>{s?`${s.reps?.length||0} / 3 reps detected`:'Waiting for test'}</div>
   {s?.motionEvidence?<Note>{s.motionEvidence.movingSamples>5?'Movement detected':'Receiving motion data'} · {s.motionEvidence.sampleCount} samples</Note>:null}
   {!sourceGap&&Array.isArray(s?.filteredCandidates)?<div style={{...bdy,color:C.accent}}>Experimental count: {s.filteredCandidates.length} · not confirmed</div>:null}
   {!failed&&!invalid&&s?.reps?.length?<div style={{...bdy,color:C.chalk}}>{s.reps.map((r,i)=>`${i+1}: ${r.meanMps.toFixed(2)} m/s`).join(' · ')}{active?' · provisional':''}</div>:null}
   {mean!==null?<div style={{...dsp,color:C.accent,fontSize:20}}>First two: {mean.toFixed(2)} m/s · estimate</div>:null}
   {s?<Note>{sourceGap?'Motion data incomplete. No usable mean.':s.lost?(s.motionEvidence?.sourceComplete===true?'Motion captured; legacy tracking lost its reference. No usable mean.':'Signal interrupted. No usable mean.'):invalid?'Invalid motion timing or rep data. No usable speed.':active?'Set in progress or interrupted.':mean===null?'Rep count or quality did not pass.':'Count check passed; speed accuracy not yet verified.'} {rawByID.has(key(s.id))?'Raw file ready. '+(rawByID.get(key(s.id)).data===''?'No motion samples captured. ': '')+sourceSay(rawSourceStatus(rawByID.get(key(s.id)))):'Waiting for raw file.'}</Note>:null}
  </div>})}
  {own&&summary.observedSets>0?<Note><strong>Raw set files: {summary.rawFilesReceived} of {summary.observedSets} received.</strong> {summary.missingRawFiles>0?'Keep both apps open for the remaining files. ':''}{missingNames.length?'Complete raw test missing: '+missingNames.join(', ')+'. ':''}{partial?'An export now is only a partial test, not a full three-lift result.':'All three lifts have a completed raw capture. Rep count and speed remain unverified.'}</Note>:null}
  {own&&c.active?<><Note>End the current set on your Watch before finishing here. If the Watch cannot end it, finishing may leave that set incomplete.</Note><Btn s={full} dis={busy} on={stop}>FINISH TEST</Btn></>:null}
  {own&&currentExport.sets.length?<><Btn fill s={full} dis={busy} on={share}>EXPORT TEST FILE · {currentExport.sets.length}{partial?' (PARTIAL)':''}</Btn><Btn small s={full} dis={busy} on={copy}>COPY TEST DATA</Btn></>:null}
  {own&&!c.active?<><Note>Export first, then clear only this test to start another. Nothing is added to your training.</Note><Btn small s={full} dis={busy} on={()=>run(async()=>{const warning=partial?'This test is incomplete. Any files still queued may be lost. Clear this test anyway?':'Clear this test? Export it first if needed.';if(!globalThis.confirm(warning))return;setState(await bridge.discardSession({sessionId:c.sessionId}));setFiles(null);})}>CLEAR TEST…</Btn></>:null}
  {c&&!own?<Note>Finish the previous capture from its workout or Watch connection screen before starting this separate test. This test cannot stop, save or discard another capture.</Note>:null}
  {state?.storageFault?<p role="alert">Watch storage unavailable. Do not start another test.</p>:null}{error||pollError?<p role="alert">{error||pollError}</p>:null}{message?<p role="status">{message}</p>:null}
  <Note>Wrist speed is an unvalidated estimate until compared against a reference on the same reps.</Note>
 </section>;
}
