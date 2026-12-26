import React,{useState} from "react";
import {C,dsp,bdy,RAD,Btn,Eye,Lab,Note} from "./ui.jsx";
import {athleteIdentity,DISCIPLINES,EXPERIENCE,GENDERS} from "./athlete-identity.js";
import {HEIGHT_UNITS,WEIGHT_UNITS,heightUnit,weightUnit} from "./profile-units.js";
import {MeasurementInput,UnitChoice} from "./profile-units-ui.jsx";
const EMPTY={gender:null,heightUnit:"cm",weightUnit:"kg",age:"",height:"",weight:"",discipline:null,experience:null,compete:false,category:"",limit:""};
const inputStyle=()=>({display:"block",width:"100%",minHeight:48,boxSizing:"border-box",border:"1px solid "+C.line,background:C.raise,borderRadius:RAD.m,padding:10,color:C.chalk,fontSize:18});
const choiceStyle=on=>({minHeight:48,border:"1px solid "+(on?C.accent:C.line),background:on?C.raise:C.card,borderRadius:RAD.m,padding:10,color:on?C.accent:C.chalk,fontSize:15,fontWeight:on?800:600,cursor:"pointer"});
export function AthleteIdentityEditor({value,onSave,setup=false}){
 const [d,setD]=useState({...EMPTY,...(value||{}),heightUnit:heightUnit(value),weightUnit:weightUnit(value)}),[error,setError]=useState(""),[saved,setSaved]=useState(false);
 const change=patch=>{setD(x=>({...x,...patch}));setError("");setSaved(false)};
 const field=(key,label,type="number",extra={})=><label key={key} style={{display:"block",marginTop:10}}><Lab>{label}</Lab><input aria-label={label} type={type} value={d[key]??""} onChange={e=>change({[key]:e.target.value})} style={inputStyle()} {...extra}/></label>;
 const save=()=>{try{const next=athleteIdentity(d);onSave(next);setSaved(true);setError("")}catch(e){setError(e.message)}};
 return <section data-testid="athlete-profile-editor" style={{background:C.card,border:"1px solid "+C.line,borderRadius:RAD.l,padding:16,marginBottom:14}}>
  <Eye c={C.accent}>ATHLETE PROFILE</Eye>
  <h2 style={{...dsp,fontSize:22,color:C.chalk,margin:"4px 0"}}>Start with you</h2>
  <Note>Tell us about yourself so we can tailor your plan. All fields are optional.</Note>
  <UnitChoice label="Gender (optional)" choices={[["","Choose if you wish"],...GENDERS]} value={d.gender??""} onChange={gender=>change({gender:gender||null})}/>
  {field("age","Age (years)","number",{min:13,max:100})}
  <UnitChoice label="Height units" choices={HEIGHT_UNITS} value={d.heightUnit} onChange={heightUnit=>change({heightUnit})}/>
  <MeasurementInput key={"height-"+d.heightUnit} label="Height" unit={d.heightUnit} value={d.height} onChange={height=>change({height})}/>
  <UnitChoice label="Bodyweight units" choices={WEIGHT_UNITS} value={d.weightUnit} onChange={weightUnit=>change({weightUnit})}/>
  <MeasurementInput key={"weight-"+d.weightUnit} label="Current bodyweight" unit={d.weightUnit} value={d.weight} onChange={weight=>change({weight})}/>
  <Note>Change these preferences later in your profile. Training loads and programme prescriptions remain in kg.</Note>
  <div style={{marginTop:14}}><Lab>Your discipline</Lab></div>
  <div role="group" aria-label="Discipline" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginTop:8}}>
  {DISCIPLINES.map(([id,label])=><button type="button" key={id} aria-pressed={d.discipline===id} style={choiceStyle(d.discipline===id)} onClick={()=>change({discipline:id})}>{label}</button>)}</div>
  <Note>Strength and conditioning built for combat athletes. Sport-specific skills still need their own coaching.</Note>
  <div style={{marginTop:14}}><Lab>Training experience</Lab></div>
  <div role="group" aria-label="Training experience" style={{display:"grid",gap:6,marginTop:8}}>{EXPERIENCE.map(([id,label])=><button type="button" key={id} aria-pressed={d.experience===id} style={choiceStyle(d.experience===id)} onClick={()=>change({experience:id})}>{label}</button>)}</div>
  <label style={{display:"flex",alignItems:"center",gap:10,fontSize:18,marginTop:16,minHeight:44,color:C.chalk}}><input type="checkbox" checked={d.compete===true} onChange={e=>change({compete:e.target.checked})}/>I compete in a weight category</label>
  {d.compete?<>
   {field("category","Weight category name (optional)","text",{maxLength:50})}
   <MeasurementInput key={"limit-"+d.weightUnit} label="Official weight limit" unit={d.weightUnit} value={d.limit} onChange={limit=>change({limit})}/>
   <Note>Enter your official limit. This does not start a weight cut.</Note>
  </>:<Note>Not competing? No weight category is needed.</Note>}
  {d.age!==""&&d.age!=null&&Number(d.age)<18?<Note c={C.warn}>The programmes are intended for adults. Under-18 athletes need appropriate coaching; the app will not activate physique calorie targets based on this profile.</Note>:null}
  {error?<Note c={C.bad}>{error}</Note>:null}
  <Btn fill c={C.accent} s={{width:"100%",marginTop:16}} on={save}>{setup?"CONTINUE":saved?"PROFILE SAVED":"SAVE PROFILE"}</Btn>
 </section>
}
