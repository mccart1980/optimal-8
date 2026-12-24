import React,{useState} from "react";
import {registerPlugin} from "@capacitor/core";
import {C,Btn,Note,Lab,bdy} from "./ui.jsx";
const LABELS=[["restingHeartRate","Resting heart rate","bpm"],["hrv","Heart rate variability (SDNN)","ms"],["bodyMass","Body weight","kg"]];
export function NativeHealthPanel({health=registerPlugin("FighterHealth")}){
 const [readings,setReadings]=useState(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const read=async(request)=>{
   setBusy(true);setMessage("");setReadings(null);
   try{
     if(request){const allowed=await health.requestRead();if(!allowed.available||!allowed.requestCompleted){setMessage("Apple Health request unavailable or not completed.");return;}}
     const result=await health.latest();
     if(!result.available){setMessage("Apple Health is unavailable on this device.");return;}
     setReadings(result.readings||{});
     if(!Object.keys(result.readings||{}).length)setMessage("No accessible readings. Check Health permissions or whether measurements have been recorded.");
   }catch{setMessage("Couldn't read Apple Health. Check permissions and try again.");}
   finally{setBusy(false);}
 };
 return <section data-testid="native-health-panel" style={{marginTop:15}}>
   <Lab>Apple Health · optional</Lab>
   <Note>View your latest resting heart rate, heart rate variability and weight. Read-only; nothing is added to training records, shared with the account service or uploaded. Access can be changed in Health at any time.</Note>
   <Btn dis={busy} s={{width:"100%",marginTop:8}} on={()=>read(true)}>CONNECT APPLE HEALTH</Btn>
   <Btn dis={busy} s={{width:"100%",marginTop:8}} on={()=>read(false)}>REFRESH READINGS</Btn>
   {readings?LABELS.map(([key,name,unit])=>{
     const r=readings[key];return <div key={key} style={{...bdy,color:C.chalk,fontSize:14,marginTop:12}}><div>{name}: {r&&Number.isFinite(r.value)?r.value.toFixed(unit==="kg"?1:0)+" "+unit:"No accessible reading"}</div>
       {r&&Number.isFinite(r.measuredAt)?<div style={{color:C.ash}}>{new Date(r.measuredAt).toLocaleString("en-GB")}</div>:null}</div>;
   }):null}
   {message?<p role="status" style={{...bdy,color:C.chalk,fontSize:14}}>{message}</p>:null}
 </section>;
}
