import React from "react";
import {C,dsp,bdy,mno,big,cap,RAD,FS,Icon} from "./ui.jsx";
import {historySummary,setDisplay} from "./workout-history.js";
const small=()=>({...bdy,color:C.ash,fontSize:FS.meta,lineHeight:1.3});
export default function WorkoutContext({history,mode,unit,next,target,planned,rest,formatDate}){
  const h=history.comparison, old=historySummary(h,mode,unit), targetText=target?.length?(mode==="add"?"+":"")+target.join("–")+" kg":null;
  /* the weight once, the sets and reps once. No weight to aim at: the sets and reps are the target */
  const own=!targetText&&next?(/^(\+?[\d.]+(?:–[\d.]+)? kg) × /.exec(next)||[])[1]:null,goal=targetText||own;
  const latestDifferent=history.latest&&h&&history.latest.key!==h.key;
  return <section data-testid="workout-context" aria-label="Previous training and today's load" style={{marginTop:12}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <div style={{background:C.card,border:"1px solid "+C.edge,borderRadius:RAD.m,padding:12,minWidth:0}}>
        <div style={ {...mno,fontSize:FS.meta,fontWeight:700,color:C.ash} }>{history.period||"Previous training"}</div>
        <div data-testid="workout-previous" style={{...big,fontSize:FS.title,fontWeight:800,color:C.chalk,lineHeight:1.12,marginTop:7,overflowWrap:"anywhere"}}>{old.value}</div>
        <div style={{...small(),marginTop:6}}>{old.detail}</div>
        {h?<div style={{...small(),marginTop:4}}>{formatDate(h.d)}</div>:null}
      </div>
      <div style={{background:C.card,border:"1px solid "+C.accent,borderRadius:RAD.m,padding:12,minWidth:0}}>
        <div style={{...mno,fontSize:FS.meta,fontWeight:700,color:C.accent}}>Today's target</div>
        <div data-testid="workout-target" style={{...big,fontSize:FS.title,fontWeight:800,color:C.chalk,lineHeight:1.12,marginTop:7,overflowWrap:"anywhere"}}>{goal||planned||next||"—"}</div>
        {goal?<div style={{...dsp,color:C.chalk,fontSize:FS.lead,fontWeight:800,lineHeight:1.2,marginTop:8}}>{planned}</div>:null}
        {rest?<div data-testid="workout-rest" style={{...dsp,color:C.chalk,fontSize:FS.lead,lineHeight:1.2,marginTop:6,fontWeight:800}}>Rest {rest}</div>:null}
      </div>
    </div>
    {latestDifferent?<div style={{...small(),margin:"8px 0 0"}}>More recent · {formatDate(history.latest.d)} · {historySummary(history.latest,mode,unit).value}</div>:null}
  </section>;
}

export function WorkoutHistoryDetails({history,mode,unit,formatDate,best=null}){return (
<div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",marginTop:8}}>
      
      <details style={{flex:1,minWidth:160,borderRadius:RAD.s,border:"1px solid "+C.line,padding:"0 10px"}}>
        <summary style={{...dsp,color:C.chalk,cursor:"pointer",fontWeight:700,fontSize:FS.meta,minHeight:44,padding:"10px 0"}}>Exercise history</summary>
        {best?<div data-testid="best-set" style={{...mno,fontSize:FS.meta,fontWeight:700,color:C.warn}}>★ {best}</div>:null}
        {history.recent.length?history.recent.map(x=><div key={x.key} style={{borderTop:"1px solid "+C.line,marginTop:8,paddingTop:8}}><div style={{...mno,fontSize:FS.meta,color:C.accent}}>{formatDate(x.d)}</div><div style={{...small(),marginTop:3}}>{x.sets.map((s,i)=>s?"Set "+(i+1)+": "+setDisplay(s,mode,unit):null).filter(Boolean).join(" · ")}</div></div>):<div style={{...small(),marginTop:8}}>No earlier completed sets for this exercise.</div>}
      </details>
    </div>
);}
