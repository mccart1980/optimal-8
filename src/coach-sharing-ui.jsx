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
 // Every change here goes through one confirmed step: a plain question, then
 // the request, then a fresh read of what is shared.
 const act=async()=>{
  const request=confirm;if(!request||busy||parentBusy)return;const gen=++generation.current;setBusy(true);setError('');
  try{const result=await request.run();if(gen!==generation.current)return;setConfirm(null);await load(request.done(result));}
  catch(e){if(gen===generation.current){setBusy(false);setError(request.failed||'Unable to confirm withdrawal. Refresh to check what is shared.');}}
 };
 const withdrawn=r=>'Withdrawn: '+plural(r.results,'shared result')+' and '+plural(r.completions,'workout report')+'. You are still on the team.';
 const bulk=(t,scope,label)=>setConfirm({at:t.team+':bulk:'+scope,question:'Withdraw '+label+' from '+t.name+'? You stay on the team and your own training records are not erased.',button:'CONFIRM WITHDRAW',run:()=>controller.coachSharingWithdraw({team:t.team,scopes:[scope],confirmed:true}),done:withdrawn});
 const one=(t,r)=>setConfirm({at:t.team+':report:'+r.assignment+r.session+r.day,question:'Withdraw your report for '+r.day+' ('+(r.completed?'done':'not done')+') from '+t.name+'? Your other reports stay shared.',button:'CONFIRM WITHDRAW',run:()=>controller.coachSharingWithdrawReport({report:{team:t.team,assignment:r.assignment,session:r.session,day:r.day},confirmed:true}),done:()=>'That report is no longer shared. You are still on the team.'});
 const kinds={reports:['workout reports','shared report'],results:['workout results','shared result']};
 const flip=(t,kind,setting)=>setConfirm(setting==='never'
  ?{at:t.team+':switch:'+kind,question:'Never share '+kinds[kind][0]+' with '+t.name+'? Anything of that kind already shared will be removed. The coach will see “not shared”. You can change this back at any time.',button:'CONFIRM',failed:'Unable to confirm the change. Refresh to check what is shared.',run:()=>controller.coachSharingSwitch({team:t.team,kind,setting,confirmed:true}),done:r=>'Your '+kinds[kind][0]+' are now never shared with this coach.'+(r.removed?' '+plural(r.removed,kinds[kind][1])+' removed.':'')}
  :{at:t.team+':switch:'+kind,question:'Let the app ask you again about sharing '+kinds[kind][0]+' with '+t.name+'? Nothing is shared until you choose it for a workout.',button:'CONFIRM',failed:'Unable to confirm the change. Refresh to check what is shared.',run:()=>controller.coachSharingSwitch({team:t.team,kind,setting,confirmed:true}),done:()=>'You will be asked each time before any '+kinds[kind][0]+' are shared with this coach.'});
 // The question appears directly under the control that asked it, never further down the page.
 const asking=at=>confirm?.at===at?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>{confirm.question}</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={act}>{confirm.button}</Btn><Btn s={{width:'100%'}} on={()=>setConfirm(null)}>CANCEL</Btn></div>:null;
 return <section aria-label="What I share with coaches" style={box}>
  <Lab>What I share</Lab>
  <Note>What each connected coach can see right now. Nothing changes unless you choose it here.</Note>
  {!open?<Btn dis={parentBusy} s={{width:'100%'}} on={()=>{setOpen(true);load();}}>SEE WHAT I SHARE</Btn>:<>
  <Btn s={{width:'100%'}} on={reset}>HIDE WHAT I SHARE</Btn>
  {busy?<Note>Checking what is shared…</Note>:null}{error?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{error}</p>:null}{notice?<p role="status" style={{...bdy,fontSize:FS.body,color:C.chalk}}>{notice}</p>:null}
  {data?<>
   {!data.active.length?<Note>No coach can see anything of yours right now.</Note>:null}
   {data.active.map(t=>{const see=t.coachCanSee,reports=see.completions.done+see.completions.notDone,sw=t.switches||{reports:'ask',results:'ask'},list=see.reports||[];return <article key={t.team} aria-label={'Sharing with '+t.name} style={item}>
    <strong>{t.name}</strong>
    <Note>On this coach’s roster since {dateOf(t.since)}.</Note>
    <Note>Programmes: {see.programmes.accepted} accepted, {see.programmes.pending} waiting for your decision. The coach sees each programme and its planned minutes.</Note>
    <Note>Workout reports shared: {see.completions.done} done, {see.completions.notDone} reported not done.</Note>
    <Note>Workout results shared: {see.results.length}{see.results.length?' — '+see.results.map(r=>r.date+' ('+(resultDetail[r.detail]||r.detail)+')').join('; '):''}.</Note>
    <Note>Food targets: {see.nutrition.active?'shared since '+dateOf(see.nutrition.since)+' ('+plural(see.nutrition.targets,'target')+', '+plural(see.nutrition.checkins,'check-in')+'). Manage them under nutrition sharing.':'not shared'}</Note>
    {controller.coachSharingWithdrawReport?list.map(r=><React.Fragment key={r.assignment+r.session+r.day}><div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',marginTop:8}}><span style={{flex:'1 1 150px',minWidth:0}}>{r.day}: reported {r.completed?'done':'not done'}</span><Btn c={C.oxide} dis={locked} small label={'Withdraw report for '+r.day} on={()=>one(t,r)}>WITHDRAW</Btn></div>{asking(t.team+':report:'+r.assignment+r.session+r.day)}</React.Fragment>):null}
    {see.results.length?<Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>bulk(t,'results','your shared workout results')}>WITHDRAW SHARED RESULTS…</Btn>:null}{asking(t.team+':bulk:results')}
    {reports?<Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>bulk(t,'completions','your shared workout reports (done and not done)')}>WITHDRAW WORKOUT REPORTS…</Btn>:null}{asking(t.team+':bulk:completions')}
    {controller.coachSharingSwitch?Object.keys(kinds).map(kind=><div key={kind} style={{marginTop:10}}>
     <Note>{sw[kind]==='never'?'Never shared with this coach: '+kinds[kind][0]+'. The coach sees “not shared”.':'Asked each time: '+kinds[kind][0]+'. Nothing is sent unless you choose it for a workout.'}</Note>
     <Btn c={sw[kind]==='never'?undefined:C.oxide} dis={locked} s={{width:'100%'}} on={()=>flip(t,kind,sw[kind]==='never'?'ask':'never')}>{sw[kind]==='never'?'ASK ME AGAIN ABOUT '+kinds[kind][0].toUpperCase():'NEVER SHARE '+kinds[kind][0].toUpperCase()+'…'}</Btn>
     {asking(t.team+':switch:'+kind)}
    </div>):null}
   </article>;})}
   {data.pendingInvitations?<Note>{plural(data.pendingInvitations,'invitation')} waiting. Nothing is shared until you accept one.</Note>:null}
   {data.ended.map(e=><Note key={e.relationship}>Former team · {endedReason[e.reason]||endedReason['link-ended']} on {dateOf(e.endedAt)} · {plural(e.plansKept,'programme')} kept · Coach access: none.</Note>)}
   <Note>Never shared with any coach: {data.neverShared.join(', ')}.</Note>
  </>:null}
  </>}
 </section>;
}

