// Athlete-only panels: what each coach can see right now, and the accepted
// programmes the athlete keeps after a coaching link ends. Development
// preview against the synthetic service. Nothing is fetched until opened,
// and nothing changes without an explicit confirmed choice.
import React,{useLayoutEffect,useRef,useState} from 'react';
import {C,Btn,Lab,Note,bdy,RAD,FS} from './ui.jsx';
import {CoachManifestPreview} from './coach-manifest-preview-ui.jsx';

const box={background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:14,marginBottom:10};
const item={...bdy,fontSize:FS.body,color:C.chalk,borderTop:'1px solid '+C.line,padding:'10px 0',marginTop:10};
const input={width:'100%',minHeight:48,border:'1px solid '+C.line,background:C.raise,color:C.chalk,borderRadius:RAD.s,padding:10,boxSizing:'border-box',fontSize:16};
const dateOf=t=>new Date(t).toLocaleDateString('en-GB',{dateStyle:'medium'});
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const sentence=m=>/[.!?]$/.test(m)?m:m+'.';
export const endedReason={'athlete-left':'You left the team','coach-removed':'The coach removed you from the team','coach-account-deleted':'The coach closed their account','link-ended':'The coaching link ended'};
const resultDetail={'set-counts':'sets done only','exercise-totals':'sets, total reps and top weight per exercise'};

// parentBusy: the Coach Mode screen is still loading or saving. Opening or
// acting then would be closed again by its refresh, so the buttons wait.
export function CoachSharingPanel({controller,refreshKey,parentBusy=false}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(null);
 const generation=useRef(0),locked=busy||parentBusy;
 const reset=()=>{generation.current++;setOpen(false);setData(null);setBusy(false);setError('');setNotice('');setConfirm(null);};
 // Invalidate before an enabled button can be tapped after a parent refresh.
 useLayoutEffect(()=>{reset();return()=>{generation.current++;};},[controller,refreshKey]);
 const load=async(message='')=>{
  const gen=++generation.current;setBusy(true);setError('');
  try{const result=await controller.coachSharingMine();if(gen!==generation.current)return;setData(result);setNotice(message);}
  catch(e){if(gen===generation.current){setData(null);setError('Sharing details unavailable. Check your sign-in and try again.');}}
  finally{if(gen===generation.current)setBusy(false);}
 };
 const withdraw=async()=>{
  const request=confirm;if(!request||busy||parentBusy)return;const gen=++generation.current;setBusy(true);setError('');
  try{const result=await controller.coachSharingWithdraw({team:request.team,scopes:request.scopes,confirmed:true});if(gen!==generation.current)return;setConfirm(null);
   await load('Withdrawn: '+plural(result.results,'shared result')+' and '+plural(result.completions,'workout report')+'. You are still on the team.');}
  catch(e){if(gen===generation.current){setBusy(false);setError('Unable to confirm withdrawal. Refresh to check what is shared.');}}
 };
 return <section aria-label="What I share with coaches" style={box}>
  <Lab>What I share</Lab>
  <Note>What each connected coach can see right now. Nothing changes unless you choose it here.</Note>
  {!open?<Btn dis={parentBusy} s={{width:'100%'}} on={()=>{setOpen(true);load();}}>SEE WHAT I SHARE</Btn>:<>
  <Btn s={{width:'100%'}} on={reset}>HIDE WHAT I SHARE</Btn>
  {busy?<Note>Checking what is shared…</Note>:null}{error?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{error}</p>:null}{notice?<p role="status" style={{...bdy,fontSize:FS.body,color:C.chalk}}>{notice}</p>:null}
  {data?<>
   {!data.active.length?<Note>No coach can see anything of yours right now.</Note>:null}
   {data.active.map(t=>{const see=t.coachCanSee,reports=see.completions.done+see.completions.notDone;return <article key={t.team} aria-label={'Sharing with '+t.name} style={item}>
    <strong>{t.name}</strong>
    <Note>On this coach’s roster since {dateOf(t.since)}.</Note>
    <Note>Programmes: {see.programmes.accepted} accepted, {see.programmes.pending} waiting for your decision. The coach sees each programme and its planned minutes.</Note>
    <Note>Workout reports shared: {see.completions.done} done, {see.completions.notDone} reported not done.</Note>
    <Note>Workout results shared: {see.results.length}{see.results.length?' — '+see.results.map(r=>r.date+' ('+(resultDetail[r.detail]||r.detail)+')').join('; '):''}.</Note>
    <Note>Food targets: {see.nutrition.active?'shared since '+dateOf(see.nutrition.since)+' ('+plural(see.nutrition.targets,'target')+', '+plural(see.nutrition.checkins,'check-in')+'). Manage them under nutrition sharing.':'not shared'}</Note>
    {see.results.length?<Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setConfirm({team:t.team,name:t.name,scopes:['results'],label:'your shared workout results'})}>WITHDRAW SHARED RESULTS…</Btn>:null}
    {reports?<Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setConfirm({team:t.team,name:t.name,scopes:['completions'],label:'your shared workout reports (done and not done)'})}>WITHDRAW WORKOUT REPORTS…</Btn>:null}
   </article>;})}
   {confirm?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>Withdraw {confirm.label} from {confirm.name}? You stay on the team and your own training records are not erased.</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={withdraw}>CONFIRM WITHDRAW</Btn><Btn s={{width:'100%'}} on={()=>setConfirm(null)}>CANCEL</Btn></div>:null}
   {data.pendingInvitations?<Note>{plural(data.pendingInvitations,'invitation')} waiting. Nothing is shared until you accept one.</Note>:null}
   {data.ended.map(e=><Note key={e.relationship}>Former team · {endedReason[e.reason]||endedReason['link-ended']} on {dateOf(e.endedAt)} · {plural(e.plansKept,'programme')} kept · Coach access: none.</Note>)}
   <Note>Never shared with any coach: {data.neverShared.join(', ')}.</Note>
  </>:null}
  </>}
 </section>;
}

