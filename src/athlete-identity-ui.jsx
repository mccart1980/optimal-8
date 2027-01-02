import React,{useState} from "react";
import {C,dsp,bdy,RAD,Btn,Eye,Lab,Note} from "./ui.jsx";
import {athleteIdentity,DISCIPLINES,EXPERIENCE,GENDERS} from "./athlete-identity.js";
import {HEIGHT_UNITS,WEIGHT_UNITS,heightUnit,weightUnit} from "./profile-units.js";
import {MeasurementInput,UnitChoice} from "./profile-units-ui.jsx";
const EMPTY={gender:null,heightUnit:"cm",weightUnit:"kg",age:"",height:"",weight:"",discipline:null,experience:null,compete:false,category:"",limit:""};
const inputStyle=()=>({display:"block",width:"100%",minHeight:48,boxSizing:"border-box",border:"1px solid "+C.line,background:C.raise,borderRadius:RAD.m,padding:10,color:C.chalk,fontSize:18});
const choiceStyle=on=>({minHeight:48,border:"1px solid "+(on?C.accent:C.line),background:on?C.raise:C.card,borderRadius:RAD.m,padding:10,color:on?C.accent:C.chalk,fontSize:15,fontWeight:on?800:600,cursor:"pointer"});
export function AthleteIdentityEditor({value,onSave,setup=false,compact=false}){
 const [d,setD]=useState({...EMPTY,...(value||{}),heightUnit:heightUnit(value),weightUnit:weightUnit(value)}),[error,setError]=useState(""),[saved,setSaved]=useState(false),[optionalOpen,setOptionalOpen]=useState(false);
 const change=patch=>{setD(x=>({...x,...patch}));setError("");setSaved(false)};
 const field=(key,label,type="number",extra={})=><label key={key} style={{display:"block",marginTop:10}}><Lab>{label}</Lab><input aria-label={label} type={type} value={d[key]??""} onChange={e=>change({[key]:e.target.value})} style={inputStyle()} {...extra}/></label>;
 const save=()=>{try{const next=athleteIdentity(d);if(compact&&!Number.isInteger(next.age))throw Error("Enter your age first.");if(compact&&next.age>=18&&!next.experience)throw Error("Choose your training experience first.");onSave(next);setSaved(true);setError("")}catch(e){setError(e.message);if(compact&&/Height|Weight|Competition limit/i.test(e.message))setOptionalOpen(true);}};
 const gender=<>  <UnitChoice label="Gender (optional)" choices={[["","Choose if you wish"],...GENDERS]} value={d.gender??""} onChange={gender=>change({gender:gender||null})}/>
</>,body=<>  <UnitChoice label="Height units" choices={HEIGHT_UNITS} value={d.heightUnit} onChange={heightUnit=>change({heightUnit})}/>
  <MeasurementInput key={"height-"+d.heightUnit} label="Height" unit={d.heightUnit} value={d.height} onChange={height=>change({height})}/>
  <UnitChoice label="Bodyweight units" choices={WEIGHT_UNITS} value={d.weightUnit} onChange={weightUnit=>change({weightUnit})}/>
  <MeasurementInput key={"weight-"+d.weightUnit} label="Current bodyweight" unit={d.weightUnit} value={d.weight} onChange={weight=>change({weight})}/>
  <Note>Training weights are always in kg.</Note>
</>,competition=<>  <label style={{display:"flex",alignItems:"center",gap:10,fontSize:18,marginTop:16,minHeight:44,color:C.chalk}}><input type="checkbox" checked={d.compete===true} onChange={e=>change({compete:e.target.checked})}/>I compete in a weight category</label>
  {d.compete?<>
   {field("category","Weight category name (optional)","text",{maxLength:50})}
   <MeasurementInput key={"limit-"+d.weightUnit} label="Official weight limit" unit={d.weightUnit} value={d.limit} onChange={limit=>change({limit})}/>
   <Note>Enter your official limit. This does not start a weight cut.</Note>
  </>:null}
</>;
 return <section data-testid="athlete-profile-editor" style={{background:C.card,border:"1px solid "+C.line,borderRadius:RAD.l,padding:16,marginBottom:14}}>
  <Eye c={C.accent}>ATHLETE PROFILE</Eye>
  <h2 style={{...dsp,fontSize:22,color:C.chalk,margin:"4px 0"}}>Start with you</h2>
  <Note>{compact?"Choose your lifting experience.":"This shapes your plan. Skip anything you like."}</Note>
  {!compact?gender:null}
  {field("age","Age (years)","number",{min:13,max:100})}
  {!compact?body:null}
  {compact?<details><summary style={{minHeight:44,padding:'10px 0'}}>Optional: discipline</summary>  <div style={{marginTop:14}}><Lab>Your discipline</Lab></div>
  <div role="group" aria-label="Discipline" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginTop:8}}>
  {DISCIPLINES.map(([id,label])=><button type="button" key={id} aria-pressed={d.discipline===id} style={choiceStyle(d.discipline===id)} onClick={()=>change({discipline:id})}>{label}</button>)}</div>
</details>:<>  <div style={{marginTop:14}}><Lab>Your discipline</Lab></div>
  <div role="group" aria-label="Discipline" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginTop:8}}>
  {DISCIPLINES.map(([id,label])=><button type="button" key={id} aria-pressed={d.discipline===id} style={choiceStyle(d.discipline===id)} onClick={()=>change({discipline:id})}>{label}</button>)}</div>
</>}
  <div style={{marginTop:14}}><Lab>Training experience</Lab></div>
  <div role="group" aria-label="Training experience" style={{display:"grid",gap:6,marginTop:8}}>{EXPERIENCE.map(([id,label])=><button type="button" key={id} aria-pressed={d.experience===id} style={choiceStyle(d.experience===id)} onClick={()=>change({experience:id})}>{label}</button>)}</div>
  {compact?<details open={optionalOpen} onToggle={e=>setOptionalOpen(e.currentTarget.open)} style={{marginTop:12,borderTop:"1px solid "+C.line}}><summary style={{minHeight:48,padding:"12px 0",boxSizing:"border-box",cursor:"pointer",fontWeight:700}}>Optional: body measurements and competition category</summary>{gender}{body}{competition}</details>:competition}
  {d.age!==""&&d.age!=null&&Number(d.age)<18?<Note c={C.warn}>The programmes are intended for adults. Under-18 athletes need appropriate coaching; the app will not activate physique calorie targets based on this profile.</Note>:null}
  {error?<div role="alert"><Note c={C.bad}>{error}</Note></div>:null}
  <Btn fill c={C.accent} s={{width:"100%",marginTop:16}} on={save}>{setup?"CONTINUE":saved?"PROFILE SAVED":"SAVE PROFILE"}</Btn>
 </section>
}
