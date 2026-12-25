import React,{useEffect,useState,useRef} from "react";
import {C,RAD,Btn,Note,Lab} from "./ui.jsx";
import {PHYSIQUE_FOCUS} from "./physique-goal.js";
export function PhysiqueVisionPanel({photo,flow,onAccept,acceptBlock=""}){
 const [agree,setAgree]=useState(false),[busy,setBusy]=useState(false),[result,setResult]=useState(null),[message,setMessage]=useState("");
 const active=useRef(0);
 useEffect(()=>{active.current++;setAgree(false);setResult(null);setMessage("");setBusy(false);
   return()=>{active.current++;flow?.revoke()};},[photo,flow]);
 if(!photo||!flow)return null;
 const suggest=async()=>{const generation=active.current;setBusy(true);setResult(null);setMessage("");try{
  const token=await flow.consent(photo,agree);if(active.current!==generation){flow.revoke();return;}
  const r=await flow.analyse(photo,token);if(active.current===generation){setResult(r);if(r.status==="uncertain")setMessage("The main training focus wasn't clear. Choose your own focus below.");}
 }catch(e){if(active.current===generation)setMessage(e.message||"Analysis unavailable. Choose your goals manually.");}
 finally{if(active.current===generation){setAgree(false);setBusy(false);}}};
 return <div data-testid="physique-vision-panel" style={{marginTop:12,padding:12,background:C.raise,borderRadius:RAD.m}}>
  <Lab>Ask AI about this reference</Lab>
  <Note>Only this selected picture is sent to {flow.disclosure.processor}. No athlete measurements or training records are sent. {flow.disclosure.retention}</Note>
  <Note><a href={flow.disclosure.privacyURL} target="_blank" rel="noopener noreferrer" style={{color:C.accent}}>Read the processor's privacy information</a></Note>
  <label style={{display:"flex",gap:10,minHeight:44,alignItems:"center",color:C.chalk,fontSize:15}}><input type="checkbox" checked={agree} disabled={busy} onChange={e=>setAgree(e.target.checked)}/>I agree to send this photo for analysis once.</label>
  <Btn fill c={C.accent} s={{width:"100%",marginTop:8}} dis={!agree||busy} on={suggest}>{busy?"INTERPRETING REFERENCE":"SUGGEST TRAINING FOCUS"}</Btn>
  {message?<Note>{acceptBlock&&message.startsWith("Suggestion copied")?"The copied focus was cleared when you changed goals. Your current goal does not use appearance-based focus.":message}</Note>:null}
  {result?.status==="suggestion"?<div data-testid="physique-vision-result">
   <Lab>Suggested focus, not a prescription</Lab>
   <Note c={C.chalk}>{result.focus.map(id=>PHYSIQUE_FOCUS.find(f=>f[0]===id)?.[1]).filter(Boolean).join(" · ")}</Note>
   <Note>{result.visibility==="limited"?"Some areas were not clear in the picture. ":""}The app cannot tell your target weight or body fat from this photo. Review and edit the focus before saving; nutrition uses your own details.</Note>
   <div role="status"><Note>{acceptBlock||"Copy the focus into your chosen goal to review and save. Your programme and nutrition are not changed by this suggestion."}</Note></div>
   <Btn c={C.accent} s={{width:"100%"}} dis={!!acceptBlock} on={()=>{if(acceptBlock)return;onAccept({focus:result.focus,direction:result.direction});setResult(null);setMessage("Suggestion copied to your draft. Review before saving.")}}>USE SUGGESTED FOCUS</Btn>
   <Btn small c={C.ash} s={{width:"100%",marginTop:8}} on={()=>{setResult(null);setMessage("Suggestion dismissed. Your choices are unchanged.")}}>KEEP MY OWN CHOICES</Btn>
  </div>:null}
 </div>
}