// onApply is the integration point for putting a kept programme on the
// training calendar. Without it the choice to continue is not offered.
// appliedIds: the kept programmes the app already holds on this phone, if it
// can tell. A choice that was recorded but never stored on the phone can
// always be finished from here.
export function CoachRetainedPanel({controller,refreshKey,today,onApply=null,appliedIds=null,parentBusy=false}){
 const [open,setOpen]=useState(false),[plans,setPlans]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [viewing,setViewing]=useState(null),[removing,setRemoving]=useState(null),[choice,setChoice]=useState({id:null,from:'',agreed:false}),[placed,setPlaced]=useState([]);
 const generation=useRef(0),locked=busy||parentBusy;
 const reset=()=>{generation.current++;setOpen(false);setPlans(null);setBusy(false);setError('');setNotice('');setViewing(null);setRemoving(null);setChoice({id:null,from:'',agreed:false});};
 // Invalidate before an enabled button can be tapped after a parent refresh.
 useLayoutEffect(()=>{reset();return()=>{generation.current++;};},[controller,refreshKey]);
 const day=today||new Date().toLocaleDateString('en-CA');
 const known=Array.isArray(appliedIds),onPhone=id=>placed.includes(id)||(known&&appliedIds.includes(id));
 const load=async(message='')=>{
  const gen=++generation.current;setBusy(true);setError('');
  try{const result=await controller.coachRetainedMine();if(gen!==generation.current)return;setPlans(result.plans);setNotice(message);}
  catch(e){if(gen===generation.current){setPlans(null);setError('Kept programmes unavailable. Check your sign-in and try again.');}}
  finally{if(gen===generation.current)setBusy(false);}
 };
 const view=async id=>{
  if(viewing?.id===id){setViewing(null);return;}
  if(busy||parentBusy)return;const gen=++generation.current;setBusy(true);setError('');
  try{const result=await controller.coachRetainedPlan(id);if(gen===generation.current)setViewing(result);}
  catch(e){if(gen===generation.current){setViewing(null);setError(e?.status===403?'Confirm your adult age in your account before opening a programme.':e?.status===409?'This kept programme failed its integrity check and cannot be opened.':'This programme could not be opened.');}}
  finally{if(gen===generation.current)setBusy(false);}
 };
 const remove=async()=>{
  const target=removing;if(!target||busy||parentBusy)return;const gen=++generation.current;setBusy(true);setError('');
  try{await controller.coachRetainedDelete({id:target.id,confirmed:true});if(gen!==generation.current)return;setRemoving(null);if(viewing?.id===target.id)setViewing(null);await load('Your kept copy was deleted.');}
  catch(e){if(gen===generation.current){setBusy(false);setError('Unable to confirm deletion. Refresh to check your kept programmes.');}}
 };
 // Two separate steps. First the choice is recorded by the service (the same
 // request repeated always gets the same answer). Then the programme is
 // stored on this phone. If the second step fails the choice stays recorded
 // and can be finished later; nothing is lost and nothing is doubled.
 const place=async(plan,from)=>{
  if(busy||parentBusy||!onApply||!from)return;setBusy(true);setError('');setNotice('');
  let result;
  try{result=await controller.coachRetainedContinue({id:plan.id,from,confirmed:true});}
  catch(e){setBusy(false);setError(e?.status===403?'Confirm your adult age in your account before continuing a programme.':(e?.status===409||e?.status===400)&&e.message?sentence(e.message):'Your choice was not saved. Check your sign-in and try again.');return;}
  try{await onApply({retainedId:plan.id,from:result.from,plan:result.plan,manifestDigest:result.manifestDigest,sourceCommit:result.sourceCommit});}
  catch{setChoice({id:null,from:'',agreed:false});await load();setError('Your choice is saved, but this phone could not store the programme. Nothing is lost. Try again.');return;}
  setPlaced(ids=>ids.includes(plan.id)?ids:[...ids,plan.id]);setChoice({id:null,from:'',agreed:false});
  await load('You chose to continue on your own from '+result.from+'. No coach is supervising this programme.');
 };
 const ending=p=><Note>{p.acceptedAt?'Accepted '+dateOf(p.acceptedAt)+' · ':''}{endedReason[p.reason]||endedReason['link-ended']} on {dateOf(p.endedAt)} · Coach access: none</Note>;
 return <section aria-label="Programmes I keep" style={box}>
  <Lab>Programmes I keep</Lab>
  <Note>Programmes you accepted from a coach whose link has since ended. They are your own private record. No coach can see or change them.</Note>
  {!open?<Btn dis={parentBusy} s={{width:'100%'}} on={()=>{setOpen(true);load();}}>SHOW PROGRAMMES I KEEP</Btn>:<>
  <Btn s={{width:'100%'}} on={reset}>HIDE PROGRAMMES I KEEP</Btn>
  {busy?<Note>Loading your kept programmes…</Note>:null}{error?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{error}</p>:null}{notice?<p role="status" style={{...bdy,fontSize:FS.body,color:C.chalk}}>{notice}</p>:null}
  {plans&&!plans.length?<Note>No kept programmes. A programme from a live coach link is shown with your connected team.</Note>:null}
  {(plans||[]).map(p=>p.integrity==='failed'?<article key={p.id} aria-label="Kept programme that cannot be read" style={item}>
   <strong>A kept programme that cannot be read</strong>
   <Note c={C.oxide}>This copy failed its integrity check, so it is not shown and cannot be used. Your other kept programmes are not affected.</Note>
   {ending(p)}
   <Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setRemoving(p)}>DELETE MY COPY…</Btn>
  </article>:<article key={p.id} aria-label={'Kept programme '+p.ref} style={item}>
   <strong>{p.title||'Coaching programme'}</strong>
   <Note>{p.priority} · {plural(p.sessionCount,'visit')} · {p.effective} to {p.lastPlannedDate||'—'} · {p.remainingVisits} still to come</Note>
   {ending(p)}
   {p.amendment?<Note>This is a revised version. It applies from {p.applicableFrom} only.</Note>:null}
   {p.continuedFrom?<Note>You chose to continue this on your own from {p.continuedFrom}.</Note>:null}
   {(p.continuationConflicts||[]).map(c=><Note key={c.from+c.to} c={C.oxide}>A coach programme you accepted now covers {c.from} to {c.to} as well. Two programmes should not run over the same dates. Decide which one you follow.</Note>)}
   <Btn dis={locked} s={{width:'100%',marginTop:8}} on={()=>view(p.id)}>{viewing?.id===p.id?'HIDE PLAN':'VIEW PLAN'}</Btn>
   {viewing?.id===p.id?<CoachManifestPreview plan={viewing.plan} kept/>:null}
   {!onApply?(!p.continuedFrom&&p.remainingVisits>0?<Note>Continuing a kept programme on your own is not switched on in this build.</Note>:null)
   :p.continuedFrom?(onPhone(p.id)?<Note>This programme is on this phone.</Note>:<div style={{marginTop:8}}>
     <Note>{known?'Your choice is saved, but this programme is not on this phone yet.':'If this programme is not on this phone, you can put it there now. Your choice and your training records stay as they are.'}</Note>
     <Btn fill dis={locked} s={{width:'100%',marginTop:8}} on={()=>place(p,p.continuedFrom)}>PUT IT ON THIS PHONE</Btn>
    </div>)
   :p.remainingVisits>0?<div style={{marginTop:8}}>
     <Note>The coach programme stopped when the link ended. You can choose to follow the rest of it on your own. This is your decision, with no coach supervising it.</Note>
     <label style={{...bdy,display:'block',marginTop:8}}>Continue on my own from<input style={input} type="date" min={day>p.applicableFrom?day:p.applicableFrom} max={p.lastPlannedDate||undefined} value={choice.id===p.id?choice.from:''} onChange={e=>setChoice({id:p.id,from:e.target.value,agreed:choice.id===p.id&&choice.agreed})}/></label>
     <label style={{...bdy,display:'block',marginTop:8,minHeight:44}}><input type="checkbox" checked={choice.id===p.id&&choice.agreed} onChange={e=>setChoice({id:p.id,from:choice.id===p.id?choice.from:'',agreed:e.target.checked})}/> I choose to follow this programme on my own. No coach is supervising it.</label>
     <Btn fill dis={locked||choice.id!==p.id||!choice.agreed||!choice.from} s={{width:'100%',marginTop:8}} on={()=>place(p,choice.id===p.id&&choice.agreed?choice.from:'')}>CONTINUE ON MY OWN</Btn>
    </div>:null}
   <Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setRemoving(p)}>DELETE MY COPY…</Btn>
  </article>)}
  {removing?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>Permanently delete your kept copy of {removing.title||'this programme'}? This cannot be undone. Your workout records are not erased.</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={remove}>CONFIRM DELETE</Btn><Btn s={{width:'100%'}} on={()=>setRemoving(null)}>CANCEL</Btn></div>:null}
  </>}
 </section>;
}
