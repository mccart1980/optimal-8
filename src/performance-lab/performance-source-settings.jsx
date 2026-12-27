import React from 'react';
import {Lab,Note,C,dsp} from '../ui.jsx';
import {performanceSourceSelection} from './sensor-source-choice.js';
import {HeartRateDiagnostic} from './heart-rate-diagnostic.jsx';
const parse=value=>{
 try{return performanceSourceSelection(value||{})}catch{return performanceSourceSelection()}
};
export function PerformanceSourceSettings({value,onChange}){
 const chosen=parse(value);
 const select=(field,next)=>onChange(performanceSourceSelection({...chosen,[field]:next}));
 const options=(field,choices)=><div role="group" aria-label={field==='heartRate'?'Heart rate source':'Bar speed source'} style={{display:'grid',gap:8,marginBottom:12}}>{choices.map(([key,label])=><label key={key} style={{...dsp,fontSize:16,color:C.chalk,display:'flex',alignItems:'center',gap:10,minHeight:44,padding:8,border:'1px solid '+(chosen[field]===key?C.cobalt:C.line),borderRadius:8,background:C.raise}}><input type="radio" name={'performance-source-'+field} value={key} checked={chosen[field]===key} onChange={()=>select(field,key)}/>{label}</label>)}</div>;
 return <section aria-label="Performance Lab source settings" style={{marginTop:18}}>
  <Lab>Performance Lab · development</Lab>
  <Note>Choose one source for heart rate and a separate source for bar speed. Selecting a device does not connect it or change existing measurements. You can use a chest strap for heart rate and the Watch for motion in the same session once Watch support is validated.</Note>
  <Lab>Heart rate from</Lab>
  {options('heartRate',[['none','Manual / no sensor'],['chest-strap','Chest strap'],['apple-watch','Apple Watch']])}
  <Lab>Bar speed from</Lab>
  {options('motion',[['none','Manual / no sensor'],['apple-watch','Apple Watch on wrist']])}
  {chosen.motion==='apple-watch'?<Note>Wrist measurement is in development. Continue manual velocity logging until real-device accuracy is verified. No camera is used.</Note>:null}
  {chosen.heartRate==='apple-watch'?<Note>Live Watch connection is not yet available in this development build. No strap reading will be used in its place.</Note>:null}
  {chosen.heartRate==='chest-strap'?<HeartRateDiagnostic/>:null}
 </section>;
}
