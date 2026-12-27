import React,{useEffect,useRef,useState} from 'react';
import {C,Btn,Note,Lab,RAD,FS} from './ui.jsx';
const own=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.sort().join(',');
const count=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
export function validPerformanceWeek(p,week){
 if(!own(p,['week','entries'])||p.week!==week||!day(week)||!Array.isArray(p.entries)||p.entries.length>7)return false;
 const end=new Date(week+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+6);
 const limit=end.toISOString().slice(0,10);
 if(new Set(p.entries.map(r=>r?.date)).size!==p.entries.length)return false;
 return p.entries.every(r=>{
  if(!own(r,['assignment','session','date','scope','summary','consented'])||!day(r.date)||r.date<week||r.date>limit||typeof r.assignment!=='string'||typeof r.session!=='string'||!Number.isSafeInteger(r.consented)||r.consented<=0||!['counts','exercise-results'].includes(r.scope))return false;
  const s=r.summary,detail=r.scope==='exercise-results';
  if(!own(s,['setsDone','setsPlanned','closedStatus',...(detail?['results']:[])])||!count(s.setsPlanned,1,200)||!count(s.setsDone,0,s.setsPlanned)||!['completed','stopped'].includes(s.closedStatus)||s.closedStatus==='completed'&&s.setsDone!==s.setsPlanned)return false;
  return !detail||Array.isArray(s.results)&&s.results.length>0&&s.results.length<=20&&new Set(s.results.map(x=>x?.exerciseId)).size===s.results.length&&s.results.every(x=>own(x,['exerciseId','name','setsDone','setsPlanned','totalReps','maxKg'])&&typeof x.exerciseId==='string'&&typeof x.name==='string'&&x.name.length<=120&&count(x.setsPlanned,1,10)&&count(x.setsDone,0,x.setsPlanned)&&(x.totalReps===null||count(x.totalReps,x.setsDone,x.setsDone*1000))&&(x.maxKg===null||Number.isFinite(x.maxKg)&&x.maxKg>0&&x.maxKg<=1000&&x.setsDone>0))&&s.results.reduce((n,x)=>n+x.setsDone,0)===s.setsDone&&s.results.reduce((n,x)=>n+x.setsPlanned,0)===s.setsPlanned;
 });
}
export function CoachPerformanceWeek({controller,team,athlete,week,refreshKey,refreshNonce,busy}){
 const [open,setOpen]=useState(false),[state,setState]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),gen=useRef(0);
 useEffect(()=>{gen.current++;setOpen(false);setState(null);setError('');setLoading(false);return()=>{gen.current++;};},[controller,team,athlete,week,refreshKey,refreshNonce,busy]);
 const load=async()=>{const version=++gen.current;setOpen(true);setLoading(true);setState(null);setError('');try{const p=await controller.coachPerformanceWeek({team,athlete,week});if(version!==gen.current)return;if(!validPerformanceWeek(p,week))throw Error('Unverified results');setState({p,team,athlete,week,refreshKey,refreshNonce});}catch{if(version===gen.current)setError('Shared results unavailable. Refresh and check access.');}finally{if(version===gen.current)setLoading(false);}};
 const shown=!busy&&!loading&&state?.team===team&&state?.athlete===athlete&&state?.week===week&&state?.refreshKey===refreshKey&&state?.refreshNonce===refreshNonce?state.p:null;
 return <section aria-label="Athlete shared workout results" style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10,fontSize:FS.body}}>
  <Lab>Shared workout results</Lab><Note>Only results explicitly shared by the athlete for this team's selected workouts. Heaviest logged external load is not a tested max or a validated performance measurement.</Note>
  {!open?<Btn dis={busy} on={load}>VIEW SHARED RESULTS</Btn>:<><Btn dis={busy||loading} on={load}>REFRESH SHARED RESULTS</Btn><Btn on={()=>{gen.current++;setOpen(false);setState(null);setLoading(false);setError('');}}>HIDE RESULTS</Btn></>}
  {loading?<Note>Checking shared results…</Note>:null}{error?<p role="alert">{error}</p>:null}
  {shown?.entries.length===0?<Note>No results shared for this week.</Note>:null}
  {shown?.entries.map(r=><article key={r.session} style={{borderTop:'1px solid '+C.line,padding:'8px 0'}}><strong>{new Date(r.date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})}</strong><p>{r.summary.setsDone} of {r.summary.setsPlanned} sets recorded · {r.summary.closedStatus==='stopped'?'Ended early':'Workout closed'}</p>{r.summary.results?.map(x=><p key={x.exerciseId}>{x.name}: {x.setsDone}/{x.setsPlanned} sets{x.totalReps!==null?' · '+x.totalReps+' reps':''}{x.maxKg!==null?' · '+x.maxKg+' kg heaviest logged':''}</p>)}</article>)}
 </section>;
}
