import React,{useEffect,useRef,useState} from "react";
import {C,RAD,Lab} from "./ui.jsx";
import {unitParts,canonicalMeasurement} from "./profile-units.js";
export const profileInputStyle=()=>({display:"block",width:"100%",minHeight:48,boxSizing:"border-box",border:"1px solid "+C.line,background:C.raise,borderRadius:RAD.m,padding:10,color:C.chalk,fontSize:18});
export function UnitChoice({label,choices,value,onChange}){
 return <label style={{display:"block",marginTop:12}}><Lab>{label}</Lab><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)} style={profileInputStyle()}>{choices.map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>;
}
export function MeasurementInput({label,unit,value,onChange,readOnly=false}){
 // Preserve the typed text while entering decimals and the unrounded canonical
 // value when the user only switches units. Remount on unit change.
 const [parts,setParts]=useState(()=>unitParts(unit,value));
 const emitted=useRef(value);
 useEffect(()=>{if(!Object.is(value,emitted.current)){emitted.current=value;setParts(unitParts(unit,value))}},[unit,value]);
 const split=unit==="ft-in"||unit==="st-lb";
 const change=(index,next)=>{
  const p=parts.map((x,i)=>i===index?next:x),canonical=canonicalMeasurement(unit,p);
  emitted.current=canonical;setParts(p);onChange(canonical);
 };
 const input=(i,name,step,max)=> <label key={i} style={{display:"block",minWidth:0}}><Lab>{name}</Lab><input aria-label={name} type="number" inputMode="decimal" min="0" max={max} step={step} value={parts[i]} readOnly={readOnly} onChange={e=>change(i,e.target.value)} style={profileInputStyle()}/></label>;
 const names=unit==="ft-in"?["Feet","Inches"]:["Stone","Pounds"];
 return <div style={{marginTop:10,minWidth:0}}>{split?<><Lab>{label}</Lab><div role="group" aria-label={label} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{input(0,label+" ("+names[0]+")",1)}{input(1,label+" ("+names[1]+")",0.01,unit==="ft-in"?11.99:13.99)}</div></>:input(0,label+" ("+unit+")",unit==="m"?0.0001:0.01)}</div>;
}
