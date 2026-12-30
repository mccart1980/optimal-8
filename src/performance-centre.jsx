import {hasSensorMorningField} from './native-morning-observation.js';
import {compareWorkload,sessionState,workingByLift} from "./session-workload.js";
/* Read-only performance presentation. No estimated composite athlete score:
   each tile identifies the exact recorded measure and its comparison. */
import React, { useState, useMemo } from "react";
import { C, dsp, bdy, mno, big, cap, RAD, FS, Icon, Card, Btn } from "./ui.jsx";
import { Trend, Spark } from "./charts.jsx";
import { weekNumbers, isoAdd, mondayOf, shortDate } from "./progress.jsx";
import { bestSet } from "./metrics.js";
import { exerciseDisplayName } from "./exercise-names.js";
const round = (v, n=1) => Number.isFinite(v) ? Number(v.toFixed(n)) : null;
const signed = (v) => (v>0?"+":v<0?"−":"") + Math.abs(round(v));
const finite = (x) => x!=null && x!=="" && Number.isFinite(Number(x));
const last = (xs) => xs[xs.length-1];
const subStyle=()=>({...bdy,fontSize:FS.meta,lineHeight:1.35,color:C.ash});
const colour=(k)=>k==="up"||k==="on"?C.good:C.ash;
const describe = (m) => m && m.last ? (m.fmt?m.fmt(m.last.v):round(m.last.v))+(m.unit?" "+m.unit:"") : "—";
const dateLabel = (r) => r?.d ? shortDate(r.d) : r?.week ? "Week "+r.week : null;
function metricTile(id,title,icon,v,route) {
  // Prefer a measure with an actual comparison, rather than a single baseline.
  const compared=v?.ms?.filter(m=>m.was && m.last && finite(m.was.v)&&finite(m.last.v))||[];
  const m=compared[0] || v?.ms?.find(m=>m.last && finite(m.last.v));
  if(!m) return {id,title,icon,route,value:"—",status:"No readings yet",detail:"",next:"Next: first scheduled reading",measures:[],available:(v?.ms||[]).map(m=>m.n)};
  const d=m.was?m.last.v-m.was.v:null;
  const eligiblePercent = ["strength","power","engine"].includes(id) && m.was && m.was.v>0 && m.unit!=="%";
  const delta=d==null?null:eligiblePercent? signed(d/m.was.v*100)+"%":signed(d)+(m.unit?" "+m.unit:"");
  const date=dateLabel(m.was);
  return {id,title,icon,route,value:describe(m),label:id==="strength"?m.n+" working max":m.n,status:v.word,key:v.key,delta,deltaColour:m.move>0?C.good:C.ash,
    detail:m.was?"vs "+(date||"previous reading"):"Baseline only",source:m.source||(id==="movement"?"Total levels above level 1 across all ladders":m.n==="Fade held"?"Last round output divided by first round output":m.n==="Burst drop"?"First-to-last burst change":m.n==="Push press speed"?"Mean of logged left/right readings":null),next:id==="strength"?"Next: scheduled max test":id==="movement"?"Next: progress a level when ready":m.dir==="down"?"Next test: match or improve "+describe(m):"Next test: match or beat "+describe(m),unit:m.unit||"",values:(m.rows||[]).filter(x=>finite(x.v)).map(x=>Number(x.v)).slice(-12),measures:v.ms.filter(x=>x.last)};
}
function morningSeries(morning, field, today) {
  return Object.keys(morning||{}).filter(d=>d<=today && !hasSensorMorningField(morning[d],field) && finite(morning[d]?.[field])).sort().map(d=>({d,v:Number(morning[d][field])}));
}
function sevenAverage(rows, from,to) {
  const got=rows.filter(r=>r.d>=from&&r.d<=to);
  return got.length>=3?round(got.reduce((n,r)=>n+r.v,0)/got.length):null;
}
function recoveryTile(morning,today) {
  const r=morningSeries(morning,"rhr",today), h=morningSeries(morning,"hrv",today), a=sevenAverage(r,isoAdd(today,-6),today), b=sevenAverage(r,isoAdd(today,-13),isoAdd(today,-7)), ah=sevenAverage(h,isoAdd(today,-6),today);
  const d=a!=null&&b!=null?a-b:null;
  return {id:"recovery",title:"Recovery",icon:"heart",value:a!=null?a+" bpm":last(r)?last(r).v+" bpm":"—",
    label:a!=null?"7-day resting pulse":last(r)?"Latest resting pulse":"Resting pulse",
    delta:d==null?null:signed(d)+" bpm",deltaColour:C.ash,status:a==null?(last(r)?"More readings needed":"No readings yet"):"7-day average",
    detail:d==null?(ah==null?"3 readings per week for a comparison":"HRV average "+ah+" ms"):"vs preceding 7 days",source:a!=null?"Mean of "+r.filter(x=>x.d>=isoAdd(today,-6)&&x.d<=today).length+" recorded readings":last(r)?"Recorded "+shortDate(last(r).d):null,next:"Next: morning check",
    unit:"bpm",values:r.map(x=>x.v).slice(-12),measures:[{n:"Resting pulse",unit:"bpm",rows:r,last:last(r)},{n:"HRV",unit:"ms",rows:h,last:last(h)}].filter(x=>x.last)};
}
function physiqueTile(weights,body,today,goal,tolerance){
  const w=(weights||[]).filter(x=>finite(x.kg)&&x.d<=today).map(x=>({d:x.d,v:Number(x.kg)})), waist=(body||[]).filter(x=>x.d<=today&&finite(x.wa)).slice().sort((a,b)=>a.d.localeCompare(b.d)).map(x=>({d:x.d,v:Number(x.wa)}));
  const a=last(w),b=w.length>1?w[0]:null, wa=last(waist);
  const target=finite(goal)&&Number(goal)>0;
  const onTarget=target&&a&&a.v<=Number(goal)+(Number(tolerance)||0);
  return {id:"physique",title:"Physique",icon:"body",route:"body",value:a?a.v+" kg":"—",label:"Body weight",delta:a&&b?signed(a.v-b.v)+" kg":null,deltaColour:C.ash,
    key:onTarget?"on":"flat",status:a?target?(onTarget?"On the limit ✓":"Above the configured limit"):wa?"Waist "+wa.v+" cm":"Weight recorded":"No readings yet",detail:b?"since "+shortDate(b.d):"Record measurements to compare",source:target?"Limit "+goal+" kg"+(tolerance?" · tolerance "+tolerance+" kg":""):null,next:"Next: scheduled measurement",unit:"kg",values:w.map(x=>x.v).slice(-12),measures:[{n:"Body weight",unit:"kg",rows:w,last:a},{n:"Waist",unit:"cm",rows:waist,last:wa}].filter(m=>m.last)};
}
export function periodReport({log,isoOf,today,modeOf,bw,period,sessionEvidence}) {
  const start=period==="month"?isoAdd(today,-27):mondayOf(today);
  const days=period==="month"?28:Math.round((Date.parse(today)-Date.parse(start))/86400000)+1;
  const previousStart=period==="month"?isoAdd(start,-28):isoAdd(start,-7);
  const previousEnd=period==="month"?isoAdd(start,-1):isoAdd(previousStart,days-1);
  const now=weekNumbers(log,isoOf,start,today,modeOf,bw),was=weekNumbers(log,isoOf,previousStart,previousEnd,modeOf,bw);
  const bests=Object.values(now.lifts).map(L=>{const prior=bestSet(log,L.id,start,isoOf,L.md,bw);return prior&&L.best.score>prior.score+1e-9?{...L.best,n:exerciseDisplayName(L.id,L.n),id:L.id,md:L.md,prior}:null;}).filter(Boolean);
  const todayEvidence=sessionEvidence?.(today);
  const open=!!todayEvidence?.scheduled&&!sessionState(todayEvidence,workingByLift(log,today,isoOf)).complete;
  const pairs=[];
  if(!open&&sessionEvidence)for(let i=0;i<days;i++){
    const day=isoAdd(start,i),priorDay=isoAdd(previousStart,i);
    const a=sessionEvidence(day),b=sessionEvidence(priorDay);
    if(!a?.scheduled||!b?.scheduled)continue;
    const match=compareWorkload({log,day,priorDay,current:a,previous:b,isoOf,modeOf,label:shortDate(priorDay)});
    if(match.comparison)pairs.push(match);
  }
  const workload=open?{reason:"Today's session isn't finished yet"}:pairs.length?{now:pairs.reduce((n,x)=>n+x.now,0),was:pairs.reduce((n,x)=>n+x.prior,0),pairs:pairs.length}: {reason:"No matching completed sessions to compare"};
  return {start,previousStart,previousEnd,now,was,bests,days,open,workload};

}
export function twoPointComparison(values,unit="kg"){
  if(values.length!==2)return null;const [a,b]=values;if(!finite(a)||!finite(b))return null;
  const p=Number(a)>0?" ("+signed((Number(b)-Number(a))/Number(a)*100)+"%)":"";
  return String(round(Number(a),3))+" → "+String(round(Number(b),3))+(unit?" "+unit:"")+p;
}
function Details({tile,onOpen}) {
  return <Card s={{padding:14,marginTop:6}}><div style={{...dsp,fontSize:FS.lead,fontWeight:800,color:C.chalk}}>{tile.title} details</div>
    {tile.measures?.length?tile.measures.map((m,i)=><div key={i} style={{borderTop:"1px solid "+C.line,marginTop:12,paddingTop:12}}>
      <div style={{...bdy,fontSize:FS.body,fontWeight:700,color:C.chalk}}>{m.n} · {describe(m)}</div>
      {m.source?<div style={{...subStyle(),marginTop:4}}>{m.source}</div>:null}
      {m.was&&m.rows?.filter(x=>finite(x.v)).length!==2?<div style={subStyle()}>Previous comparison {m.was.v} {m.unit||""}{dateLabel(m.was)?" · "+dateLabel(m.was):""}</div>:null}
      {m.rows?.filter(x=>finite(x.v)).length===2?<div data-testid={tile.id==="strength"?"strength-two-readings":"measure-two-readings"} style={{...mno,fontSize:FS.body,fontWeight:800,color:C.chalk,marginTop:9}}>{twoPointComparison(m.rows.filter(x=>finite(x.v)).map(x=>x.v),m.unit)}</div>:m.rows?.length>1?<Trend data={m.rows.filter(x=>finite(x.v)).map((r,j)=>[dateLabel(r)||"Reading "+(j+1),Number(r.v)])} unit={m.unit||""} h={126} lineOnly/>:<div style={subStyle()}>More readings needed for a trend.</div>}
    </div>):<div style={{...subStyle(),marginTop:8}}>No recorded readings for this area yet.{tile.available?.length?" Record: "+tile.available.join(", ")+".":""}</div>}
    {tile.route?<Btn s={{width:"100%",marginTop:12}} on={()=>onOpen(tile.route)}>VIEW {tile.title.toUpperCase()} RECORDS</Btn>:null}
  </Card>;
}
export default function PerformanceCentre({lines,weights,weightGoal,weightTolerance,body,morning,weekStats,today,log,isoOf,modeOf,bw,onOpen,sessionEvidence}) {
  const [selected,setSelected]=useState(null),[period,setPeriod]=useState("week");
  const vals=Object.fromEntries(lines.map(([id,title,v])=>[id,v]));
  const tiles=[metricTile("strength","Strength","bar",vals.strength,"numbers"),
    metricTile("power","Explosive power","bolt",vals.power,"measure"),
    metricTile("engine","Conditioning","heart",vals.engine,"measure"),
    metricTile("movement","Movement","move",vals.movement,"range"),
    physiqueTile(weights,body,today,weightGoal,weightTolerance),recoveryTile(morning,today)];
  const complete=weekStats?.done||0, planned=weekStats?.planned||0;
  const due=weekStats?.due??planned, doneDue=weekStats?.doneDue??complete, pastDue=weekStats?.pastDue??0, donePast=weekStats?.donePast??0;
  const behind=Math.max(0,pastDue-donePast), status=!due?"Upcoming week":behind?behind+" earlier planned "+(behind===1?"day":"days")+" incomplete":"On track";
  const report=useMemo(()=>periodReport({log,isoOf,today,modeOf,bw,period,sessionEvidence}),[log,isoOf,today,modeOf,bw,period,sessionEvidence]);
  const active=tiles.find(x=>x.id===selected);
  const loggedDays=useMemo(()=>weekNumbers(log,isoOf,mondayOf(today),today,modeOf,bw).days,[log,isoOf,today,modeOf,bw]);
  const reportRows=[["Days with logged sets",report.now.days,report.was.days],["Sets logged",report.now.sets,report.was.sets]];
  return <section data-testid="performance-centre" aria-label="Athlete performance">
    <div className="o8-fighter-hero" style={{padding:16,marginBottom:10}}>
      <div style={cap(C.accent)}>YOUR ATHLETE PERFORMANCE</div>
      <div style={{...dsp,fontSize:FS.title,fontWeight:800,color:C.chalk,marginTop:5}}>Are you getting better?</div>
      <div style={{...subStyle(),marginTop:6}}>Tap a card to view your recorded history.</div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8,marginBottom:10}}>
      {tiles.map(t=><button type="button" key={t.id} data-performance={t.id} aria-expanded={selected===t.id} aria-label={"View "+t.title+" performance"} onClick={()=>setSelected(x=>x===t.id?null:t.id)}
        style={{minWidth:0,minHeight:174,textAlign:"left",display:"flex",flexDirection:"column",gap:5,padding:12,borderRadius:RAD.m,border:"1px solid "+(selected===t.id?C.accent:C.edge),background:C.card,color:C.chalk,cursor:"pointer"}}>
        <div style={{display:"flex",alignItems:"center",gap:6,color:C.accent}}><Icon n={t.icon} size={19}/><span style={{...dsp,fontSize:FS.meta,fontWeight:800,color:C.chalk}}>{t.title}</span></div>
        <div style={{...big,fontSize:FS.lead,fontWeight:800,lineHeight:1.13,color:C.chalk,overflowWrap:"anywhere",marginTop:3}}>{t.value}</div>
        <div style={{...subStyle(),minHeight:20}}>{t.label||t.status}</div>
        {t.values?.length!==2&&t.delta!=null?<div style={{...mno,fontSize:FS.meta,fontWeight:800,color:t.deltaColour}}>{t.delta}</div>:t.values?.length!==2&&t.label&&t.status!==t.label?<div style={{...subStyle(),color:colour(t.key)}}>{t.status}</div>:null}
        {t.values?.length>=2?<div style={{marginTop:"auto",minHeight:28,display:"flex",alignItems:"center"}}>{t.values.length===2?<span data-testid="tile-two-readings" style={{...mno,fontSize:FS.meta,fontWeight:700,color:C.chalk}}>{twoPointComparison(t.values,t.unit)}</span>:<Spark values={t.values} w={104} h={28}/>}</div>:null}
        {t.detail?<div style={{...subStyle(),fontSize:FS.meta}}>{t.detail}</div>:null}
        {t.id==="physique"&&t.source&&t.values?.length===2?<div style={{...subStyle(),color:colour(t.key)}}>{t.status}</div>:null}
        {t.source?<div data-testid={"metric-source-"+t.id} style={{...subStyle(),fontSize:FS.meta}}>{t.source}</div>:null}
        <div style={{...subStyle(),fontSize:FS.micro,color:C.chalk}}>{t.next}</div>
      </button>)}
      <button type="button" data-performance="consistency" aria-expanded={selected==="consistency"} onClick={()=>setSelected(x=>x==="consistency"?null:"consistency")}
        style={{gridColumn:"1/-1",minWidth:0,textAlign:"left",padding:14,borderRadius:RAD.m,border:"1px solid "+(selected==="consistency"?C.accent:C.edge),background:C.card,color:C.chalk,cursor:"pointer"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}><div><div style={{...mno,fontSize:FS.meta,fontWeight:700,color:C.accent}}>Training consistency</div><div data-testid="consistency-status" style={{...dsp,fontSize:FS.lead,fontWeight:800,marginTop:5,color:behind?C.chalk:C.good}}>{status}</div><div style={subStyle()}>{due?doneDue+" of "+due+" planned days due so far":"No training days due yet"}</div>{weekStats?.todayPlanned&&!weekStats.todayDone?<div style={subStyle()}>Today's planned day is still open</div>:null}</div><div style={{...big,color:C.chalk,fontSize:FS.lead,fontWeight:800,textAlign:"right"}}>{complete} / {planned||"—"}<div style={subStyle()}>Full days planned</div></div></div>
        <div role="progressbar" aria-label="Planned training days completed" aria-valuemax={planned||1} aria-valuenow={complete} style={{display:"flex",gap:4,marginTop:12}}>{Array.from({length:planned||1},(_,i)=><span key={i} style={{flex:1,height:6,borderRadius:9,background:i<complete?C.moss:C.line}}/>)}</div>
        <div data-testid="consistency-logged-days" style={{...subStyle(),marginTop:8}}>{loggedDays} {loggedDays===1?"day":"days"} with logged sets this week. Full days count after all planned work is complete.</div>{selected==="consistency"?<div style={{...subStyle(),marginTop:6}}>Sets and personal bests can be recorded before that day is complete. Future days do not count as missed.{behind?" Resume the current planned session; leave earlier missed days visible rather than backfilling them.":""}</div>:null}
      </button>
    </div>
    {active?<Details tile={active} onOpen={onOpen}/>:null}
    <Card s={{padding:14,marginTop:10}}>
      <div style={cap(C.accent)}>PERFORMANCE REPORT</div>
      <div style={{...dsp,fontSize:FS.lead,fontWeight:800,color:C.chalk,marginTop:6}}>{period==="week"?"Weekly review":"28-day development report"}</div>
      <div style={{display:"flex",gap:6,margin:"12px 0"}}>{[["week","THIS WEEK"],["month","LAST 28 DAYS"]].map(([k,label])=><button key={k} type="button" aria-pressed={period===k} onClick={()=>setPeriod(k)} style={{...mno,flex:1,minWidth:0,minHeight:44,borderRadius:RAD.s,border:"1px solid "+C.line,color:period===k?C.on:C.chalk,background:period===k?C.accent:C.card2,fontSize:FS.meta,fontWeight:700}}>{label}</button>)}</div>
      <div style={subStyle()}>{period==="week"?"So far this week, against the same days last week":shortDate(report.start)+" – "+shortDate(today)+" · compared with "+shortDate(report.previousStart)+" – "+shortDate(report.previousEnd)}</div>
      {reportRows.map(([label,n,p,u])=><div key={label} style={{borderTop:"1px solid "+C.line,padding:"10px 0",display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginTop:5}}><div><div style={{...bdy,fontSize:FS.body,fontWeight:700,color:C.chalk}}>{label}</div><div style={subStyle()}>{report.was.sets?"Previously "+p.toLocaleString("en-GB")+(u||""):"No prior sets recorded"}</div></div><div style={{...big,fontSize:FS.lead,fontWeight:800,color:C.chalk,textAlign:"right"}}>{report.now.sets?n.toLocaleString("en-GB")+(u||""):"—"}</div></div>)}
      {report.open?<div data-testid="weekly-open" style={subStyle()}>Today is still open · counts include sets logged so far.</div>:null}
      <div data-testid="weekly-workload" style={{borderTop:"1px solid "+C.line,padding:"10px 0",marginTop:5}}>
        <div style={{...bdy,fontSize:FS.body,fontWeight:700,color:C.chalk}}>Recorded load × reps</div>
        {report.workload.reason?<div style={{...subStyle(),marginTop:4}}>{report.workload.reason}</div>:<div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",marginTop:4}}><div style={subStyle()}>Previously {report.workload.was.toLocaleString("en-GB")} kg · {report.workload.pairs} matching completed {report.workload.pairs===1?"session":"sessions"} only</div><div style={{...big,fontSize:FS.lead,fontWeight:800,color:C.chalk,flexShrink:0}}>{report.workload.now.toLocaleString("en-GB")} kg</div></div>}
      </div>
      <div style={{borderTop:"1px solid "+C.line,paddingTop:10}}>
        <div data-testid="weekly-bests">
          {report.bests.length?[["Estimated strength bests",report.bests.filter(b=>b.md!=="bw")],["Count bests",report.bests.filter(b=>b.md==="bw")]].filter(([,rows])=>rows.length).map(([heading,rows],i)=><div key={heading} style={{marginTop:i?12:0}}>
            <div style={{...bdy,fontSize:FS.meta,fontWeight:800,color:C.moss}}>{heading} · {rows.length}</div>
            {rows.map(b=><div key={b.id} data-testid="weekly-best-row" style={{...bdy,fontSize:FS.body,color:C.chalk,marginTop:7}}><b>{b.n}</b> · {b.md==="bw"?b.r+" reps":(b.md==="add"?"+":"")+b.w+" kg × "+b.r}</div>)}
          </div>):<><div style={{...bdy,fontSize:FS.meta,fontWeight:800,color:C.moss}}>Personal bests · 0</div><div style={{...subStyle(),marginTop:6}}>{report.now.sets?"No new bests against older records in this period.":"Log completed sets to establish your history."}</div></>}
        </div>
      </div>
      <div style={{...subStyle(),marginTop:12}}>Training volume measures workload, not improvement by itself.</div>
    </Card>
  </section>;
}
