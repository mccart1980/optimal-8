import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,Note,C} from './ui.jsx';
import {saveAutomaticWorkoutHR,saveReceivedWatchWorkout} from './native-workout-heart-rate.js';
import {unresolvedLinkedBar} from './native-watch.js';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
const strapDefault=()=>registerPlugin('FighterHeartRate'),watchDefault=()=>registerPlugin('FighterWatch');
const valid=c=>c?.active===false&&typeof c.workoutId==='string'&&c.workoutId&&typeof c.sessionId==='string'&&c.sessionId;
function pendingItems(s,w){
 const a=s?.workoutProof,b=w?.capture,out=[];
 if(valid(a))out.push({sourceKind:'chest-strap',sessionId:a.sessionId,workoutId:a.workoutId,partial:a.reason==='phone-relaunched',empty:a.observedCount===0});
 if(valid(b)&&b.mode==='heart-rate')out.push({barPending:unresolvedLinkedBar(b),hasHR:!!b.trace?.length,sourceKind:'apple-watch',sessionId:b.sessionId,workoutId:b.workoutId,partial:b.reason!==undefined&&b.reason!=='ended-by-athlete',empty:b.transferComplete===true&&!unresolvedLinkedBar(b)&&!b.trace?.length&&!b.barSets?.length&&!b.motionTrials?.length,partialAvailable:(b.transferComplete!==true||unresolvedLinkedBar(b))&&!w.storageFault&&!(b.fitnessFinishRequested===true&&b.transferAcknowledged!==true)&&!!(b.trace?.length||b.barSets?.length||b.motionTrials?.length)});
 return out;
}
const sourceLabel=k=>k==='chest-strap'?'chest strap':'Apple Watch';
const actionLabel=(k,empty)=>empty?(k==='chest-strap'?'CLEAR EMPTY CHEST STRAP CAPTURE…':'CLEAR EMPTY WATCH CAPTURE…'):(k==='chest-strap'?'SAVE CHEST STRAP WORKOUT':'SAVE WATCH WORKOUT');
// Resolve actual stopped linked captures without changing either future source
// preference or any morning reading. No automatic switching or new capture.
export function PendingWorkoutHRRecovery({storage=globalThis.window?.storage,strapBridge:givenStrap,watchBridge:givenWatch}){
 const sb=useRef(givenStrap||strapDefault()).current,wb=useRef(givenWatch||watchDefault()).current;
 const [items,setItems]=useState([]),[faults,setFaults]=useState({strap:false,watch:false}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const live=useRef(false),inFlight=useRef(false),version=useRef(0),operation=useRef(false);
 const refresh=async()=>{
  if(inFlight.current||operation.current||sensorProfileReplacementPending())return;
  inFlight.current=true;const n=++version.current;
  try{
   const [s,w]=await Promise.allSettled([Promise.resolve().then(()=>sb.status()),Promise.resolve().then(()=>wb.status())]);
   if(live.current&&n===version.current&&!sensorProfileReplacementPending()){
    const ss=s.status==='fulfilled'&&s.value&&typeof s.value==='object'?s.value:null,ww=w.status==='fulfilled'&&w.value&&typeof w.value==='object'?w.value:null;
    setItems(old=>{
     // An unavailable status isn't proof the native receipt disappeared.
     return [...pendingItems(ss,ww),...old.filter(x=>x.sourceKind==='chest-strap'?!ss:!ww)];
    });
    setFaults(old=>({strap:ss?ss.checkpointFault===true&&!ss.workoutProof:old.strap,watch:ww?ww.storageFault===true:old.watch}));
   }
  }finally{inFlight.current=false;}
 };
 useEffect(()=>{live.current=true;refresh();const timer=setInterval(refresh,2500);
  return()=>{live.current=false;version.current++;clearInterval(timer);};
 },[sb,wb]);
 const resolve=async (item,partial=false)=>{
  if(operation.current||sensorProfileReplacementPending())return;
  if(partial&&!globalThis.confirm(item.barPending?'A bar set is unfinished or ambiguous. Save only the received heart rate and completed readings, then close this capture? Missing or unfinished bar readings will remain missing.':'The Watch has not confirmed every packet. Save only the readings received so far and close this capture? Missing readings will remain missing.'))return;
  if(item.empty&&!globalThis.confirm('Discard this empty workout capture? No heart-rate observations were recorded.'))return;
  operation.current=true;version.current++;setBusy(true);setError('');
  try{
   if(partial)await saveReceivedWatchWorkout(item.workoutId,{storage,strapBridge:sb,watchBridge:wb,sessionId:item.sessionId,confirmed:true});
   else await saveAutomaticWorkoutHR(item.workoutId,{storage,strapBridge:sb,watchBridge:wb,cleanupAbandonedScan:false,expectedCapture:{sourceKind:item.sourceKind,sessionId:item.sessionId}});
   const state=await (item.sourceKind==='chest-strap'?sb:wb).status(),c=item.sourceKind==='chest-strap'?state.workoutProof:state.capture;
   if(c?.sessionId===item.sessionId&&live.current)setError('The previous workout capture is still pending. Keep the devices available and try again.');
  }catch(e){if(live.current)setError(e?.message||'Could not resolve the previous workout capture.');}
  finally{operation.current=false;if(live.current){setBusy(false);refresh();}}
 };
 const discardFault=async()=>{
  if(operation.current||sensorProfileReplacementPending()||!globalThis.confirm('Discard the unreadable pending strap receipt only? This cannot be undone.'))return;
  operation.current=true;version.current++;setBusy(true);setError('');
  try{
   const current=await sb.status();
   if(!current?.checkpointFault||current.workoutProof||sensorProfileReplacementPending())throw Error('The pending receipt changed. Nothing was discarded.');
   await sb.discardInvalidCheckpoint({confirmed:true});
  }catch(e){if(live.current)setError(e?.message||'Could not clear the unreadable receipt.');}
  finally{operation.current=false;if(live.current){setBusy(false);refresh();}}
 };
 if((!items.length&&!faults.strap&&!faults.watch)||sensorProfileReplacementPending())return null;
 const conflict=items.some(x=>items.some(y=>y!==x&&y.workoutId===x.workoutId));
 return <section aria-label="Previous workout heart rate" style={{border:'1px solid '+C.line,borderRadius:12,padding:10,display:'grid',gap:6}}>
  {items.length?<Note>{conflict?'Two heart-rate sources match the same previous workout. Both captures are being kept; resolve them in Measurements.':'Previous workout capture to finish before measuring.'}</Note>:null}
  {faults.strap?<><Note>Private strap receipt unavailable. Retry or remove only the unreadable receipt before measuring.</Note><Btn small s={{width:'100%'}} dis={busy} on={discardFault}>DISCARD UNREADABLE STRAP RECEIPT…</Btn></>:null}
  {faults.watch?<Note>Watch capture storage unavailable. Keep previous readings pending until the Watch storage can be checked.</Note>:null}
  {!conflict&&items.map(item=><div key={item.sourceKind+'-'+item.sessionId}>
   <Note>{item.partial?'Partial ':''}{sourceLabel(item.sourceKind)} workout {item.partial?'recovered.': 'pending.'} {item.empty?'No observations received.':'Save the received observations privately.'}</Note>
   {!item.barPending||item.hasHR?<Btn small s={{width:'100%'}} dis={busy} on={()=>resolve(item)}>{item.barPending?'SAVE WATCH HEART RATE (KEEP BAR PENDING)':actionLabel(item.sourceKind,item.empty)}</Btn>:null}
   {item.barPending?<Note>Bar-speed capture remains pending. Confirm completed readings here or review the capture in Measurements. No unfinished set is treated as completed.</Note>:null}
   {item.partialAvailable?<Btn small s={{width:'100%',marginTop:6}} dis={busy} on={()=>resolve(item,true)}>SAVE RECEIVED WATCH READINGS…</Btn>:null}
  </div>)}
  {error?<p role="alert" style={{fontSize:15,color:C.warn,margin:0}}>{error}</p>:null}
 </section>;
}
