import React,{useState} from 'react';
import {C,FS,RAD,SP} from './ui.jsx';
import {localPerformanceSummary} from './coach-performance-share.js';
const button={width:'100%',minHeight:48,font:'inherit',padding:8,background:C.raise,color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.s};
const primary={...button,background:C.accent,color:C.on};
export function ShareCoachPerformance({record,controller}){
 const [open,setOpen]=useState(false),[scope,setScope]=useState('counts'),[confirm,setConfirm]=useState(false),[remove,setRemove]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 let summary;try{summary=localPerformanceSummary(record,scope);}catch{return null;}
 const perform=async revoke=>{if(busy)return;setBusy(true);setNotice('');try{
  const request={assignmentId:record.plan.coachSource.assignment,sessionId:record.id,confirmed:true};
  if(revoke)await controller.coachRemoveLocalPerformance(request);else await controller.coachShareLocalPerformance({...request,scope});
  setNotice(revoke?'Shared training details removed.':'Selected training summary shared.');setOpen(false);setRemove(false);setConfirm(false);
 }catch{setNotice('Training summary could not be changed. Check the current coach connection and try again.');}finally{setBusy(false);}};
 return <section aria-label="Optional workout results sharing" style={{background:C.raise,borderRadius:RAD.s,padding:SP.x2,display:'grid',gap:SP.x2,fontSize:FS.body}}>
  <button type="button" style={button} disabled={busy} onClick={()=>{setOpen(x=>!x);setConfirm(false);setRemove(false);}}>{open?'CLOSE RESULTS SHARING':'SHARE TRAINING RESULTS'}</button>
  {open?<><p>Separate optional sharing with the coach assigned to this exact workout. Nothing is sent automatically.</p>
   <fieldset disabled={busy}><legend>What do you want to share?</legend>{[['counts','Sets completed versus planned'],['exercise-results','Set counts and exercise results (total reps and heaviest recorded external load)']].map(([v,t])=><label key={v} style={{display:'flex',gap:8,minHeight:44}}><input type="radio" name={'scope-'+record.id} checked={scope===v} onChange={()=>{setScope(v);setConfirm(false);}}/>{t}</label>)}</fieldset>
   <p><strong>{summary.setsDone} of {summary.setsPlanned} sets recorded</strong> · {summary.closedStatus==='stopped'?'Ended early':'Workout closed'}</p>
   {summary.results?.map(r=><p key={r.exerciseId}>{record.dose.blocks.find(b=>b.id===r.exerciseId)?.variant||record.dose.blocks.find(b=>b.id===r.exerciseId)?.library||r.exerciseId}: {r.setsDone} sets{r.totalReps!==null?' · '+r.totalReps+' reps':''}{r.maxKg!==null?' · '+r.maxKg+' kg heaviest logged':''}</p>)}
   <p>Your raw sets, private notes, reason for stopping, readiness, pain, heart rate, food, photos and medical data are not shared. You may remove this summary at any time.</p>
   <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>Share only the selected summary for this workout.</label>
   <button type="button" style={primary} disabled={busy||!confirm} onClick={()=>perform(false)}>CONFIRM SHARE RESULTS</button>
  </>:null}
  <button type="button" style={button} disabled={busy} onClick={()=>{setRemove(x=>!x);setOpen(false);setConfirm(false);}}>REMOVE SHARED RESULTS…</button>
  {remove?<><p>Remove this workout's shared summary from your coach. Your private log and separately shared completion status are not changed.</p><button type="button" style={button} disabled={busy} onClick={()=>perform(true)}>CONFIRM REMOVE RESULTS</button></>:null}
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
