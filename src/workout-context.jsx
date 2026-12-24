import React from "react";
import {C,dsp,bdy,mno,big,cap,RAD,FS,Icon} from "./ui.jsx";
import {historySummary,setDisplay} from "./workout-history.js";
const small=()=>({...bdy,color:C.ash,fontSize:FS.meta,lineHeight:1.3});
export default function WorkoutContext({history,mode,unit,next,target,planned,rest,formatDate}){
  const h=history.comparison, old=historySummary(h,mode,unit), targetText=target?.length?(mode==="add"?"+":"")+target.join("–")+" kg":null;
  const latestDifferent=history.latest&&h&&history.latest.key!==h.key;
  return <section data-testid="workout-context" aria-label="Previous training and today's load" style={{marginTop:12}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <div style={{background:C.card,border:"1px solid "+C.edge,borderRadius:RAD.m,padding:12,minWidth:0}}>
        <div style={cap(C.ash)}>{history.period||"Previous training"}</div>
        <div data-testid="workout-previous" style={{...big,fontSize:FS.title,fontWeight:800,color:C.chalk,lineHeight:1.12,marginTop:7,overflowWrap:"anywhere"}}>{old.value}</div>
        <div style={{...small(),marginTop:6}}>{old.detail}</div>
        {h?<div style={{...small(),marginTop:4}}>{formatDate(h.d)}</div>:null}
      </div>
      <div style={{background:C.card,border:"1px solid "+C.accent,borderRadius:RAD.m,padding:12,minWidth:0}}>
        <div style={cap(C.accent)}>{targetText?"Today's target":"Next set"}</div>
        <div data-testid="workout-target" style={{...big,fontSize:FS.title,fontWeight:800,color:C.chalk,lineHeight:1.12,marginTop:7,overflowWrap:"anywhere"}}>{targetText||next||"—"}</div>
        <div style={{...small(),marginTop:6}}>{planned}</div>
        {targetText&&next?<div style={{...small(),marginTop:4}}>Next: {next}</div>:null}
      </div>
    </div>
    {latestDifferent?<div style={{...small(),margin:"8px 0 0"}}>More recent · {formatDate(history.latest.d)} · {historySummary(history.latest,mode,unit).value}</div>:null}
    <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",marginTop:8}}>
      {rest?<span style={{...mno,color:C.ash,fontSize:FS.meta,display:"flex",gap:5,alignItems:"center"}}><Icon n="timer" size={18}/>{rest} rest</span>:null}
      <details style={{flex:1,minWidth:160,borderRadius:RAD.s,border:"1px solid "+C.line,padding:"8px 10px"}}>
        <summary style={{...dsp,color:C.chalk,cursor:"pointer",fontWeight:700,fontSize:FS.meta}}>Exercise history</summary>
        {history.recent.length?history.recent.map(x=><div key={x.key} style={{borderTop:"1px solid "+C.line,marginTop:8,paddingTop:8}}><div style={{...mno,fontSize:FS.meta,color:C.accent}}>{formatDate(x.d)}</div><div style={{...small(),marginTop:3}}>{x.sets.map((s,i)=>s?"Set "+(i+1)+": "+setDisplay(s,mode,unit):null).filter(Boolean).join(" · ")}</div></div>):<div style={{...small(),marginTop:8}}>No earlier completed sets for this exercise.</div>}
      </details>
    </div>
  </section>;
}