// Saying no to a proposed programme. Shown beside the accept button. The coach
// sees that it was declined; nothing else about the athlete changes.
export function DeclineProposal({assignment,busy,onDecline}){
 const [asking,setAsking]=useState(false);
 return asking?<div style={{...box,borderColor:C.oxide,marginTop:8}}><Note>Decline {assignment.plan?.title||'this proposed programme'}? It is removed from your list and the coach can see that you declined. You stay on the team.</Note><Btn c={C.oxide} fill dis={busy} s={{width:'100%',marginBottom:8}} on={()=>onDecline(assignment.id)}>CONFIRM DECLINE</Btn><Btn s={{width:'100%'}} on={()=>setAsking(false)}>CANCEL</Btn></div>
  :<Btn c={C.oxide} dis={busy} s={{width:'100%',marginTop:8}} on={()=>setAsking(true)}>DECLINE THIS PROPOSAL…</Btn>;
}

// Invitations waiting for an answer, and teams the athlete has blocked.
// Accepting still needs the coach's private code elsewhere on this screen;
// this panel is for saying no. The coach is never told about a block.
export function CoachInvitationsPanel({controller,refreshKey,parentBusy=false}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(null);
 const generation=useRef(0),locked=busy||parentBusy;
 const reset=()=>{generation.current++;setOpen(false);setData(null);setBusy(false);setError('');setNotice('');setConfirm(null);};
 useLayoutEffect(()=>{reset();return()=>{generation.current++;};},[controller,refreshKey]);
 const load=async(message='')=>{
  const gen=++generation.current;setBusy(true);setError('');
  try{const result=await controller.coachInvitationsMine();if(gen!==generation.current)return;setData(result);setNotice(message);}
  catch(e){if(gen===generation.current){setData(null);setError('Invitations unavailable. Check your sign-in and try again.');}}
  finally{if(gen===generation.current)setBusy(false);}
 };
 const act=async()=>{
  const request=confirm;if(!request||busy||parentBusy)return;const gen=++generation.current;setBusy(true);setError('');
  try{await request.run();if(gen!==generation.current)return;setConfirm(null);await load(request.done);}
  catch(e){if(gen===generation.current){setBusy(false);setError('Unable to confirm that. Refresh to check your invitations.');}}
 };
 const decline=(i,block)=>setConfirm({at:'invitation:'+i.team,question:block?'Decline the invitation from '+i.name+' and stop this team inviting you again? The coach is not told you blocked them.':'Decline the invitation from '+i.name+'? The coach can invite you again later.',button:block?'CONFIRM DECLINE AND BLOCK':'CONFIRM DECLINE',run:()=>controller.coachInvitationDecline({team:i.team,block,confirmed:true}),done:block?'Invitation declined and the team blocked. Nothing was shared.':'Invitation declined. Nothing was shared.'});
 const unblock=b=>setConfirm({at:'blocked:'+b.team,question:'Let '+(b.name||'this team')+' invite you again? You still choose whether to accept.',button:'CONFIRM UNBLOCK',run:()=>controller.coachInvitationUnblock({team:b.team,confirmed:true}),done:'Unblocked. That team can invite you again.'});
 const asking=at=>confirm?.at===at?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>{confirm.question}</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={act}>{confirm.button}</Btn><Btn s={{width:'100%'}} on={()=>setConfirm(null)}>CANCEL</Btn></div>:null;
 return <section aria-label="Coach invitations" style={box}>
  <Lab>Invitations</Lab>
  <Note>Invitations from coaches that are waiting for your answer, and teams you have blocked.</Note>
  {!open?<Btn dis={parentBusy} s={{width:'100%'}} on={()=>{setOpen(true);load();}}>SHOW INVITATIONS</Btn>:<>
  <Btn s={{width:'100%'}} on={reset}>HIDE INVITATIONS</Btn>
  {busy?<Note>Checking invitations…</Note>:null}{error?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{error}</p>:null}{notice?<p role="status" style={{...bdy,fontSize:FS.body,color:C.chalk}}>{notice}</p>:null}
  {data?<>
   {!data.invitations.length?<Note>No invitations waiting.</Note>:null}
   {data.invitations.map(i=><article key={i.team} aria-label={'Invitation from '+i.name} style={item}>
    <strong>{i.name}</strong>
    <Note>Open until {dateOf(i.expires)}. To join you enter the coach’s private code and give your consent.</Note>
    <Note>Joining shares: {i.joiningShares.join(', ')}.</Note>
    <Note>Asked each time, never automatic: {i.askedEachTime.join(', ')}. Your separate choice: {i.separateChoice.join(', ')}.</Note>
    <Btn dis={locked} s={{width:'100%',marginTop:8}} on={()=>decline(i,false)}>DECLINE</Btn>
    <Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>decline(i,true)}>DECLINE AND BLOCK THIS TEAM…</Btn>
    {asking('invitation:'+i.team)}
   </article>)}
   {data.blocked.map(b=><div key={b.team} style={item}><Note>Blocked since {dateOf(b.since)}: {b.name||'a team that no longer exists'}. Its invitations do not reach you.</Note><Btn dis={locked} s={{width:'100%'}} on={()=>unblock(b)}>UNBLOCK {(b.name||'this team').toUpperCase()}</Btn>{asking('blocked:'+b.team)}</div>)}
  </>:null}
  </>}
 </section>;
}

