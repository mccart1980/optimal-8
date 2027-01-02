import React,{useState,useRef} from 'react';
import {registerPlugin} from '@capacitor/core';
import {C,Btn,Note,Lab,bdy} from './ui.jsx';
import {WATCH_LIFTS,WATCH_LIFT_STOP,bestTwo,slowed,firstTwo,knownIncompleteMotion,validWristRepTimeline,exactLink,linkedSets,useLinkedWatchSets,requestLinkedWatchSet} from './bar-speed-store.js';
const two=v=>v.toFixed(2);
const text={...bdy,fontSize:16,color:C.chalk};
export function SetLine({set,n,name=false}){
 const linked=!!set.link,best=linked||!validWristRepTimeline(set)?null:bestTwo(set.reps),drop=linked||!validWristRepTimeline(set)?null:slowed(set.reps);
 const title=name?WATCH_LIFTS[set.lift]+(linked?' · Set '+(set.link.setIndex+1):''):'Set '+n;
 if(knownIncompleteMotion(set)||!validWristRepTimeline(set))return <div data-testid="watch-set" style={{borderTop:'1px solid '+C.line,padding:'10px 0'}}><div style={text}><strong>{title}</strong> · {knownIncompleteMotion(set)?'Motion data incomplete':'Invalid motion timing or rep data'}</div><Note>No usable speed reading for this set.</Note></div>;
 return <div data-testid="watch-set" style={{borderTop:'1px solid '+C.line,padding:'10px 0'}}>
  <div style={text}><strong>{title}</strong> · {set.reps.length?set.reps.length+(set.reps.length===1?' rep':' reps')+' detected'+(best!==null?' · '+two(best)+' m/s, two fastest (legacy test)':''):set.motionEvidence?.sampleCount===0?'no motion samples received':set.motionEvidence?.movingSamples>5?'movement captured; no reps confirmed':'no reps counted'}</div>
  {set.reps.length?<div style={{...bdy,fontSize:14,color:C.ash}}>Each rep: {set.reps.map(r=>two(r.meanMps)).join(', ')}{drop!=null&&drop>0?' · last rep '+drop+'% slower than the first'+(drop>=WATCH_LIFT_STOP[set.lift]?' (stop line '+WATCH_LIFT_STOP[set.lift]+'%)':''):''}</div>:null}
  {name&&linked?<Note>First-two estimate is checked against the exact lift log, not inferred from this history.</Note>:null}
 </div>;
}
/* The phone's actual lift card asks for one exact set. Watch readings are
 * automatically displayed here, separate from the manual two-fastest benchmark.
 * No train/set record is altered and no automatic load advice is created. */
export function WatchSpeed({lift,workoutId,workoutPhase,exerciseId,setIndex=0,loadKg,loggedReps=null,logged=false,bridge:provided,storage=globalThis.window?.storage}){
 const bridge=useRef(provided||registerPlugin('FighterWatch')).current;
 const target={workoutId,exerciseId,lift,setIndex,loadKg};
 const snapshot=useLinkedWatchSets(target,{bridge,storage});
 const {capture,reachable,error}=snapshot,sets=linkedSets(snapshot.sets,target),progress=linkedSets(snapshot.progress,target);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const request=exactLink(capture?.barRequest,target)?capture.barRequest:null;
 const pending=request&&!sets.some(s=>s.link.id===request.id);
 const mismatchedRequest=capture?.barRequest&&!request&&capture.barRequest.workoutId===workoutId&&!capture.barSets?.some(s=>s.link?.id===capture.barRequest.id);
 const unique=sets.length===1?sets[0]:null;
 const mean=logged&&unique?firstTwo(unique,loggedReps):null;
 const active=progress.length===1?progress[0]:null;
 const incompleteActive=active&&knownIncompleteMotion(active),invalidActive=active&&!validWristRepTimeline(active);
 const provisional=active&&!incompleteActive&&!invalidActive?firstTwo({...active,complete:true},active.reps.length):null;
 const run=async fn=>{if(busy)return;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e?.message||'Watch action could not complete.');}finally{setBusy(false);}};
 return <div data-testid="watch-speed" style={{marginTop:10}}>
  <Lab>Bar speed · Watch test</Lab>
  <Note>First two reps · wrist estimate, not validated.</Note>
  {workoutPhase==='started'&&!logged&&!pending&&!mismatchedRequest&&!unique&&Number.isFinite(loadKg)?<Btn s={{width:'100%',marginTop:6}} dis={busy} on={()=>run(async()=>{await requestLinkedWatchSet({bridge,storage,target,workoutPhase});setMessage('Open Fighter on your Watch, accept the capture if asked, then START LINKED SET.');})}>CONFIRM {loadKg} KG · START WATCH SET {setIndex+1}</Btn>:null}
  {workoutPhase!=='started'&&!logged?<Note>Start your workout to measure this set.</Note>:null}
  {pending?<><Note>Requested set {setIndex+1} · {loadKg} kg. Start the linked set on your Watch, pause at each top, and tap END SET when finished.</Note>
   <Btn s={{width:'100%',marginTop:6}} dis={busy} on={()=>run(()=>bridge.cancelBarSet({sessionId:capture.sessionId,requestId:request.id}))}>CANCEL LINKED SET</Btn></>:null}
  {mismatchedRequest?<><Note>A linked request exists for another set or load. It cannot fill this reading.</Note><Btn s={{width:'100%',marginTop:6}} dis={busy} on={()=>run(()=>bridge.cancelBarSet({sessionId:capture.sessionId,requestId:capture.barRequest.id}))}>CANCEL OTHER LINKED SET</Btn></>:null}
  {pending&&active?<div data-testid="watch-live-reps"><Note>{Array.isArray(active.reps)?active.reps.length:0} detected so far. {incompleteActive?'Motion data incomplete. No usable speed reading.':invalidActive?'Invalid motion timing or rep data. No usable speed.':active.reps.length?active.reps.map(r=>two(r.meanMps)).join(', ')+' m/s · provisional'+(provisional!==null?' · first-two detected mean '+two(provisional)+' m/s (not recorded yet)':''):'Waiting for reps.'}</Note></div>:null}
  {unique?<><SetLine set={unique} n={setIndex+1}/>{!logged?<Note>Log the actual reps and weight normally to confirm the set. No speed needs copying.</Note>:null}</>:null}
  {sets.length>1?<Note>Several readings match this set. No automatic mean is shown.</Note>:null}
  {logged&&unique&&mean===null?<Note>First-two estimate unavailable: the detected reps are incomplete, edited, too slow, invalid or do not match the logged count.</Note>:null}
  {mean!==null?<div data-testid="watch-first-two" style={text}><strong>{two(mean)} m/s</strong> · first two detected reps (automatic diagnostic). {unique.reps.length} detected / {loggedReps} logged. Rep correspondence still unverified.</div>:null}
  {(message||error)?<Note>{message||(error?'Watch connection or private readings unavailable.':'')}</Note>:null}
  {!reachable&&workoutPhase==='started'&&!pending&&!message&&!error?<Note>Open Fighter on your Watch.</Note>:null}
  <details><summary>About this reading</summary><Note>Manual two-fastest benchmark stays separate. No weight changes. Reps slower than 0.25 m/s can be missed.</Note></details>
 </div>;
}
