import React,{useState} from "react";
import {C,dsp,bdy,RAD,Btn,Eye,Lab,Note} from "./ui.jsx";
import {athleteIdentity,DISCIPLINES,EXPERIENCE} from "./athlete-identity.js";
const EMPTY={age:"",height:"",weight:"",discipline:null,experience:null,compete:false,category:"",limit:""};
const inputStyle=()=>({display:"block",width:"100%",minHeight:48,boxSizing:"border-box",border:"1px solid "+C.line,background:C.raise,borderRadius:RAD.m,padding:10,color:C.chalk,fontSize:18});
const choiceStyle=on=>({minHeight:48,border:"1px solid "+(on?C.accent:C.line),background:on?C.raise:C.card,borderRadius:RAD.m,padding:10,color:on?C.accent:C.chalk,fontSize:15,fontWeight:on?800:600,cursor:"pointer"});
export function AthleteIdentityEditor({value,onSave,setup=false}){
 const [d,setD]=useState({...EMPTY,...(value||{})}),[error,setError]=useState(""),[saved,setSaved]=useState(false);
 const change=patch=>{setD(x=>({...x,...patch}));setError("");setSaved(false)};
 const field=(key,label,type="number",extra={})=><label key={key} style={{display:"block",marginTop:10}}><Lab>{label}</Lab><input aria-label={label} type={type} value={d[key]??""} onChange={e=>change({[key]:e.target.value})} style={inputStyle()} {...extra}/></label>;
 const save=()=>{try{const next=athleteIdentity(d);onSave(next);setSaved(true);setError("")}catch(e){setError(e.message)}};
 return <section data-testid="athlete-profile-editor" style={{background:C.card,border:"1px solid "+C.line,borderRadius:RAD.l,padding:16,marginBottom:14}}>
  <Eye c={C.accent}>ATHLETE PROFILE</Eye>
  <h2 style={{...dsp,fontSize:22,color:C.chalk,margin:"4px 0"}}>Start with you</h2>
  <Note>Use your actual measurements and training background. These are your own records, not another athlete’s. Leave anything blank if you prefer not to share it.</Note>
  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
   {field("age","Age (years)","number",{min:13,max:100})}{field("height","Height (cm)","number",{min:100,max:240})}
  </div>
  {field("weight","Current bodyweight (kg)","number",{min:30,max:250,step:0.1})}
  <div style={{marginTop:14}}><Lab>Your discipline</Lab></div>
  <div role="group" aria-label="Discipline" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginTop:8}}>
  {DISCIPLINES.map(([id,label])=><button type="button" key={id} aria-pressed={d.discipline===id} style={choiceStyle(d.discipline===id)} onClick={()=>change({discipline:id})}>{label}</button>)}</div>
  <Note>Optimal Fighter's current plans are combat conditioning and strength plans built around boxing. Other disciplines can use the strength and conditioning work; this does not replace skill-specific coaching.</Note>
  <div style={{marginTop:14}}><Lab>Training experience</Lab></div>
  <div role="group" aria-label="Training experience" style={{display:"grid",gap:6,marginTop:8}}>{EXPERIENCE.map(([id,label])=><button type="button" key={id} aria-pressed={d.experience===id} style={choiceStyle(d.experience===id)} onClick={()=>change({experience:id})}>{label}</button>)}</div>
  <label style={{display:"flex",alignItems:"center",gap:10,fontSize:18,marginTop:16,minHeight:44,color:C.chalk}}><input type="checkbox" checked={d.compete===true} onChange={e=>change({compete:e.target.checked})}/>I compete in a weight category</label>
  {d.compete?<>
   {field("category","Weight category name (optional)","text",{maxLength:50})}
   {field("limit","Official weight limit (kg)","number",{min:30,max:250,step:0.1})}
   <Note>Enter the limit from your own competition rules. This records your category only; it never starts a weight cut. A booked fight, its actual weigh-in and the separate season settings are required.</Note>
  </>:<Note>Not competing? No weight category is needed.</Note>}
  {d.age!==""&&d.age!=null&&Number(d.age)<18?<Note c={C.warn}>The programmes are intended for adults. Under-18 athletes need appropriate coaching; the app will not activate physique calorie targets based on this profile.</Note>:null}
  {error?<Note c={C.bad}>{error}</Note>:null}
  <Btn fill c={C.accent} s={{width:"100%",marginTop:16}} on={save}>{setup?"CONTINUE":saved?"PROFILE SAVED":"SAVE PROFILE"}</Btn>
 </section>
}
