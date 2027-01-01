import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,Note,C} from './ui.jsx';
import {saveAutomaticWorkoutHR} from './native-workout-heart-rate.js';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
const strapDefault=()=>registerPlugin('FighterHeartRate'),watchDefault=()=>registerPlugin('FighterWatch');
const valid=c=>c?.active===false&&typeof c.workoutId==='string'&&c.workoutId&&typeof c.sessionId==='string'&&c.sessionId;
function pendingItems(s,w){
 const a=s?.workoutProof,b=w?.capture,out=[];
 if(valid(a))out.push({sourceKind:'chest-strap',sessionId:a.sessionId,workoutId:a.workoutId,partial:a.reason==='phone-relaunched',empty:a.observedCount===0});
 if(valid(b)&&b.mode==='heart-rate')out.push({sourceKind:'apple-watch',sessionId:b.sessionId,workoutId:b.workoutId,partial:b.reason!==undefined&&b.reason!=='ended-by-athlete',empty:b.transferComplete===true&&!b.trace?.length&&!b.barSets?.length&&!b.motionTrials?.length});
 return out;
}
const sourceLabel=k=>k==='chest-strap'?'chest strap':'Apple Watch';
const actionLabel=(k,empty)=>empty?(k==='chest-strap'?'CLEAR EMPTY CHEST STRAP CAPTURE…':'CLEAR EMPTY WATCH CAPTURE…'):(k==='chest-strap'?'SAVE CHEST STRAP WORKOUT':'SAVE WATCH WORKOUT');
// Resolve actual stopped linked captures without changing either future source
// preference or any morning reading. No automatic switching or new capture.
export function PendingWorkoutHRRecovery({storage=globalThis.window?.storage,strapBridge:givenStrap,watchBridge:givenWatch}){
 const sb=useRef(givenStrap||strapDefault()).current,wb=useRef(givenWatch||watchDefault()).current;
 const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const live=useRef(false),inFlight=useRef(false),version=useRef(0),operation=useRef(false);
 const refresh=async()=>{
  if(inFlight.current||operation.current||sensorProfileReplacementPending())return;
  inFlight.current=true;const n=++version.current;
  try{
   const [s,w]=await Promise.allSettled([Promise.resolve().then(()=>sb.status()),Promise.resolve().then(()=>wb.status())]);
   if(live.current&&n===version.current&&!sensorProfileReplacementPending())setItems(old=>{
    // An unavailable status isn't proof the native receipt disappeared.
    const next=pendingItems(s.status==='fulfilled'?s.value:null,w.status==='fulfilled'?w.value:null);
    return [...next,...old.filter(x=>x.sourceKind==='chest-strap'?s.status==='rejected':w.status==='rejected')];
   });
  }finally{inFlight.current=false;}
 };
 useEffect(()=>{live.current=true;refresh();const timer=setInterval(refresh,2500);
  return()=>{live.current=false;version.current++;clearInterval(timer);};
 },[sb,wb]);
 const resolve=async item=>{
  if(operation.current||sensorProfileReplacementPending())return;
  if(item.empty&&!globalThis.confirm('Discard this empty workout capture? No heart-rate observations were recorded.'))return;
  operation.current=true;version.current++;setBusy(true);setError('');
  try{
   await saveAutomaticWorkoutHR(item.workoutId,{storage,strapBridge:sb,watchBridge:wb,cleanupAbandonedScan:false,expectedCapture:{sourceKind:item.sourceKind,sessionId:item.sessionId}});
   const state=await (item.sourceKind==='chest-strap'?sb:wb).status(),c=item.sourceKind==='chest-strap'?state.workoutProof:state.capture;
   if(c?.sessionId===item.sessionId&&live.current)setError('The previous workout capture is still pending. Keep the devices available and try again.');
  }catch(e){if(live.current)setError(e?.message||'Could not resolve the previous workout capture.');}
  finally{operation.current=false;if(live.current){setBusy(false);refresh();}}
 };
 if(!items.length||sensorProfileReplacementPending())return null;
 const conflict=items.some(x=>items.some(y=>y!==x&&y.workoutId===x.workoutId));
 return <section aria-label="Previous workout heart rate" style={{border:'1px solid '+C.line,borderRadius:12,padding:10,display:'grid',gap:6}}>
  <Note>{conflict?'Two heart-rate sources match the same previous workout. Both captures are being kept; resolve them in Measurements.':'Previous workout capture to finish before measuring.'}</Note>
  {!conflict&&items.map(item=><div key={item.sourceKind+'-'+item.sessionId}>
   <Note>{item.partial?'Partial ':''}{sourceLabel(item.sourceKind)} workout {item.partial?'recovered.': 'pending.'} {item.empty?'No observations received.':'Save the received observations privately.'}</Note>
   <Btn small s={{width:'100%'}} dis={busy} on={()=>resolve(item)}>{actionLabel(item.sourceKind,item.empty)}</Btn>
  </div>)}
  {error?<p role="alert" style={{fontSize:15,color:C.warn,margin:0}}>{error}</p>:null}
 </section>;
}
