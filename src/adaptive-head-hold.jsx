// The head-injury hold for the new programmes. The older screens ask after every fight and only hold a later camp;
// a new programme can start at any time, so it has to respect the same question whenever it is still open.
// Stricter than headOpenOn, never looser: everything that held before still holds.
import React from "react";
import {C,FS,RAD,SP,soft,addDays} from "./ui.jsx";
import {headOpenOn} from "./builder.js";
import {HEAD_Q,HEAD_SYMPTOMS,HEAD_DOCTOR,HEAD_AE,HEAD_CLEARED} from "./safety.js";
export function openHeadHold(season,head,today){
  const open=headOpenOn(season,head,today);if(open)return open;
  const answers=head||{};
  // answered yes, with no all-clear marked: whatever has happened to the camp since
  const yes=Object.entries(answers).filter(([f,a])=>f<=today&&a?.a==="yes"&&!a.cleared).map(([f])=>f).sort().pop();
  if(yes)return {fight:yes,state:"yes"};
  // a check carried across a reset or a backup, never answered
  const ask=Object.entries(answers).filter(([f,a])=>f<=today&&a?.a==="ask").map(([f])=>f).sort().pop();
  if(ask)return {fight:ask,state:"ask"};
  // the last fight in the season that has been and gone, never answered
  const last=(season?.rows||[]).filter(r=>r.program==="camp"&&r.id==="FW"&&addDays(r.camp.fight,1)<=today).map(r=>r.camp.fight).sort().pop();
  return last&&!answers[last]?{fight:last,state:"ask"}:null;
}
const box={display:"grid",gap:SP.x3,background:soft(C.bad),borderRadius:RAD.m,padding:SP.x4,marginBottom:SP.x4,fontSize:FS.body,lineHeight:1.45,color:C.chalk};
const button={width:"100%",minHeight:52,borderRadius:RAD.s,border:"1px solid "+C.line,background:C.raise,color:C.chalk,font:"inherit",fontWeight:800,padding:SP.x2};
const p={margin:0,color:C.chalk};
export function HeadHoldPanel({hold,today,answer,setAnswer}){
  if(!hold)return null;
  return <section aria-label="Head injury check" style={box}><strong>Head check still open</strong>
    {hold.state==="yes"?<><p style={p}>{HEAD_DOCTOR}</p><p style={p}><strong>{HEAD_AE}</strong></p>
      <button type="button" style={button} onClick={()=>setAnswer(hold.fight,{...(answer||{a:"yes"}),cleared:today})}>{HEAD_CLEARED.toUpperCase()}</button></>
    :<><p style={p}>After your last fight: {HEAD_Q.toLowerCase()} {HEAD_SYMPTOMS}</p>
      <div style={{display:"flex",gap:SP.x2}}><button type="button" style={button} onClick={()=>setAnswer(hold.fight,{a:"yes",at:today})}>YES</button><button type="button" style={button} onClick={()=>setAnswer(hold.fight,{a:"no",at:today})}>NO</button></div></>}
    <p style={p}>The new programmes stay locked until this is settled.</p></section>;
}
