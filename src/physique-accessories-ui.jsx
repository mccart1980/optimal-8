import React,{useState} from "react";
import {C,RAD,Card,Eye,Note,Btn} from "./ui.jsx";
import {ACCESSORY_CHOICES,nextAccessoryMonday,accessoryChoicesAt,scheduleAccessoryChoices} from "./physique-accessories.js";
export function PhysiqueAccessoryChoices({history,goal,today,onSave,adult=true}){
 const next=nextAccessoryMonday(today),[choices,setChoices]=useState(()=>accessoryChoicesAt(history,next)),[saved,setSaved]=useState(false);
 const relevant=ACCESSORY_CHOICES.filter(x=>(Array.isArray(goal?.focus)&&goal.focus.includes(x.focus))||choices.includes(x.id));
 if(!adult||(!relevant.length&&!accessoryChoicesAt(history,next).length))return null;
 const change=id=>{setChoices(x=>x.includes(id)?x.filter(k=>k!==id):[...x,id]);setSaved(false)};
 return <Card s={{padding:16,marginBottom:14}}>
 <Eye c={C.accent}>Personalise your accessory exercises</Eye>
 <Note>Optional choices for Strength, Power and Physique only. If the exercise appears in the Sunday programme, the selected variant replaces it from the next Monday ({next}). Main lifts, pairing, sets, reps, rest, history and fight programme stay the same. Choose only options you can perform comfortably with your equipment.</Note>
 {relevant.map(x=><label key={x.id} style={{display:"flex",gap:10,alignItems:"flex-start",marginTop:14,padding:12,background:C.raise,borderRadius:RAD.m,color:C.chalk,minHeight:48}}>
  <input type="checkbox" checked={choices.includes(x.id)} onChange={()=>change(x.id)} aria-label={x.title}/>
  <span style={{flex:1,fontSize:15,lineHeight:1.4}}><strong style={{display:"block",fontSize:18}}>{x.title}</strong><strong style={{display:"block",margin:"5px 0"}}>{x.option}</strong>{x.detail}</span>
 </label>)}
 <Btn fill c={C.accent} s={{width:"100%",marginTop:14}} on={()=>{onSave(scheduleAccessoryChoices(history,choices,today));setSaved(true)}}>{saved?"CHOICES SAVED":"APPLY CHOICES FROM NEXT MONDAY"}</Btn>
 <Note>Uncheck choices and save to return to the standard programme from the next Monday. Existing logged weeks are never relabelled.</Note>
 </Card>
}
