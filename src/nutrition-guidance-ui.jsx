import React,{useEffect,useState} from 'react';
import {C,Btn,Card,Lab,Note,RAD} from './ui.jsx';
import {NUTRITION_GUIDANCE_KEY,validateExternalGuidance,createExternalGuidance,externalGuidanceForDay} from './nutrition-guidance.js';
const field={width:'100%',boxSizing:'border-box',minHeight:48,padding:8,borderRadius:RAD.s,background:C.raise,color:C.chalk,border:'1px solid '+C.line,fontSize:16};
const types={gym:'Ordinary gym day',hard:'Hard training or gym + combat day',rest:'Rest day'};
const fields={kcal:'Calories (kcal)',p:'Protein (g)',c:'Carbohydrates (g)',f:'Fat (g)'};
const blank={kcal:'',p:'',c:'',f:''};
function useGuide(){
 const [value,setValue]=useState(null),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;
  const read=async()=>{try{const r=await window.storage?.get(NUTRITION_GUIDANCE_KEY);if(live){setValue(r?.value?validateExternalGuidance(JSON.parse(r.value)):null);setLoaded(true);setError('');}}catch{if(live){setValue(null);setError('Private nutrition reference could not be opened.');setLoaded(true);}}};
  read();const unsub=window.storage?.subscribe?.(keys=>{if(keys.includes(NUTRITION_GUIDANCE_KEY))read();});return()=>{live=false;unsub?.();};
 },[]);
 return {value,loaded,error,setValue};
}
export function NutritionGuidanceEditor({age,today,blocked=false}){
 const {value,loaded,error,setValue}=useGuide();
 const [open,setOpen]=useState(false),[reviewedOn,setReviewedOn]=useState(today),[enabled,setEnabled]=useState({gym:true}),[draft,setDraft]=useState({}),[confirmed,setConfirmed]=useState(false),[ordinary,setOrdinary]=useState(false),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const adult=Number.isInteger(age)&&age>=18&&age<=100;
 const start=()=>{setOpen(v=>!v);setReviewedOn(value?.reviewedOn||today);setEnabled(value?Object.fromEntries(Object.keys(value.days).map(k=>[k,true])):{gym:true});setDraft(value?Object.fromEntries(Object.entries(value.days).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([n,x])=>[n,String(x)]))])):{});setConfirmed(false);setOrdinary(false);setStatus('');};
 const save=async()=>{setStatus('');setBusy(true);try{
  const days=Object.fromEntries(Object.keys(types).filter(k=>enabled[k]).map(k=>[k,Object.fromEntries(Object.keys(fields).map(f=>[f,typeof draft[k]?.[f]==='string'&&draft[k][f].trim()!==''?Number(draft[k][f]):NaN]))]));
  const saved=createExternalGuidance({age,today,reviewedOn,standardContext:ordinary,confirmed,blocked,days});
  if(!window.storage?.set)throw Error('Private device storage unavailable.');await window.storage.set(NUTRITION_GUIDANCE_KEY,JSON.stringify(saved));setValue(saved);setOpen(false);setStatus('Private reference saved on this device. No app budget or coach target has changed.');
 }catch(e){setStatus(e.message||'Nothing was saved.');}finally{setBusy(false);}};
 const remove=async()=>{setBusy(true);setStatus('');try{await window.storage.delete(NUTRITION_GUIDANCE_KEY);setValue(null);setOpen(false);setStatus('Private reference removed.');}catch{setStatus('Could not remove the reference.');}finally{setBusy(false);}};
 return <Card><Lab>Nutrition guidance from your dietitian (optional)</Lab>
 <Note>If the automatic estimate or macro limits do not suit you, keep logging food and record your dietitian's exact day-specific guidance here. Fighter will not guess a target from your weight or change your professional advice.</Note>
 <Note>Private on this device; not exported, backed up or shared with your coach. This is a self-reported reference, not verified medical advice or an active calorie budget.</Note>
 {error?<Note>{error}</Note>:null}
 {value?<Note>Reference reviewed {value.reviewedOn}. It is hidden after 30 days, in blocked training contexts, and while an app budget is active. Review with your dietitian if your situation changes.</Note>:null}
 {adult&&!blocked?<Btn dis={!loaded||busy} s={{width:'100%'}} on={start}>{open?'CLOSE GUIDANCE ENTRY':value?'REVIEW MY DIETITIAN GUIDANCE':'ADD DIETITIAN GUIDANCE'}</Btn>:<Note>Adult ordinary nutrition only; keep food logging available and follow appropriate professional advice if in a fight camp or other restricted context.</Note>}
 {open&&adult&&!blocked?<div>
 <label>Guidance reviewed on<input aria-label="Guidance reviewed on" style={field} type="date" max={today} value={reviewedOn} onChange={e=>{setReviewedOn(e.target.value);setConfirmed(false);}}/></label>
 {Object.entries(types).map(([k,label])=><fieldset key={k} style={{marginTop:10,border:'1px solid '+C.line,borderRadius:RAD.s,padding:8}}><legend>{label}</legend><label><input type="checkbox" checked={!!enabled[k]} onChange={e=>{setEnabled({...enabled,[k]:e.target.checked});setConfirmed(false);}}/> I have specific guidance for this day</label>
 {enabled[k]?Object.entries(fields).map(([f,name])=><label key={f} style={{display:'block',marginTop:6}}>{name}<input aria-label={label+' '+name} type="number" inputMode="numeric" min="1" step="1" style={field} value={(draft[k]||blank)[f]??''} onChange={e=>{setDraft({...draft,[k]:{...(draft[k]||blank),[f]:e.target.value}});setConfirmed(false);}}/></label>):null}</fieldset>)}
 <label style={{display:'flex',gap:8,minHeight:44,marginTop:10}}><input type="checkbox" checked={ordinary} onChange={e=>{setOrdinary(e.target.checked);setConfirmed(false);}}/>I confirm ordinary adult training nutrition, no weight cut/fight camp, pregnancy, breastfeeding, current medical or eating concerns needing specialist management.</label>
 <label style={{display:'flex',gap:8,minHeight:44}}><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>My qualified dietitian reviewed this exact guidance with me recently. I understand Fighter has not verified or prescribed it.</label>
 <Btn fill dis={busy||!confirmed||!ordinary||!Object.values(enabled).some(Boolean)} s={{width:'100%'}} on={save}>SAVE PRIVATE REFERENCE</Btn></div>:null}
 {value?<Btn dis={busy} s={{width:'100%',marginTop:8}} on={remove}>REMOVE PRIVATE REFERENCE</Btn>:null}
 {status?<p role="status">{status}</p>:null}
 </Card>;
}
// Today's private dietitian reference, or null. For screens that need to say where today's numbers come from.
export function useExternalGuidanceForDay({age,today,type,blocked=false,activeBudget=false}={}){const {value}=useGuide();return externalGuidanceForDay(value,{age,today,type,blocked,activeBudget});}
export function NutritionGuidanceCard({age,today,type,blocked=false,activeBudget=false}){
 const {value}=useGuide(),guide=externalGuidanceForDay(value,{age,today,type,blocked,activeBudget});
 if(!guide)return null;
 return <Card><Lab>Dietitian guidance · private reference</Lab><Note c={C.chalk}>{types[type]}: {guide.kcal} kcal · {guide.p} g protein · {guide.c} g carbs · {guide.f} g fat.</Note><Note>Self-reported guidance reviewed {guide.reviewedOn}. Fighter is not calculating, enforcing or adjusting this reference. Food logging remains available. Follow your professional's individual advice.</Note></Card>;
}
