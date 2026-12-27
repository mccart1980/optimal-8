import React,{useEffect,useState,useRef,useImperativeHandle} from "react";
import {C,soft,dsp,bdy,RAD,Btn,Card,Eye,Lab,Fld,Note,Icon} from "./ui.jsx";
import {PhysiqueVisionPanel} from "./physique-vision-ui.jsx";
import {getNativeAccountRuntime} from "./native-account-runtime.js";
import {adultForGoal,profileWeight,estimateGymDayMaintenance,ACTIVITY_CHOICES,leanDeficitAllowed} from "./athlete-identity.js";
import {PHYSIQUE_REFERENCE_KEY,PHYSIQUE_GOALS,PHYSIQUE_FOCUS,cleanPhysiqueGoal,validGoal,physiqueGoalName,physiqueRecommendedProgramme,focusNames,physiqueCalorieTargets,customGymMacros} from "./physique-goal.js";

import {weightUnit} from "./profile-units.js";
import {MeasurementInput} from "./profile-units-ui.jsx";

const imageOK=x=>typeof x==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x)&&x.length<600000;
// Decode a selected picture locally and keep only a small JPEG without EXIF.
// No uploading, analytics, facial recognition, or inference of body fat.
async function photoFromFile(file){
 if(!file||file.size>8000000||!(/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)||(!file.type&&/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))))throw Error("Select a supported photo under 8 MB.");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;try{await img.decode()}catch{throw Error("This photo format could not be opened. Try a JPEG or PNG copy.")}
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Unreadable image.");
  const scale=Math.min(1,720/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Could not read picture.");
  ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--o8-ink").trim()||"black";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const out=canvas.toDataURL("image/jpeg",0.8);
  if(!imageOK(out))throw Error("Picture could not be kept at a safe size.");
  return out;
 }finally{URL.revokeObjectURL(url);}
}
function ReferencePhoto({onSuggested,vision,acceptBlock}){
 const [photo,setPhoto]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),ref=useRef(null);
 useEffect(()=>{let live=true;window.storage?.get(PHYSIQUE_REFERENCE_KEY).then(r=>{if(live&&imageOK(r?.value))setPhoto(r.value)}).catch(()=>{});return()=>{live=false}},[]);
 const add=async f=>{if(!f)return;setBusy(true);setStatus("");try{const p=await photoFromFile(f);await window.storage.set(PHYSIQUE_REFERENCE_KEY,p);setPhoto(p);setStatus("Reference saved on this phone.");}catch(e){setStatus(e.message||"Picture could not be saved.");}finally{setBusy(false);}};
 const remove=async()=>{setBusy(true);try{await window.storage.delete(PHYSIQUE_REFERENCE_KEY);setPhoto("");setStatus("Reference removed.");}catch{setStatus("Couldn't remove the picture. Try again.");}finally{setBusy(false)}};
 return <div data-testid="physique-reference" style={{margin:"14px 0"}}>
  <Lab>SHOW US YOUR IDEAL PHYSIQUE</Lab>
  <Note>Upload a physique that inspires you. Think about the shape, muscle groups and athletic look you want to build towards.</Note>
  {photo?<img alt="Your saved physique inspiration" src={photo} style={{width:"100%",maxHeight:280,objectFit:"contain",borderRadius:RAD.m,background:C.raise}}/>:null}
  <Btn s={{width:"100%",marginTop:8}} dis={busy} on={()=>ref.current?.click()}>{photo?"CHANGE REFERENCE":"ADD AN INSPIRATION PHOTO"}</Btn>
  <input type="file" aria-label="Choose inspiration photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" ref={ref} hidden onChange={e=>{const f=e.target.files?.[0];e.target.value="";add(f)}}/>
  {photo?<Btn small c={C.ash} s={{width:"100%",marginTop:8}} dis={busy} on={remove}>REMOVE PHOTO</Btn>:null}
  <Note>{vision?"Get a suggested training focus from your picture, then review the areas you want to develop.":"Use the reference to choose the features you want to develop below. Fighter highlights matching exercises and builds nutrition targets from your own profile."}</Note>
  <details style={{margin:"8px 0",fontSize:15,color:C.ash}}><summary>Photo privacy and details</summary><Note>Use a picture you have permission to use. It stays on this phone, not in exports or cloud backups.{vision?" It is only sent for analysis if you explicitly agree below.":" You choose the muscle focus from your reference."}</Note></details>
  <PhysiqueVisionPanel photo={photo} flow={vision} onAccept={onSuggested} acceptBlock={acceptBlock}/>
  {status?<Note>{status}</Note>:null}
 </div>;
}
const EMPTY={goal:"",focus:[],kg:null,maintenance:null,maintenanceSource:"known",adult:false,useTargets:false};
const selectStyle=(on)=>({width:"100%",border:"1px solid "+(on?C.accent:C.line),background:on?soft(C.accent):C.card,borderRadius:RAD.m,minHeight:50,textAlign:"left",color:C.chalk,cursor:"pointer",padding:12,fontSize:15});
export function PhysiqueGoalEditor({value,onSave,onRecommend,setup=false,athlete,editorRef}){
 const [g,setG]=useState(()=>({...EMPTY,...(cleanPhysiqueGoal(value)||{}),kg:cleanPhysiqueGoal(value)?.kg??profileWeight(athlete),adult:adultForGoal(athlete)&&!!cleanPhysiqueGoal(value)?.adult,useTargets:adultForGoal(athlete)&&!!cleanPhysiqueGoal(value)?.useTargets,...(!adultForGoal(athlete)?{goal:"performance",focus:[]}:null)})),[saved,setSaved]=useState(false),[error,setError]=useState("");
 const change=p=>{setG(x=>({...x,...p}));setSaved(false);setError("")};
 const adult=adultForGoal(athlete);
 const [equationSex,setEquationSex]=useState(""),[activity,setActivity]=useState(""),[manualOpen,setManualOpen]=useState(false),[manualConsent,setManualConsent]=useState(false),[macroOpen,setMacroOpen]=useState(false),[macroConsent,setMacroConsent]=useState(false),[macroDraft,setMacroDraft]=useState(()=>cleanPhysiqueGoal(value)?.customMacros||{p:"",c:"",f:""});
 const macroWeight=g.kg??profileWeight(athlete),validMacros=customGymMacros(macroDraft,macroWeight);
 const estimate=estimateGymDayMaintenance(athlete,equationSex,activity);
 const target=physiqueCalorieTargets(g,{type:"gym",readiness:"G",blocked:!adult,allowLeanDeficit:leanDeficitAllowed(athlete,g.kg)});
 const knownCandidate=physiqueCalorieTargets({...g,maintenanceSource:"known",adult:true,useTargets:true},{type:"gym",readiness:"G",blocked:!adult,allowLeanDeficit:false});
 const starting=estimate?physiqueCalorieTargets({...g,kg:athlete.weight,maintenance:estimate,maintenanceSource:"estimate",customMacros:null,adult:true,useTargets:true},{type:"gym",readiness:"G",blocked:!adult,allowLeanDeficit:false}):null;
 const summary=t=>t?Math.round(t.kcal).toLocaleString("en-GB")+" kcal · "+t.p+" g protein · "+t.c+" g carbs · "+t.f+" g fat":"";
 const recommended=physiqueRecommendedProgramme(g);
 const commit=(allowSkip=false)=>{if(!validGoal(g)){if(allowSkip)return true;setError("Choose the aim first.");return false}
   const clean=cleanPhysiqueGoal(g);
   if(clean.useTargets&&(!adult||!clean.adult||!clean.kg||(clean.maintenanceSource==="custom"?!clean.customMacros:!clean.maintenance)||!target)){setError("These targets cannot be safely calculated from the available information. Review your profile and intake or leave targets off and seek a sports dietitian.");return false}
   onSave(clean);setG(clean);setSaved(true);setError("");return true;
 };
 useImperativeHandle(editorRef,()=>({commit:()=>commit(true)}));
 return <section data-testid="physique-goal-editor" style={{background:C.card,border:"1px solid "+C.line,borderRadius:RAD.l,padding:16,marginBottom:14}}>
  <Eye c={C.accent}>YOUR PHYSIQUE</Eye>
  <h2 style={{...dsp,fontSize:22,lineHeight:1.15,margin:"4px 0",color:C.chalk}}>Build the physique you want</h2>
  <Note>Your inspiration becomes your focus: choose what you want to develop, follow your training programme and fuel progress with nutrition tailored to you.</Note>
  {adult?<ReferencePhoto vision={athlete?.age>=18?getNativeAccountRuntime()?.vision:null} acceptBlock={!g.goal?"Choose Build athletic muscle or Leaner and stronger below before copying this focus. Continuing without choosing a goal skips this suggestion; nothing has been saved.":g.goal==="performance"?"Performance first does not use appearance-based focus. Keep your current goal, or deliberately choose Build athletic muscle or Leaner and stronger below to use this suggestion. Your programme is unchanged.":""} onSuggested={({focus})=>change({focus})}/>:<Note>Enter your age in your profile to confirm adult eligibility. For younger athletes, focus on skill, health and performance with a qualified coach.</Note>}
  <Lab>What do you want to achieve?</Lab>
  <div style={{display:"grid",gap:8,margin:"8px 0 14px"}}>
  {PHYSIQUE_GOALS.filter(([id])=>adult||id==="performance").map(([id,label,desc])=><button key={id} type="button" aria-pressed={g.goal===id} onClick={()=>change({goal:id,...(id==="performance"?{focus:[]}:null)})} style={selectStyle(g.goal===id)}>
     <strong style={{display:"block",fontSize:18}}>{label}</strong><span style={{display:"block",color:C.ash,lineHeight:1.35,marginTop:4}}>{desc}</span>
  </button>)}</div>
  {g.goal&&g.goal!=="performance"?<>
   <Lab>Which areas matter most? Choose up to two.</Lab>
   <div style={{display:"grid",gap:6,margin:"7px 0"}}>{PHYSIQUE_FOCUS.map(([id,label])=><button type="button" key={id} aria-pressed={g.focus.includes(id)} disabled={g.focus.length>=2&&!g.focus.includes(id)} onClick={()=>change({focus:g.focus.includes(id)?g.focus.filter(x=>x!==id):[...g.focus,id]})} style={{...selectStyle(g.focus.includes(id)),opacity:g.focus.length>=2&&!g.focus.includes(id)?0.55:1}}>{label}</button>)}</div>
   <Note>Fighter highlights the exercises that support your chosen areas, alongside the strength and conditioning in your programme.</Note></>:null}
  {recommended?<div style={{margin:"14px 0",padding:12,background:C.raise,borderRadius:RAD.m}}>
    <Lab>Recommended programme</Lab><Note c={C.chalk}>{recommended==="spp"?"Strength, Power and Physique":"Prep"} · {recommended==="spp"?"muscle and strength with the engine held":"balanced fight-performance development"}.</Note>
    {onRecommend?<Btn small s={{width:"100%"}} on={()=>onRecommend(recommended)}>USE RECOMMENDED PROGRAMME</Btn>:<Note>Change programmes in Season settings when appropriate.</Note>}
  </div>:null}
  {g.goal&&adult?<div style={{marginTop:14}}>
   <Lab>Your calorie target (optional)</Lab>
   <Note>Choose automatic targets or enter your own. Fighter brings your calories, protein, carbs and fat together in Food.</Note>
   {target?<div style={{background:C.raise,padding:12,borderRadius:RAD.m,marginTop:8}}><strong style={{fontSize:18,color:C.chalk}}>Your current gym-day target</strong><Note c={C.chalk}>{summary(target)}</Note><Btn small c={C.ash} s={{width:"100%"}} on={()=>change({useTargets:false})}>TURN OFF PERSONAL TARGETS</Btn></div>:null}
   {athlete?.age>=19&&athlete?.age<=78&&athlete?.height&&athlete?.weight?<div style={{marginTop:8}}>
    <label style={{display:"block",marginTop:10,color:C.chalk,fontSize:15}}>How active are you outside training?<select aria-label="Usual gym-day activity" value={activity} onChange={e=>setActivity(e.target.value)} style={{...selectStyle(false),marginTop:6}}><option value="">Choose your usual day</option>{ACTIVITY_CHOICES.map(([v,label],i)=><option key={v} value={v}>{["Mostly seated (office or driving)","On my feet most of the day","Very physical work or extra training"][i]}</option>)}</select></label>
    <label style={{display:"block",marginTop:10,color:C.chalk,fontSize:15}}>Which calorie estimate fits you?<select aria-label="Calorie estimate" value={equationSex} onChange={e=>setEquationSex(e.target.value)} style={{...selectStyle(false),marginTop:6}}><option value="">Choose if appropriate</option><option value="male">Male estimate</option><option value="female">Female estimate</option></select></label>
    {starting?<div style={{background:C.raise,borderRadius:RAD.m,padding:12,marginTop:10}}>
      <strong style={{fontSize:18,color:C.chalk}}>Suggested gym-day target</strong><Note c={C.chalk}>{summary(starting)}</Note>
      <Note>A calorie estimate never triggers a weight-loss cut, even with a leaner physique goal. For adults only; not suitable during pregnancy, breastfeeding or medical/eating-related concerns.</Note>
      <Btn fill c={C.accent} s={{width:"100%"}} on={()=>change({maintenance:estimate,maintenanceSource:"estimate",customMacros:null,kg:athlete.weight,adult:true,useTargets:true})}>{target&&g.maintenanceSource==="estimate"&&g.maintenance===estimate&&g.kg===athlete.weight?"TARGETS SELECTED":"USE THESE TARGETS"}</Btn>
    </div>:activity&&equationSex?<Note>We can't offer a suitable target from this estimate and the app’s fuel limits. Skip for now or seek guidance from a qualified sports dietitian.</Note>:null}
   </div>:<Note>Add your age, height and weight in your profile for an estimate, or skip for now.</Note>}
   <Btn small c={C.ash} s={{width:"100%",marginTop:12}} on={()=>setManualOpen(v=>!v)}>{manualOpen?"HIDE MANUAL ENTRY":"I KNOW MY CALORIE INTAKE"}</Btn>
   {manualOpen?<div style={{background:C.raise,borderRadius:RAD.m,padding:12,marginTop:8}}>
    <Note>Enter the calories at which your weight is stable on a normal gym day, if known.</Note>
    <MeasurementInput key={"goal-weight-"+weightUnit(athlete)} label="Your current weight" unit={weightUnit(athlete)} value={g.kg} readOnly={setup&&profileWeight(athlete)!=null} onChange={kg=>{change({kg,useTargets:false});setManualConsent(false)}}/>
    <label style={{display:"block",marginTop:8}}><Lab>Known gym-day maintenance (kcal)</Lab><input aria-label="Known gym-day maintenance (kcal)" type="number" min="1600" max="6500" value={g.maintenance??""} onChange={e=>{change({maintenance:e.target.value,maintenanceSource:"known",useTargets:false});setManualConsent(false)}} style={{...selectStyle(false),fontSize:18}}/></label>
    <label style={{display:"flex",gap:10,margin:"14px 0",alignItems:"flex-start",fontSize:15,lineHeight:1.4,color:C.chalk}}><input type="checkbox" checked={manualConsent} onChange={e=>setManualConsent(e.target.checked)}/>I'm 18 or older and these targets are suitable for me (not during pregnancy, breastfeeding or medical/eating-related concerns).</label>
    <Btn c={C.accent} s={{width:"100%"}} dis={!manualConsent||!knownCandidate} on={()=>change({maintenanceSource:"known",customMacros:null,adult:true,useTargets:true})}>USE MY CALORIE INTAKE</Btn>{g.maintenance&&g.kg&&!knownCandidate?<Note c={C.warn}>Your intake conflicts with the app’s conservative fuel limits. Targets remain off; a sports dietitian can help set an appropriate target.</Note>:null}
   </div>:null}
   <Btn small c={C.ash} s={{width:"100%",marginTop:8}} on={()=>setMacroOpen(v=>!v)}>{macroOpen?"HIDE ADVANCED MACROS":"ADVANCED — SET MY OWN MACROS"}</Btn>
   {macroOpen?<div style={{background:C.raise,borderRadius:RAD.m,padding:12,marginTop:8}}>
     <Note>Already have nutrition targets? Enter your regular gym-day grams. Calories are calculated automatically. Fighter adds carbohydrate on hard days and keeps minimum fuel needs. It won't automatically cut calories on rest days in this mode.</Note>
     <MeasurementInput key={"macro-weight-"+weightUnit(athlete)} label="Current weight for macro targets" unit={weightUnit(athlete)} value={macroWeight} readOnly={setup&&profileWeight(athlete)!=null} onChange={kg=>{change({kg,useTargets:false});setMacroConsent(false)}}/>
     {[["p","Protein (g)"],["c","Carbohydrates (g)"],["f","Fat (g)"]].map(([k,label])=><label key={k} style={{display:"block",marginTop:8}}><Lab>{label}</Lab><input aria-label={label} type="number" min="0" step="1" inputMode="numeric" value={macroDraft[k]??""} onChange={e=>{setMacroDraft(d=>({...d,[k]:e.target.value}));setMacroConsent(false)}} style={{...selectStyle(false),fontSize:18}}/></label>)}
     <Note c={C.chalk}>{validMacros?summary({...validMacros,kcal:4*(validMacros.p+validMacros.c)+9*validMacros.f}):"Enter your weight and all three gram amounts. Targets must meet the app’s minimum fuel and calorie range."}</Note>
     <label style={{display:"flex",gap:10,margin:"14px 0",alignItems:"flex-start",fontSize:15,lineHeight:1.4,color:C.chalk}}><input type="checkbox" checked={macroConsent} onChange={e=>setMacroConsent(e.target.checked)}/>I'm an adult and these targets are appropriate for me (not during pregnancy, breastfeeding or medical/eating-related concerns).</label>
     <Btn c={C.accent} s={{width:"100%"}} dis={!macroConsent||!validMacros} on={()=>change({kg:macroWeight,maintenanceSource:"custom",customMacros:validMacros,adult:true,useTargets:true})}>USE MY MACROS</Btn>
   </div>:null}
   <details style={{marginTop:10,color:C.ash,fontSize:15}}><summary>How targets support your training</summary><Note>Hard training, recovery and fight preparation take priority. If you use an automatic estimate, the Leaner and stronger goal changes training focus, not an extra calorie cut. Estimates never trigger an appearance-driven calorie deficit. You can leave targets off.</Note></details>
  </div>:g.goal?<Note c={C.warn}>Personal calorie targets require a confirmed adult age; you can skip this.</Note>:null}
  {error?<Note c={C.bad}>{error}</Note>:null}
  {!setup?<Btn fill c={C.accent} s={{width:"100%",marginTop:14}} on={()=>commit()}>{saved?"GOAL SAVED":"SAVE MY GOAL"}</Btn>:null}
  {value&&!setup?<Btn small c={C.ash} s={{width:"100%",marginTop:8}} on={()=>{onSave(null);setG(EMPTY);setSaved(false)}}>CLEAR GOAL AND PERSONAL TARGETS</Btn>:null}
  {setup?<Note>Continue saves your selected goal. Leave it blank to skip and set it later.</Note>:null}
 </section>;
}
export function PhysiqueGoalCard({goal,onOpen}){
 const valid=validGoal(goal);return <Card s={{padding:14,marginTop:12,marginBottom:12}}>
 <button type="button" data-testid="physique-goal-link" onClick={onOpen} style={{...bdy,display:"flex",alignItems:"center",gap:12,width:"100%",border:0,background:"transparent",color:C.chalk,textAlign:"left",cursor:"pointer",padding:0,minHeight:55}}>
  <span style={{color:C.accent}}><Icon n="body" size={28}/></span>
  <span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:14,color:C.accent,fontWeight:800}}>YOUR PHYSIQUE GOAL</span><strong style={{display:"block",fontSize:18,marginTop:3}}>{physiqueGoalName(goal)}</strong><span style={{display:"block",fontSize:14,color:C.ash,marginTop:3}}>{valid?(focusNames(goal).join(" · ")||"Review your plan and nutrition"):"Choose your goal, training focus and nutrition"}</span></span><Icon n="right" size={18}/>
 </button></Card>
}
export function PhysiqueGymFocus({goal,exercises,ready}){
 if(!validGoal(goal)||!exercises.length)return null;
 return <Card s={{padding:14,marginBottom:12}}><Eye c={C.accent}>YOUR PHYSIQUE FOCUS TODAY</Eye>
  <Note c={C.chalk}>{exercises.join(" · ")}</Note>
  <Note>{ready==="G"?"Give these prescribed lifts your best controlled technique and progression.":"Follow the readiness adjustment first; don't chase extra volume."} Keep the planned exercise order and sets.</Note>
 </Card>;
}
