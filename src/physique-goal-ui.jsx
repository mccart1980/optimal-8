import React,{useEffect,useState,useRef} from "react";
import {C,soft,dsp,bdy,RAD,Btn,Card,Eye,Lab,Fld,Note,Icon} from "./ui.jsx";
import {PHYSIQUE_REFERENCE_KEY,PHYSIQUE_GOALS,PHYSIQUE_FOCUS,cleanPhysiqueGoal,validGoal,physiqueGoalName,physiqueRecommendedProgramme,focusNames,physiqueCalorieTargets} from "./physique-goal.js";

const imageOK=x=>typeof x==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x)&&x.length<600000;
// Decode a selected picture locally and keep only a small JPEG without EXIF.
// No uploading, analytics, facial recognition, or inference of body fat.
async function photoFromFile(file){
 if(!file||file.size>8000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error("Select a JPEG, PNG or WebP under 8 MB.");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Unreadable image.");
  const scale=Math.min(1,720/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Could not read picture.");
  ctx.fillStyle="#202020";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const out=canvas.toDataURL("image/jpeg",0.8);
  if(!imageOK(out))throw Error("Picture could not be kept at a safe size.");
  return out;
 }finally{URL.revokeObjectURL(url);}
}
function ReferencePhoto(){
 const [photo,setPhoto]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),ref=useRef(null);
 useEffect(()=>{let live=true;window.storage?.get(PHYSIQUE_REFERENCE_KEY).then(r=>{if(live&&imageOK(r?.value))setPhoto(r.value)}).catch(()=>{});return()=>{live=false}},[]);
 const add=async f=>{if(!f)return;setBusy(true);setStatus("");try{const p=await photoFromFile(f);await window.storage.set(PHYSIQUE_REFERENCE_KEY,p);setPhoto(p);setStatus("Reference saved on this phone.");}catch(e){setStatus(e.message||"Picture could not be saved.");}finally{setBusy(false);}};
 const remove=async()=>{setBusy(true);try{await window.storage.delete(PHYSIQUE_REFERENCE_KEY);setPhoto("");setStatus("Reference removed.");}catch{setStatus("Couldn't remove the picture. Try again.");}finally{setBusy(false)}};
 return <div data-testid="physique-reference" style={{margin:"14px 0"}}>
  <Lab>Inspiration picture (optional)</Lab>
  {photo?<img alt="Your saved physique inspiration" src={photo} style={{width:"100%",maxHeight:280,objectFit:"contain",borderRadius:RAD.m,background:C.raise}}/>:null}
  <Btn s={{width:"100%",marginTop:8}} dis={busy} on={()=>ref.current?.click()}>{photo?"CHANGE REFERENCE":"ADD AN INSPIRATION PHOTO"}</Btn>
  <input type="file" aria-label="Choose inspiration photo" accept="image/jpeg,image/png,image/webp" ref={ref} hidden onChange={e=>{const f=e.target.files?.[0];e.target.value="";add(f)}}/>
  {photo?<Btn small c={C.ash} s={{width:"100%",marginTop:8}} dis={busy} on={remove}>REMOVE PHOTO</Btn>:null}
  <Note>Use a picture you have permission to use. It stays on this phone, not in exports or cloud backups. Tell us which features you like below; the current build does not analyse photos automatically.</Note>
  {status?<Note>{status}</Note>:null}
 </div>;
}
const EMPTY={goal:"",focus:[],kg:null,maintenance:null,adult:false,useTargets:false};
const selectStyle=(on)=>({width:"100%",border:"1px solid "+(on?C.accent:C.line),background:on?soft(C.accent):C.card,borderRadius:RAD.m,minHeight:50,textAlign:"left",color:C.chalk,cursor:"pointer",padding:12,fontSize:16});
export function PhysiqueGoalEditor({value,onSave,onRecommend,setup=false}){
 const [g,setG]=useState(()=>cleanPhysiqueGoal(value)||EMPTY),[saved,setSaved]=useState(false),[error,setError]=useState("");
 const change=p=>{setG(x=>({...x,...p}));setSaved(false);setError("")};
 const target=physiqueCalorieTargets(g,{type:"gym",readiness:"G"});
 const recommended=physiqueRecommendedProgramme(g);
 const commit=()=>{if(!validGoal(g)){setError("Choose the aim first.");return}
   const clean=cleanPhysiqueGoal(g);
   if(clean.useTargets&&(!clean.adult||!clean.kg||!clean.maintenance)){setError("To activate calorie targets, confirm adult use and enter a valid bodyweight and known maintenance intake.");return}
   onSave(clean);setG(clean);setSaved(true);setError("");
 };
 return <section data-testid="physique-goal-editor" style={{background:C.card,border:"1px solid "+C.line,borderRadius:RAD.l,padding:16,marginBottom:14}}>
  <Eye c={C.accent}>YOUR PHYSIQUE</Eye>
  <h2 style={{...dsp,fontSize:24,lineHeight:1.15,margin:"4px 0",color:C.chalk}}>Build towards your own ideal</h2>
  <Note>Choose a direction that supports performance and your own health. A reference is inspiration, not a promise to reproduce another person's body.</Note>
  <ReferencePhoto/>
  <Lab>What do you want to achieve?</Lab>
  <div style={{display:"grid",gap:8,margin:"8px 0 14px"}}>
  {PHYSIQUE_GOALS.map(([id,label,desc])=><button key={id} type="button" aria-pressed={g.goal===id} onClick={()=>change({goal:id})} style={selectStyle(g.goal===id)}>
     <strong style={{display:"block",fontSize:17}}>{label}</strong><span style={{display:"block",color:C.ash,lineHeight:1.35,marginTop:4}}>{desc}</span>
  </button>)}</div>
  {g.goal&&g.goal!=="performance"?<>
   <Lab>Which areas matter most? Choose up to two.</Lab>
   <div style={{display:"grid",gap:6,margin:"7px 0"}}>{PHYSIQUE_FOCUS.map(([id,label])=><button type="button" key={id} aria-pressed={g.focus.includes(id)} disabled={g.focus.length>=2&&!g.focus.includes(id)} onClick={()=>change({focus:g.focus.includes(id)?g.focus.filter(x=>x!==id):[...g.focus,id]})} style={{...selectStyle(g.focus.includes(id)),opacity:g.focus.length>=2&&!g.focus.includes(id)?0.55:1}}>{label}</button>)}</div>
   <Note>We'll highlight the relevant exercises already in your programme. No extra sets or unapproved changes to fight prep.</Note></>:null}
  {recommended?<div style={{margin:"14px 0",padding:12,background:C.raise,borderRadius:RAD.m}}>
    <Lab>Recommended programme</Lab><Note c={C.chalk}>{recommended==="spp"?"Strength, Power and Physique":"Prep"} · {recommended==="spp"?"muscle and strength with the engine held":"balanced fight-performance development"}.</Note>
    {onRecommend?<Btn small s={{width:"100%"}} on={()=>onRecommend(recommended)}>USE RECOMMENDED PROGRAMME</Btn>:<Note>Change programmes in Season settings when appropriate.</Note>}
  </div>:null}
  {g.goal?<div style={{marginTop:14}}>
   <Lab>Personal nutrition budget (optional)</Lab>
   <Note>Based on your own bodyweight and a normal gym day's known maintenance calories, not a photo. Leave this off until you have a reliable baseline or guidance from a qualified sports dietitian.</Note>
   <label style={{display:"block",marginTop:8}}><Lab>Your current weight (kg)</Lab><input aria-label="Your current weight (kg)" type="number" min="40" max="250" value={g.kg??""} onChange={e=>change({kg:e.target.value})} style={{...selectStyle(false),fontSize:18}}/></label>
   <label style={{display:"block",marginTop:8}}><Lab>Known gym-day maintenance (kcal)</Lab><input aria-label="Known gym-day maintenance (kcal)" type="number" min="1600" max="6500" value={g.maintenance??""} onChange={e=>change({maintenance:e.target.value})} style={{...selectStyle(false),fontSize:18}}/></label>
   <label style={{display:"flex",gap:10,margin:"14px 0",alignItems:"flex-start",fontSize:16,lineHeight:1.4,color:C.chalk}}><input type="checkbox" checked={g.adult} onChange={e=>change({adult:e.target.checked})}/>I'm 18 or older and this is a suitable nutrition approach for me.</label>
   <label style={{display:"flex",gap:10,alignItems:"flex-start",fontSize:16,lineHeight:1.4,color:C.chalk}}><input type="checkbox" checked={g.useTargets} onChange={e=>change({useTargets:e.target.checked})}/>Use my personalised calorie and macro starting targets.</label>
   {target?<Note c={C.chalk}>Example ordinary gym day: {target.kcal} kcal · {target.p} g protein · {target.c} g carbs · {target.f} g fat. Hard days and recovery needs take priority. Review against your own performance and recovery.</Note>:null}
   <Note>Not a weight-cut plan. Goal-driven calorie changes pause during fight preparation and any existing weight plan. If you have medical or eating-related concerns, seek professional advice.</Note>
  </div>:null}
  {error?<Note c={C.bad}>{error}</Note>:null}
  <Btn fill c={C.accent} s={{width:"100%",marginTop:14}} on={commit}>{saved?"GOAL SAVED":"SAVE MY GOAL"}</Btn>
  {value&&!setup?<Btn small c={C.ash} s={{width:"100%",marginTop:8}} on={()=>{onSave(null);setG(EMPTY);setSaved(false)}}>CLEAR GOAL AND PERSONAL TARGETS</Btn>:null}
  {setup?<Note>You can skip this and set the goal later. Nothing is changed until you save.</Note>:null}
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
