import React,{useEffect,useState} from 'react';
import {CoachPerformanceWeek} from './coach-performance-week-ui.jsx';
import {CoachAmendmentPanel} from './coach-amendment-ui.jsx';
import {C,Btn,Note,Lab,RAD,SP,FS} from './ui.jsx';
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const add=(d,n)=>{const value=new Date(d+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+n);return value.toISOString().slice(0,10);};
const monday=d=>add(d,-(new Date(d+'T12:00:00Z').getUTCDay()+6)%7);
const todayWeek=()=>monday(new Date().toISOString().slice(0,10));
const label=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const compact={fontSize:FS.meta,padding:'12px 8px',minWidth:0,whiteSpace:'normal',overflowWrap:'anywhere',flex:'1 1 105px'};
const field={width:'100%',boxSizing:'border-box',minHeight:48,fontSize:FS.body,background:C.raise,color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.s,padding:SP.x2};
const dayKinds={unselected:'No selected programme shared',gym:'Gym training','gym-and-sport':'Gym + combat training',sport:'Combat training (no gym)',rest:'Rest day','legacy-non-gym':'No gym scheduled (combat load unknown)'};
const completionLabels={'not-applicable':'','future':'Upcoming session','shared-completed':'Completed · shared by athlete','shared-not-completed':'Not completed · shared by athlete','not-shared':'No completion shared'};
const assignmentLabel={pending:'Awaiting athlete acceptance',upcoming:'Accepted · starts later',accepted:'Accepted · local activation not guaranteed',ended:'Programme ended',unavailable:'Calendar unavailable'};
const summaries={'on-plan':'On plan','partly-on-plan':'Partly on plan','not-recorded':'Not recorded'};
const ownKeys=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===[...keys].sort().join(',');
const nonempty=x=>typeof x==='string'&&x.length>0&&x.length<=120;
const gymKind=k=>k==='gym'||k==='gym-and-sport';
const numeric=x=>Number.isSafeInteger(x)&&x>0;
function isWeek(p,week){
 if(!ownKeys(p,['week','today','nutritionGranted','assignments','days'])||p.week!==week||!date(p.today)||typeof p.nutritionGranted!=='boolean'||!Array.isArray(p.assignments)||!Array.isArray(p.days)||p.days.length!==7)return false;
 if(!p.assignments.every(a=>ownKeys(a,['id','title','effective','end','accepted','prescription','status'])&&nonempty(a.id)&&nonempty(a.title)&&date(a.effective)&&(a.end===null||date(a.end)&&a.end>=a.effective)&&typeof a.accepted==='boolean'&&['full','legacy','unavailable'].includes(a.prescription)&&Object.hasOwn(assignmentLabel,a.status)))return false;
 return p.days.every((d,i)=>{
  if(!ownKeys(d,['date','kind','assignment','plannedMinutes','completion',...(p.nutritionGranted?['nutrition']:[])])||d.date!==add(week,i)||!Object.hasOwn(dayKinds,d.kind)||!Object.hasOwn(completionLabels,d.completion))return false;
  const gym=gymKind(d.kind),unselected=d.kind==='unselected';
  if(unselected?d.assignment!==null:!ownKeys(d.assignment,['id','title','prescription'])||!p.assignments.some(a=>a.id===d.assignment.id&&a.title===d.assignment.title&&a.prescription===d.assignment.prescription&&a.accepted&&d.date>=a.effective&&d.date<=a.end))return false;
  if(gym?(!numeric(d.plannedMinutes)||d.plannedMinutes>90||(d.date>p.today?d.completion!=='future':!['not-shared','shared-completed','shared-not-completed'].includes(d.completion))):d.plannedMinutes!==null||d.completion!=='not-applicable')return false;
  if(!p.nutritionGranted)return true;
  const n=d.nutrition,dayType=gym||d.kind==='sport'?'training':d.kind==='rest'?'rest':null;
  if(!ownKeys(n,['dayType','target','checkins'])||n.dayType!==dayType||!Array.isArray(n.checkins)||d.date>p.today&&n.checkins.length)return false;
  if(n.target!==null&&(!dayType||!ownKeys(n.target,['id','dayType','effective','kcal','protein','carbs','fat','accepted'])||!nonempty(n.target.id)||n.target.dayType!==dayType||!date(n.target.effective)||n.target.effective>d.date||!numeric(n.target.accepted)||!['kcal','protein','carbs','fat'].every(k=>numeric(n.target[k]))))return false;
  return n.checkins.every(c=>ownKeys(c,['target','summary','effective','dayType'])&&nonempty(c.target)&&Object.hasOwn(summaries,c.summary)&&date(c.effective)&&c.effective<=d.date&&['training','rest'].includes(c.dayType));
 });
}
function DayNutrition({day,today}){
 const n=day.nutrition,matched=n.target;
 return <div style={{borderTop:'1px solid '+C.line,paddingTop:8,marginTop:8}}>
  <strong style={{fontSize:FS.body}}>Nutrition</strong>
  {!n.dayType?<Note>{day.kind==='legacy-non-gym'?'Training or rest is unknown: this older gym-only calendar does not record outside combat. No matching nutrition target.':'No selected programme for this date.'}</Note>:!matched?<Note>No accepted matching {n.dayType} target.</Note>:<><Note>{n.dayType==='training'?'Training day':'Rest day'} target: {matched.kcal} kcal · Protein {matched.protein}g · Carbs {matched.carbs}g · Fat {matched.fat}g</Note>{day.assignment?.prescription==='legacy'?<Note>Legacy gym calendar only; external combat load is unknown.</Note>:null}</>}
  {n.checkins.length?n.checkins.map(c=><Note key={c.target}>Shared self-report: {summaries[c.summary]||'Unrecognised summary'}{matched?.id!==c.target?' (previously shared against '+c.dayType+' target from '+c.effective+'; not a current matching target)':''}</Note>):day.date<=today&&matched?<Note>No nutrition summary shared.</Note>:null}
 </div>;
}
// This projection is read-only, scoped by the authenticated local service.
// Never retain stale data while refreshing, on member/role changes or error.
export function CoachAthleteWeek({controller,team,athlete,athleteLabel,refreshKey,refreshNonce=0,busy=false,onClose,referenceDate=null}){
 const referenceWeek=()=>date(referenceDate)?monday(referenceDate):todayWeek();
 const [week,setWeek]=useState(referenceWeek),[data,setData]=useState(null),[error,setError]=useState(''),[checking,setChecking]=useState(true),[refresh,setRefresh]=useState(0);
 const [checkedAt,setCheckedAt]=useState(null);
 useEffect(()=>{
  let alive=true;setData(null);setError('');setCheckedAt(null);setChecking(true);
  if(!busy)controller.coachAthleteWeek({team,athlete,week}).then(p=>{if(!alive)return;if(!isWeek(p,week))throw Error('Unverified week projection');setData({projection:p,team,athlete,week,refreshKey,refreshNonce,refresh});setCheckedAt(new Date());},()=>{if(alive)setError('Shared week is unavailable. Check current access and connection, then refresh.');}).catch(()=>{if(alive){setData(null);setError('Shared week could not be verified. Refresh access.');}}).finally(()=>{if(alive)setChecking(false);});
  return()=>{alive=false;};
 },[controller,team,athlete,week,refreshKey,refreshNonce,refresh,busy]);
 const shown=busy||checking||data?.week!==week||data?.team!==team||data?.athlete!==athlete||data?.refreshKey!==refreshKey||data?.refreshNonce!==refreshNonce||data?.refresh!==refresh?null:data.projection;
 const navigate=d=>{setChecking(true);setData(null);setWeek(d);if(d===week)setRefresh(v=>v+1);};
 const due=shown?.days.filter(d=>['shared-completed','shared-not-completed','not-shared'].includes(d.completion))||[],count=status=>due.filter(d=>d.completion===status).length;
 return <section aria-label="Selected athlete week" style={{background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x3,marginBottom:SP.x3,display:'grid',gap:SP.x2}}>
  <Lab>Training and nutrition review</Lab><h3 style={{fontSize:FS.title,margin:0,overflowWrap:'anywhere'}}>{athleteLabel}</h3>
  <Note>Only the athlete's selected programme for this team and deliberately shared summaries are shown. No private training log, body data or food diary.</Note>
  <div style={{display:'flex',flexWrap:'wrap',gap:6}}><Btn s={compact} dis={busy||checking} on={()=>navigate(add(week,-7))}>PREVIOUS</Btn><Btn s={compact} dis={busy||checking} on={()=>navigate(referenceWeek())}>THIS WEEK</Btn><Btn s={compact} dis={busy||checking} on={()=>navigate(add(week,7))}>NEXT</Btn></div>
  <label>Week of (Monday; UTC development calendar)<input type="date" style={field} value={week} disabled={busy||checking} onChange={e=>{if(date(e.target.value))navigate(monday(e.target.value));}}/></label>
  <div style={{display:'flex',flexWrap:'wrap',gap:6}}><Btn s={{...compact,flex:'1 1 130px'}} dis={busy||checking} on={()=>{setChecking(true);setData(null);setRefresh(v=>v+1);}}>REFRESH WEEK</Btn><Btn s={{...compact,flex:'1 1 130px'}} on={onClose}>CLOSE REVIEW</Btn></div>
  {busy||checking?<p role="status">Checking current access…</p>:error?<p role="status">{error}</p>:shown?<>
   <h4 style={{fontSize:FS.body,margin:0}}>{label(shown.week)} – {label(add(shown.week,6))}</h4>
   <Note>Checked {checkedAt?.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}. Refresh for the latest shares.</Note>
   <div style={{background:C.raise,borderRadius:RAD.s,padding:10}}>
    <strong>Gym completion shared so far</strong>
    {due.length?<><Note>{count('shared-completed')} completed · {count('shared-not-completed')} reported not completed · {count('not-shared')} no report</Note><Note>{due.length} selected gym {due.length===1?'session':'sessions'} scheduled through today. No report is not evidence of a missed session; modified and incomplete workouts may not have been shared.</Note></>:<Note>No selected gym sessions due in this week.</Note>}
    {!shown.nutritionGranted?<Note>Nutrition access not granted or removed. No nutrition targets or reports available.</Note>:<Note>Nutrition is shared separately, with voluntary daily summaries only.</Note>}
   </div>
   {shown.days.map(d=><article aria-label={d.date} key={d.date} style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10}}>
    <strong>{label(d.date)}{d.date===shown.today?' · Today':''}</strong>
    <p style={{fontSize:FS.body,margin:'6px 0'}}>{dayKinds[d.kind]}{d.plannedMinutes!==null?' · '+d.plannedMinutes+' planned min':''}</p>
    {d.assignment?<Note>{d.assignment.title}{d.assignment.prescription==='legacy'?' · Older gym calendar':''}</Note>:null}
    {completionLabels[d.completion]?<Note>{completionLabels[d.completion]}</Note>:null}
    {shown.nutritionGranted?<DayNutrition day={d} today={shown.today}/>:null}
   </article>)}
   {controller.coachAmendmentBase&&controller.coachPreviewAmendment&&controller.coachProposeAmendment?<CoachAmendmentPanel key={team+':'+athlete+':'+week} controller={controller} team={team} athlete={athlete} week={week} days={shown.days} today={shown.today} refreshKey={refreshKey} busy={busy||checking}/>:null}
   {controller.coachPerformanceWeek?<CoachPerformanceWeek key={team+':'+athlete+':'+week} controller={controller} team={team} athlete={athlete} week={week} refreshKey={refreshKey} refreshNonce={refreshNonce} busy={busy||checking}/>:null}
   <details><summary style={{minHeight:44,paddingTop:8}}>Programme assignments ({shown.assignments.length})</summary>{shown.assignments.length?shown.assignments.map(p=><article key={p.id} style={{borderBottom:'1px solid '+C.line,padding:8}}>
    <strong>{p.title}</strong><Note>{p.effective}{p.end?' – '+p.end:''}</Note><Note>{assignmentLabel[p.status]||'Status unavailable'}{p.status==='ended'&&!p.accepted?' · Never accepted':''}{p.prescription==='legacy'?' · Older gym-only calendar':''}</Note>
   </article>):<Note>No assignments from this team.</Note>}<Note>Acceptance alone does not select a programme. Week cards above reflect selected dates only.</Note></details>
  </>:null}
 </section>;
}
