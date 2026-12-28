// Coach-only view: four weeks for every athlete on one team, side by side.
// It shows only what each athlete chose to share. A workout with no report is
// "no report", never "missed": the coach cannot tell which it was.
// Development preview against the synthetic service. Nothing is fetched
// until opened.
import React,{useLayoutEffect,useRef,useState} from 'react';
import {C,Btn,Lab,Note,bdy,RAD,FS} from './ui.jsx';

const box={background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:14,marginBottom:10};
const item={...bdy,fontSize:FS.body,color:C.chalk,borderTop:'1px solid '+C.line,padding:'10px 0',marginTop:10};
const weekOf=day=>new Date(day+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
// Plain wording for each flag. Each one states what the shared record shows and no more.
export const progressFlag={
 'no-programme':'No programme proposed or accepted on this team.',
 'waiting-for-athlete':'A proposed programme is waiting for the athlete’s decision.',
 'reports-not-shared':'This athlete has chosen not to share workout reports. That is their choice and tells you nothing about their training.',
 'reported-not-done-twice':'Reported “not done” twice or more in the last two weeks. Worth a conversation.',
 'no-reports-two-weeks':'Workouts were planned in both of the last two full weeks and no report was shared for any of them. They may have trained without reporting.'
};
export const weekLine=(w,current)=>{
 const start='Week of '+weekOf(w.week)+(current?' (so far)':'')+': ';
 const planned=w.planned?plural(w.planned,'planned workout'):'nothing planned';
 const reports=w.reports===null?'reports not shared':(w.reports.done+w.reports.notDone===0?'no reports':w.reports.done+' done, '+w.reports.notDone+' not done');
 const results=w.results===null?'results not shared':plural(w.results,'result')+' shared';
 return start+planned+' · '+reports+' · '+results;
};

export function CoachProgressPanel({controller,team,refreshKey,parentBusy=false}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const generation=useRef(0);
 const reset=()=>{generation.current++;setOpen(false);setData(null);setBusy(false);setError('');};
 // Invalidate before an enabled button can be tapped after a parent refresh.
 useLayoutEffect(()=>{reset();return()=>{generation.current++;};},[controller,team,refreshKey]);
 const load=async()=>{
  const gen=++generation.current;setBusy(true);setError('');
  try{const result=await controller.coachRosterProgress({team});if(gen===generation.current)setData(result);}
  catch(e){if(gen===generation.current){setData(null);setError('Progress unavailable. Check your sign-in and try again.');}}
  finally{if(gen===generation.current)setBusy(false);}
 };
 const flagged=data?data.members.filter(m=>m.flags.length).length:0;
 return <section aria-label="Team progress, last four weeks" style={box}>
  <Lab>Team progress</Lab>
  <Note>The last four weeks for every athlete on this team, from what each one chose to share. Checked when opened; refresh access for new sharing decisions.</Note>
  {!open?<Btn dis={parentBusy} s={{width:'100%'}} on={()=>{setOpen(true);load();}}>SHOW FOUR-WEEK PROGRESS</Btn>:<>
  <Btn s={{width:'100%'}} on={reset}>HIDE FOUR-WEEK PROGRESS</Btn>
  {busy?<Note>Loading progress…</Note>:null}{error?<p role="alert" style={{...bdy,fontSize:FS.body,color:C.oxide}}>{error}</p>:null}
  {data?<>
   {!data.members.length?<Note>No athletes on this team yet.</Note>:<Note>{plural(data.members.length,'athlete')} · {flagged?flagged+' with something to look at':'nothing flagged'}. “No reports” means nothing was shared, not that training was missed.</Note>}
   {data.members.map(m=><article key={m.athlete} aria-label={'Progress for '+(m.alias||'Athlete '+m.athlete.slice(0,8))} style={item}>
    <strong style={{overflowWrap:'anywhere'}}>{m.alias||'Athlete '+m.athlete.slice(0,8)}</strong>
    {m.weeks.map((w,i)=><Note key={w.week}>{weekLine(w,i===m.weeks.length-1)}</Note>)}
    {m.flags.map(f=><Note key={f} c={f==='reports-not-shared'||f==='waiting-for-athlete'?undefined:C.oxide}>{progressFlag[f]||f}</Note>)}
   </article>)}
  </>:null}
  </>}
 </section>;
}