// onApply is the integration point for putting a kept programme on the
// training calendar. Without it the choice to continue is not offered.
// appliedIds: the kept programmes the app already holds on this phone, if it
// can tell. A choice that was recorded but never stored on the phone can
// always be finished from here.
// onStop takes a continued programme off the phone calendar again: all of it
// when continuedUntil is null, otherwise everything after that date. It is
// offered only when the app also supplies appliedIds, so that a stop the
// service recorded but the phone never applied can always be finished. The
// app must also trim its calendar to continuedUntil whenever it loads the
// kept list; this panel is only the immediate path.
export function CoachRetainedPanel({controller,refreshKey,today,onApply=null,onStop=null,appliedIds=null,parentBusy=false}){
 const [open,setOpen]=useState(false),[plans,setPlans]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [viewing,setViewing]=useState(null),[removing,setRemoving]=useState(null),[choice,setChoice]=useState({id:null,from:'',agreed:false}),[placed,setPlaced]=useState([]),[clash,setClash]=useState(null),[moving,setMoving]=useState({id:null,from:''}),[stopping,setStopping]=useState(null),[gone,setGone]=useState([]),[refusal,setRefusal]=useState(null);
 const generation=useRef(0),locked=busy||parentBusy;
 const reset=()=>{generation.current++;setOpen(false);setPlans(null);setBusy(false);setError('');setNotice('');setViewing(null);setRemoving(null);setChoice({id:null,from:'',agreed:false});setClash(null);setMoving({id:null,from:''});setStopping(null);setRefusal(null);};
 // Invalidate before an enabled button can be tapped after a parent refresh.
 useLayoutEffect(()=>{reset();return()=>{generation.current++;};},[controller,refreshKey]);
 const day=today||new Date().toLocaleDateString('en-CA');
 // gone: taken off this phone from this panel, before the app has reported it.
 const known=Array.isArray(appliedIds),onPhone=id=>!gone.includes(id)&&(placed.includes(id)||(known&&appliedIds.includes(id)));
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
  const target=removing;if(!target||busy||parentBusy)return;const gen=++generation.current;setBusy(true);setError('');setRefusal(null);
  try{await controller.coachRetainedDelete({id:target.id,confirmed:true});if(gen!==generation.current)return;setRemoving(null);if(viewing?.id===target.id)setViewing(null);await load('Your kept copy was deleted.');}
  catch(e){if(gen===generation.current){setBusy(false);setError('Unable to confirm deletion. Refresh to check your kept programmes.');}}
 };
 // Two separate steps. First the choice is recorded by the service (the same
 // request repeated always gets the same answer). Then the programme is
 // stored on this phone. If the second step fails the choice stays recorded
 // and can be finished later; nothing is lost and nothing is doubled.
 // If the screen is refreshed while either step is in flight, the answer is
 // dropped here: the choice stays recorded and the retry button finishes it.
 const place=async(plan,from,until=null,request='coachRetainedContinue')=>{
  if(busy||parentBusy||!onApply||!from)return;const gen=++generation.current;setBusy(true);setError('');setNotice('');setClash(null);setRefusal(null);
  let result;
  try{result=await controller[request]({id:plan.id,from,...(until?{until}:{}),confirmed:true});}
  catch(e){if(gen!==generation.current)return;setBusy(false);if(e?.status===409&&e.freeUntil)setClash({id:plan.id,from,freeUntil:e.freeUntil});
   setRefusal({id:plan.id,text:e?.status===403?'Confirm your adult age in your account before continuing a programme.':(e?.status===409||e?.status===400)&&e.message?sentence(e.message):'Your choice was not saved. Check your sign-in and try again.'});return;}
  if(gen!==generation.current)return;
  try{await onApply({retainedId:plan.id,from:result.from,until:result.until||null,plan:result.plan,manifestDigest:result.manifestDigest,sourceCommit:result.sourceCommit});}
  catch{if(gen!==generation.current)return;setChoice({id:null,from:'',agreed:false});setMoving({id:null,from:''});await load();setRefusal({id:plan.id,text:'Your choice is saved, but this phone could not store the programme. Nothing is lost. Try again.'});return;}
  if(gen!==generation.current)return;
  setPlaced(ids=>ids.includes(plan.id)?ids:[...ids,plan.id]);setGone(ids=>ids.filter(id=>id!==plan.id));setChoice({id:null,from:'',agreed:false});setMoving({id:null,from:''});
  await load('You chose to continue on your own from '+result.from+(result.until?' until '+result.until:'')+'. No coach is supervising this programme.');
 };
 // Stop: recorded by the service first (safe to repeat), then removed from this phone.
 const stop=async()=>{
  const target=stopping;if(!target||busy||parentBusy||!onStop)return;const gen=++generation.current;setBusy(true);setError('');setNotice('');setRefusal(null);
  let result={continuedFrom:null,continuedUntil:null};
  if(target.continuedFrom){
   try{result=await controller.coachRetainedCancel({id:target.id,confirmed:true});}
   catch(e){if(gen===generation.current){setBusy(false);setRefusal({id:target.id,text:'Unable to confirm that it stopped. Refresh to check your kept programmes.'});}return;}
   if(gen!==generation.current)return;
  }
  try{await onStop({retainedId:target.id,continuedFrom:result.continuedFrom,continuedUntil:result.continuedUntil});}
  catch{if(gen!==generation.current)return;setStopping(null);await load();setRefusal({id:target.id,text:'It has stopped, but this phone could not update its calendar. Nothing is lost. Try again.'});return;}
  if(gen!==generation.current)return;
  setPlaced(ids=>ids.filter(id=>id!==target.id));if(!result.continuedUntil)setGone(ids=>ids.includes(target.id)?ids:[...ids,target.id]);setStopping(null);
  await load(result.continuedUntil?'Stopped. Your record of training up to '+result.continuedUntil+' is kept.':'Stopped. This programme is no longer on your calendar.');
 };
 // A refusal is shown inside the programme it is about, beside the control that was used.
 const refused=p=>refusal?.id===p.id?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{refusal.text}</p>:null;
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
   {removing?.id===p.id?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>Permanently delete your kept copy of {removing.title||'this programme'}? This cannot be undone. Your workout records are not erased.</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={remove}>CONFIRM DELETE</Btn><Btn s={{width:'100%'}} on={()=>setRemoving(null)}>CANCEL</Btn></div>:null}
  </article>:<article key={p.id} aria-label={'Kept programme '+p.ref} style={item}>
   <strong>{p.title||'Coaching programme'}</strong>
   <Note>{p.priority} · {plural(p.sessionCount,'visit')} · {p.effective} to {p.lastPlannedDate||'—'} · {p.remainingVisits} still to come</Note>
   {ending(p)}
   {p.amendment?<Note>This is a revised version. It applies from {p.applicableFrom} only.</Note>:null}
   {p.continuedFrom?<Note>You chose to continue this on your own from {p.continuedFrom}{p.continuedUntil?' until '+p.continuedUntil:''}.</Note>:null}
   {p.continuedFrom&&p.continuedUntil&&p.continuedUntil>=day&&typeof p.continuedRemaining==='number'?<Note>Workouts still to come in the part you chose: {p.continuedRemaining}.</Note>:null}
   {(p.continuationConflicts||[]).map(c=><Note key={c.from+c.to} c={C.oxide}>A coach programme you accepted now covers {c.from} to {c.to} as well. Two programmes should not run over the same dates. Decide which one you follow.</Note>)}
   <Btn dis={locked} s={{width:'100%',marginTop:8}} on={()=>view(p.id)}>{viewing?.id===p.id?'HIDE PLAN':'VIEW PLAN'}</Btn>
   {viewing?.id===p.id?<CoachManifestPreview plan={viewing.plan} kept/>:null}
   {!onApply?(!p.continuedFrom&&p.remainingVisits>0?<Note>Continuing a kept programme on your own is not switched on in this build.</Note>:null)
   :p.continuedFrom?<>{p.continuedUntil&&p.continuedUntil<day?<Note>You followed this until {p.continuedUntil}.</Note>:onPhone(p.id)?<Note>This programme is on this phone.</Note>:<div style={{marginTop:8}}>
     <Note>{known?'Your choice is saved, but this programme is not on this phone yet.':'If this programme is not on this phone, you can put it there now. Your choice and your training records stay as they are.'}</Note>
     <Btn fill dis={locked} s={{width:'100%',marginTop:8}} on={()=>place(p,p.continuedFrom,p.continuedUntil)}>PUT IT ON THIS PHONE</Btn>
    </div>}
    {p.continuedFrom>day&&controller.coachRetainedReschedule?<div style={{marginTop:8}}>
     <label style={{...bdy,display:'block'}}>Move the start to<input style={input} type="date" min={day>p.applicableFrom?day:p.applicableFrom} max={p.continuedUntil||p.lastPlannedDate||undefined} value={moving.id===p.id?moving.from:''} onChange={e=>setMoving({id:p.id,from:e.target.value})}/></label>
     <Btn dis={locked||moving.id!==p.id||!moving.from||moving.from===p.continuedFrom} s={{width:'100%',marginTop:8}} on={()=>place(p,moving.id===p.id?moving.from:'',p.continuedUntil,'coachRetainedReschedule')}>MOVE THE START</Btn>
    </div>:null}
    {onStop&&known&&controller.coachRetainedCancel&&!(p.continuedUntil&&p.continuedUntil<day)?<Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setStopping(p)}>{p.continuedFrom>day?'UNDO THIS CHOICE…':p.continuedUntil===day?'IT ENDS TODAY: UPDATE THIS PHONE…':'STOP FOLLOWING THIS PROGRAMME…'}</Btn>:null}
    {refused(p)}
   </>
   :known&&onPhone(p.id)&&onStop?<div style={{marginTop:8}}><Note>You stopped this programme, but it is still on this phone.</Note><Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setStopping(p)}>REMOVE IT FROM THIS PHONE…</Btn>{refused(p)}</div>
   :p.remainingVisits>0?<div style={{marginTop:8}}>
     <Note>The coach programme stopped when the link ended. You can choose to follow the rest of it on your own. This is your decision, with no coach supervising it.</Note>
     <label style={{...bdy,display:'block',marginTop:8}}>Continue on my own from<input style={input} type="date" min={day>p.applicableFrom?day:p.applicableFrom} max={p.lastPlannedDate||undefined} value={choice.id===p.id?choice.from:''} onChange={e=>setChoice({id:p.id,from:e.target.value,agreed:choice.id===p.id&&choice.agreed})}/></label>
     <label style={{...bdy,display:'block',marginTop:8,minHeight:44}}><input type="checkbox" checked={choice.id===p.id&&choice.agreed} onChange={e=>setChoice({id:p.id,from:choice.id===p.id?choice.from:'',agreed:e.target.checked})}/> I choose to follow this programme on my own. No coach is supervising it.</label>
     <Btn fill dis={locked||choice.id!==p.id||!choice.agreed||!choice.from} s={{width:'100%',marginTop:8}} on={()=>place(p,choice.id===p.id&&choice.agreed?choice.from:'')}>CONTINUE ON MY OWN</Btn>
     {refused(p)}
     {clash?.id===p.id&&choice.id===p.id&&choice.agreed&&choice.from===clash.from?<><Note>You can still follow it up to {clash.freeUntil}, the last workout before the other programme starts.</Note><Btn dis={locked} s={{width:'100%',marginTop:8}} on={()=>place(p,clash.from,clash.freeUntil)}>CONTINUE ONLY UNTIL {clash.freeUntil}</Btn></>:null}
    </div>:null}
   {stopping?.id===p.id?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>{!stopping.continuedFrom?'Remove '+(stopping.title||'this programme')+' from this phone’s calendar? Your workout records are not erased.':stopping.continuedFrom>day?'Undo your choice to continue '+(stopping.title||'this programme')+'? It has not started, so nothing is lost.':'Stop following '+(stopping.title||'this programme')+' from tomorrow? Training you have already done keeps its record.'}</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={stop}>CONFIRM STOP</Btn><Btn s={{width:'100%'}} on={()=>setStopping(null)}>CANCEL</Btn></div>:null}
   <Btn c={C.oxide} dis={locked} s={{width:'100%',marginTop:8}} on={()=>setRemoving(p)}>DELETE MY COPY…</Btn>
   {removing?.id===p.id?<div style={{...box,borderColor:C.oxide,marginTop:10}}><Note>Permanently delete your kept copy of {removing.title||'this programme'}? This cannot be undone. Your workout records are not erased.</Note><Btn c={C.oxide} fill dis={locked} s={{width:'100%',marginBottom:8}} on={remove}>CONFIRM DELETE</Btn><Btn s={{width:'100%'}} on={()=>setRemoving(null)}>CANCEL</Btn></div>:null}
  </article>)}
  </>}
 </section>;
}
