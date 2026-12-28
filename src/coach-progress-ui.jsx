// Coach-only view: four weeks for every athlete on one team, side by side.
// It shows only what each athlete chose to share. A workout with no report is
// "no reports", never "missed": the coach cannot tell which it was.
// Development preview against the synthetic service. Nothing is fetched
// until opened.
//
// Staleness: the service stops serving a withdrawn item at once, but a screen
// that is already open would go on showing what it fetched. So while this
// view is open it checks again when the coach comes back to the app, once a
// minute, and on request, and it says when it last checked. If a check fails
// the old figures are cleared, not left on screen.
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {C,Btn,Lab,Note,bdy,RAD,FS} from './ui.jsx';

const box={background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:14,marginBottom:10};
const item={...bdy,fontSize:FS.body,color:C.chalk,borderTop:'1px solid '+C.line,padding:'10px 0',marginTop:10};
// One athlete's row in a long team list: the whole row is the control.
const row={...bdy,fontSize:FS.body,lineHeight:1.4,display:'block',width:'100%',textAlign:'left',background:'transparent',color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.m,padding:'12px 14px',minHeight:52,cursor:'pointer'};
const weekOf=day=>new Date(day+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
export const RECHECK_MS=60000;
// Up to this many athletes are shown in full. A bigger team starts as one short row each.
export const OPEN_ALL_UP_TO=5;
// Plain wording for each flag. Each one states what the shared record shows and no more.
export const progressFlag={
 'no-programme':'No programme proposed or accepted on this team.',
 'waiting-for-athlete':'A proposed programme is waiting for the athlete’s decision.',
 'reports-not-shared':'This athlete has chosen not to share workout reports. That is their choice and tells you nothing about their training.',
 'reported-not-done-twice':'Reported “not done” twice or more in the last two weeks. Worth a conversation.',
 'no-reports-two-weeks':'Workouts were planned in both of the last two full weeks and no report was shared for any of them. They may have trained without reporting.'
};
// Flags that ask the coach to look. The other two only explain what is on screen.
const LOOK=['no-programme','reported-not-done-twice','no-reports-two-weeks'];
const looks=m=>m.flags.filter(f=>LOOK.includes(f)).length;
const reportWords=w=>w.reports===null?'reports not shared':(w.reports.done+w.reports.notDone===0?'no reports':w.reports.done+' done, '+w.reports.notDone+' not done');
export const weekLine=(w,current)=>{
 const start='Week of '+weekOf(w.week)+(current?' (so far)':'')+': ';
 const planned=w.planned?plural(w.planned,'planned workout'):'nothing planned';
 const results=w.results===null?'results not shared':plural(w.results,'result')+' shared';
 return start+planned+' · '+reportWords(w)+' · '+results;
};
// One short line for a long team list: this week only, and whether there is anything to look at.
export const shortLine=m=>{
 const w=m.weeks[m.weeks.length-1],n=looks(m);
 return 'This week: '+(w.planned?w.planned+' planned':'nothing planned')+' · '+reportWords(w)+' · '+(n?plural(n,'thing')+' to look at':'nothing flagged');
};
const nameOf=m=>m.alias||'Athlete '+m.athlete.slice(0,8);
const clock=at=>new Date(at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});

export function CoachProgressPanel({controller,team,refreshKey,parentBusy=false}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[checked,setChecked]=useState(null),[shown,setShown]=useState({});
 const generation=useRef(0),loading=useRef(false);
 const reset=()=>{generation.current++;loading.current=false;setOpen(false);setData(null);setBusy(false);setError('');setChecked(null);setShown({});};
 // Invalidate before an enabled button can be tapped after a parent refresh.
 useLayoutEffect(()=>{reset();return()=>{generation.current++;};},[controller,team,refreshKey]);
 const load=async(quiet=false)=>{
  if(loading.current)return;
  const gen=++generation.current;loading.current=true;if(!quiet)setBusy(true);setError('');
  try{const result=await controller.coachRosterProgress({team});if(gen===generation.current){setData(result);setChecked(Date.now());}}
  catch(e){if(gen===generation.current){setData(null);setChecked(null);setError('Progress unavailable. Check your sign-in and try again.');}}
  finally{if(gen===generation.current){loading.current=false;setBusy(false);}}
 };
 useEffect(()=>{
  if(!open)return undefined;
  const again=()=>{if(typeof document==='undefined'||document.visibilityState!=='hidden')load(true);};
  const timer=setInterval(again,RECHECK_MS);
  document.addEventListener('visibilitychange',again);window.addEventListener('focus',again);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',again);window.removeEventListener('focus',again);};
 },[open,controller,team,refreshKey]);
 // Athletes with something to look at come first; otherwise the order is the roster's own.
 const members=data?[...data.members].sort((a,b)=>(looks(b)>0)-(looks(a)>0)):[];
 const flagged=members.filter(m=>looks(m)).length,compact=members.length>OPEN_ALL_UP_TO;
 const isShown=m=>shown[m.athlete]??!compact;
 return <section aria-label="Team progress, last four weeks" style={box}>
  <Lab>Team progress</Lab>
  <Note>The last four weeks for every athlete on this team, from what each one chose to share.</Note>
  {!open?<Btn dis={parentBusy} s={{width:'100%'}} on={()=>{setOpen(true);load();}}>SHOW FOUR-WEEK PROGRESS</Btn>:<>
  <Btn s={{width:'100%'}} on={reset}>HIDE FOUR-WEEK PROGRESS</Btn>
  {busy?<Note>Loading progress…</Note>:null}{error?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{error}</p>:null}
  {data?<>
   {!members.length?<Note>No athletes on this team yet.</Note>:<Note>{plural(members.length,'athlete')} · {flagged?flagged+' with something to look at':'nothing flagged'}. “No reports” means nothing was shared, not that training was missed.</Note>}
   {checked?<Note>Checked at {clock(checked)}. This view checks again every minute while it is open.</Note>:null}
   <Btn dis={busy} s={{width:'100%'}} on={()=>load()}>CHECK AGAIN NOW</Btn>
   {compact?<Note>Tap an athlete to see their four weeks.</Note>:null}
   {members.map(m=><article key={m.athlete} aria-label={'Progress for '+nameOf(m)} style={item}>
    {compact?<button type="button" aria-expanded={isShown(m)} style={row} onClick={()=>setShown(s=>({...s,[m.athlete]:!isShown(m)}))}><strong style={{display:'block',overflowWrap:'anywhere'}}>{nameOf(m)}</strong><span style={{display:'block',color:C.ash,marginTop:4}}>{shortLine(m)}</span><span style={{display:'block',marginTop:4}}>{isShown(m)?'Hide the four weeks':'Show the four weeks'}</span></button>
     :<strong style={{overflowWrap:'anywhere'}}>{nameOf(m)}</strong>}
    {isShown(m)?<>
     {m.weeks.map((w,i)=><Note key={w.week}>{weekLine(w,i===m.weeks.length-1)}</Note>)}
     {m.flags.map(f=><Note key={f} c={LOOK.includes(f)?C.oxide:undefined}>{progressFlag[f]||f}</Note>)}
    </>:null}
   </article>)}
  </>:null}
  </>}
 </section>;
}
