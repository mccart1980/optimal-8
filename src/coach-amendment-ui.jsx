import React,{useEffect,useRef,useState} from 'react';
import {C,Btn,Note,Lab,FS,RAD} from './ui.jsx';
import {verifiedCoachManifest} from './coach-manifest-contract.js';
import {verifyCoachDigest} from './coach-local-activation.js';
import {coachEditableBlock,coachAlternatives} from './coach-adjustments.js';
import {focusDelivery,focusGoalUnavailable} from './adaptive-focus-delivery.js';
const field={display:'block',width:'100%',minHeight:48,boxSizing:'border-box',fontSize:FS.body,color:C.chalk,background:C.raise,border:'1px solid '+C.line,borderRadius:RAD.s,padding:8};
const reasons={equipment:'Equipment changed','training-review':'Training review','visit-workload':'Adjust workout workload',time:'Available workout time'};
const caption=b=>(b.variant||b.library)+' · '+b.sets+' sets · '+b.reps.join('–')+' reps · '+b.restSeconds+'s rest';
export function CoachAmendmentPanel({controller,team,athlete,week,days=[],today,refreshKey,busy}){
 const [from,setFrom]=useState(''),[base,setBase]=useState(null),[exercise,setExercise]=useState(''),[change,setChange]=useState(''),[reason,setReason]=useState(''),[draft,setDraft]=useState(null),[working,setWorking]=useState(false),[message,setMessage]=useState(''),[confirm,setConfirm]=useState(false),[acceptLimited,setAcceptLimited]=useState(false);
 const generation=useRef(0);
 const dates=days.filter(d=>d.date>today&&d.assignment?.prescription==='full'&&['gym','gym-and-sport'].includes(d.kind));
 useEffect(()=>{generation.current++;setFrom('');setBase(null);setDraft(null);setExercise('');setChange('');setReason('');setConfirm(false);setAcceptLimited(false);setWorking(false);setMessage('');return()=>{generation.current++;};},[controller,team,athlete,week,refreshKey]);
 const disabled=busy||working;
 const clearDraft=()=>{setDraft(null);setConfirm(false);setAcceptLimited(false);setMessage('');};
 const session=base?.plan.sessions.find(s=>s.date===from),old=session?.blocks.find(b=>b.id===exercise),alternatives=old?coachAlternatives(base.plan.manifest,session,old):[];
 const edited=draft?.plan.sessions.find(s=>s.date===from),newBlock=edited?.blocks.find(b=>b.id===(change==='minus'||change==='plus'?exercise:change));
 async function load(){
  if(disabled||!from)return;const g=++generation.current;setWorking(true);setBase(null);clearDraft();setExercise('');setChange('');setReason('');
  try{const r=await controller.coachAmendmentBase({team,athlete,from});const plan=verifiedCoachManifest(r.plan);await verifyCoachDigest(plan.manifest,plan.manifestSha256);if(g===generation.current&&r.from===from)setBase({assignment:r.assignment,plan});}catch{if(g===generation.current)setMessage('Future workout unavailable. Refresh the athlete week.');}finally{if(g===generation.current)setWorking(false);}
 }
 const request=()=>({team,athlete,baseAssignment:base.assignment,from,adjustment:{date:from,exerciseId:exercise,...(change==='minus'?{delta:-1}:change==='plus'?{delta:1}:{replacement:change})},reason});
 async function preview(){
  if(disabled||!base||!old||!change||!reason)return;const g=++generation.current;setWorking(true);clearDraft();
  const q=request();
  try{const r=await controller.coachPreviewAmendment(q),plan=verifiedCoachManifest(r.plan);await verifyCoachDigest(plan.manifest,plan.manifestSha256);const a=plan.manifest.coachAmendment;if(!a||a.baseAssignment!==base.assignment||a.baseManifestSha256!==base.plan.manifestSha256||a.from!==from||a.reason!==reason||JSON.stringify(plan.manifest.coachAdjustments)!==JSON.stringify([q.adjustment])||!!focusDelivery(plan.manifest)?.limited!==r.limited)throw Error('Amendment review could not be verified.');if(g===generation.current)setDraft({plan,limited:r.limited,request:q});}catch(e){if(g===generation.current)setMessage(e.message||'Change does not fit this workout.');}finally{if(g===generation.current)setWorking(false);}
 }
 async function propose(){
  if(disabled||!draft||!confirm||draft.limited&&!acceptLimited||!newBlock||focusGoalUnavailable(draft.plan.manifest))return;
  const g=++generation.current;setWorking(true);setMessage('');
  try{await controller.coachProposeAmendment({...draft.request,reviewedDigest:draft.plan.manifestSha256,confirmed:true,acceptLimited});if(g===generation.current){setDraft(null);setBase(null);setFrom('');setMessage('Revised programme proposed. The athlete must accept and select it; no workout has been changed automatically.');}}catch(e){if(g===generation.current){setDraft(null);setMessage(e.message||'The revised programme could not be proposed.');}}finally{if(g===generation.current)setWorking(false);}
 }
 return <section aria-label="Amend a future workout" style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10,fontSize:FS.body}}>
  <Lab>Adjust a future workout</Lab><Note>One suitable resistance exercise change. Only a future selected workout can be amended; today's and earlier work stays exactly as it was. The athlete accepts and selects the new version.</Note>
  {!dates.length?<Note>No eligible future selected gym workout in this week.</Note>:<>
   <label>Future workout date<select aria-label="Future workout date" style={field} value={from} disabled={disabled} onChange={e=>{setFrom(e.target.value);setBase(null);clearDraft();}}><option value="">Choose a date</option>{dates.map(d=><option key={d.date} value={d.date}>{d.date}</option>)}</select></label>
   <Btn dis={disabled||!from} on={load}>LOAD FUTURE WORKOUT</Btn>
   {session?<><label>Resistance exercise<select aria-label="Future workout exercise" style={field} disabled={disabled} value={exercise} onChange={e=>{setExercise(e.target.value);setChange('');clearDraft();}}><option value="">Choose an exercise</option>{session.blocks.filter(b=>coachEditableBlock(session,b)).map(b=><option key={b.id} value={b.id}>{caption(b)}</option>)}</select></label>
   {old?<><label>Change<select aria-label="Future workout change" style={field} disabled={disabled} value={change} onChange={e=>{setChange(e.target.value);clearDraft();}}><option value="">Choose change</option>{old.sets>1?<option value="minus">Reduce by one set</option>:null}{old.sets<4&&Object.values(base.plan.manifest.profile.combat).every(x=>x==='none')?<option value="plus">Add one set if permitted</option>:null}{alternatives.map(x=><option key={x.id} value={x.id}>Swap to {x.name}</option>)}</select></label>
   <label>Reason<select aria-label="Reason for workout change" style={field} disabled={disabled} value={reason} onChange={e=>{setReason(e.target.value);clearDraft();}}><option value="">Choose reason</option>{Object.entries(reasons).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
   <Btn fill dis={disabled||!change||!reason} on={preview}>PREVIEW FUTURE CHANGE</Btn></>:null}</>:null}
   {draft&&newBlock?<div aria-label="Review future workout change" style={{background:C.raise,padding:10,borderRadius:RAD.s,marginTop:8}}>
    <strong>{from} · {reasons[reason]}</strong><p>Before: {caption(old)}</p><p>After: {caption(newBlock)}</p><p>Workout time: {session.plannedMinutes} → {edited.plannedMinutes} of {session.minutes} min.</p><Note>Every other prescribed workout is unchanged. Choose a fresh manageable load if exercise changes; full preparation and rest retained.</Note>
    {draft.limited?<label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={acceptLimited} onChange={e=>setAcceptLimited(e.target.checked)}/>I have reviewed the revised programme's limitations.</label>:null}
    <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>Review this exact future change and propose it to the athlete.</label>
    <Btn fill dis={disabled||!confirm||draft.limited&&!acceptLimited||focusGoalUnavailable(draft.plan.manifest)} on={propose}>PROPOSE FUTURE CHANGE</Btn>
   </div>:null}
  </>}
  {working?<Note>Checking the exact programme…</Note>:null}{message?<p role="status">{message}</p>:null}
 </section>;
}
