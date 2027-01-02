// The coach's team roster. A small team shows every athlete in full. A
// larger team shows one short row per athlete, the ones who need the coach
// first with the reason and the one useful next step, so a coach with a
// dozen athletes sees who to deal with on the first screen.
// Everything shown comes from what each athlete agreed to share.
// Development preview against the stand-in service.
import React,{useEffect,useState} from 'react';
import {C,Btn,Lab,Note,bdy,dsp,RAD,FS} from './ui.jsx';
import {rosterOverview} from './coach-roster-summary.js';
import {rosterAttention,GROUP_TITLE} from './coach-attention.js';
import {weekLine} from './coach-progress-ui.jsx';
import {clockTime} from './coach-freshness.js';

export const OPEN_ALL_UP_TO=5;
const box={background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:14,marginBottom:10};
const rowBox={borderTop:'1px solid '+C.line,padding:'10px 0',minWidth:0};
const head={...bdy,display:'block',width:'100%',minHeight:48,textAlign:'left',background:'transparent',border:0,padding:'4px 0',color:C.chalk,fontSize:FS.body,cursor:'pointer',overflowWrap:'anywhere'};
const groupTitle={...bdy,fontSize:FS.meta,fontWeight:700,letterSpacing:.6,textTransform:'uppercase',color:C.chalk,margin:'14px 0 2px'};

function Details({row,busy,canWeek,reviewing,onWeek,onPropose,onRemove,skip,readOnly=false}){
 const m=row.member,done=(m.completion||[]).filter(c=>c.completed).length;
 return <div>
  <Note>{(m.assignments||[]).length} assignments · {done} completed sessions shared</Note>
  <Note>{row.status.line}</Note>
  {(m.assignments||[]).map(a=><Note key={a.id}>{a.planRef} · {a.accepted?'Accepted':'Pending'} · {a.effective}</Note>)}
  {row.weeks.map((w,i)=><Note key={w.week}>{weekLine(w,i===row.weeks.length-1)}</Note>)}
  {row.notSharing?<Note>This athlete has chosen not to share workout reports. That is their choice and says nothing about their training.</Note>:null}
  <div style={{marginTop:8}}>
   {canWeek&&skip!=='week'?<Btn fill={reviewing} dis={busy} s={{width:'100%',marginBottom:6}} on={()=>onWeek(row.athlete)}>VIEW ATHLETE WEEK</Btn>:null}
   {!readOnly&&skip!=='propose'?<Btn dis={busy} s={{width:'100%',marginBottom:6}} on={()=>onPropose(row.athlete,false)}>ASSIGN PROGRAMME</Btn>:null}
   {!readOnly?<Btn c={C.oxide} s={{width:'100%'}} on={()=>onRemove(row.athlete)}>REMOVE ACCESS…</Btn>:null}
  </div>
 </div>;
}

export function CoachRosterPanel({roster,progress=null,today,busy=false,checkedAt=null,canWeek=false,reviewAthlete=null,onWeek,onPropose,onRemove,readOnly=false}){
 const members=roster?.members||[],view=rosterAttention(members,progress,today),compact=members.length>OPEN_ALL_UP_TO;
 const [open,setOpen]=useState(null);
 // A row that has left the team cannot stay open.
 useEffect(()=>{if(open&&!members.some(m=>m.athlete===open))setOpen(null);},[roster]);
 const reason=row=>row.group==='needs'?row.reasons.map(r=><Note key={r.flag} c={C.oxide}>{r.text}</Note>):row.waiting?<Note>{row.short}</Note>:null;
 return <div style={box} data-testid="coach-roster">
  <Lab>Team roster</Lab>
  {members.length&&!compact?<Note>{rosterOverview(members,today)}</Note>:null}
  {members.length&&compact?<Note c={C.chalk}>{view.summary}</Note>:null}
  {checkedAt?<Note>Checked at {clockTime(checkedAt)}. Re-checked every minute while this page is open.</Note>:null}
  {!members.length?<Note>No athletes have accepted an invitation yet.</Note>:null}
  {!compact?view.rows.map(row=><div key={row.athlete} style={{marginBottom:12,borderBottom:'1px solid '+C.line,paddingBottom:8}}>
   <div style={{...dsp,overflowWrap:'anywhere'}}>{row.name}</div>
   {reason(row)}
   <Details row={row} busy={busy} canWeek={canWeek} reviewing={reviewAthlete===row.athlete} onWeek={onWeek} onPropose={onPropose} onRemove={onRemove} readOnly={readOnly}/>
  </div>):['needs','waiting','fine'].filter(g=>view.count[g]).map(g=><section key={g} aria-label={GROUP_TITLE[g]+', '+view.count[g]}>
   <h3 style={groupTitle}>{GROUP_TITLE[g]} · {view.count[g]}</h3>
   {view.sorted.filter(r=>r.group===g).map(row=>{const isOpen=open===row.athlete;return <div key={row.athlete} style={rowBox}>
    <button type="button" style={head} aria-expanded={isOpen} aria-label={row.name+(isOpen?', hide details':', show details')} onClick={()=>setOpen(isOpen?null:row.athlete)}>
     <strong style={{display:'block'}}>{row.name}</strong>
     <span style={{display:'block',color:g==='needs'?C.oxide:C.ash,lineHeight:1.45}}>{row.short}</span>
     <span style={{display:'block',color:C.ash,fontSize:FS.meta,marginTop:2}}>{isOpen?'Hide details':'Show details'}</span>
    </button>
    {!readOnly&&g==='needs'&&row.action==='propose'?<Btn fill dis={busy} s={{width:'100%',marginTop:6}} label={'Propose a programme for '+row.name} on={()=>onPropose(row.athlete,true)}>PROPOSE A PROGRAMME</Btn>:null}
    {g==='needs'&&row.action==='week'&&canWeek?<Btn fill={reviewAthlete===row.athlete} dis={busy} s={{width:'100%',marginTop:6}} label={'View the week of '+row.name} on={()=>onWeek(row.athlete)}>VIEW THEIR WEEK</Btn>:null}
    {isOpen?<>{row.reasons.slice(1).map(r=><Note key={r.flag} c={C.oxide}>{r.text}</Note>)}<Details row={row} busy={busy} canWeek={canWeek} reviewing={reviewAthlete===row.athlete} onWeek={onWeek} onPropose={onPropose} onRemove={onRemove} skip={g==='needs'?row.action:null} readOnly={readOnly}/></>:null}
   </div>;})}
  </section>)}
  {members.length&&!view.fromSharedWeeks?<Note>Reasons here come from programmes only. Four-week reports are shown when they can be checked.</Note>:null}
 </div>;
}
