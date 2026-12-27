import React,{useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Lab,Note,C,dsp} from '../ui.jsx';
import {performanceSourceSelection} from './sensor-source-choice.js';
import {HeartRateDiagnostic} from './heart-rate-diagnostic.jsx';
const parse=value=>{
 try{return performanceSourceSelection(value||{})}catch{return performanceSourceSelection()}
};
export function PerformanceSourceSettings({value,onChange}){
 const chosen=parse(value),[switching,setSwitching]=useState(false),[error,setError]=useState('');
 const select=async(field,next)=>{
  if(switching||chosen[field]===next)return;
  setError('');
  // Changing the explicitly selected HR source is different from navigating
  // away. End any owned native proof before committing a different source.
  if(field==='heartRate'&&chosen.heartRate==='chest-strap'){
   setSwitching(true);
   try{await registerPlugin('FighterHeartRate').close();}
   catch{setError('Could not disconnect the strap. Return to the sensor and stop its test before changing source.');setSwitching(false);return;}
   setSwitching(false);
  }
  onChange(performanceSourceSelection({...chosen,[field]:next}));
 };
 const options=(field,choices)=><div role="group" aria-label={field==='heartRate'?'Heart rate source':'Bar speed source'} style={{display:'grid',gap:8,marginBottom:12}}>{choices.map(([key,label])=><label key={key} style={{...dsp,fontSize:16,color:C.chalk,display:'flex',alignItems:'center',gap:10,minHeight:44,padding:8,border:'1px solid '+(chosen[field]===key?C.cobalt:C.line),borderRadius:8,background:C.raise}}><input type="radio" name={'performance-source-'+field} value={key} checked={chosen[field]===key} disabled={switching} onChange={()=>select(field,key)}/>{label}</label>)}</div>;
 return <section aria-label="Performance Lab source settings" style={{marginTop:18}}>
  <Lab>Performance Lab · development</Lab>
  <Note>Choose one source for heart rate and a separate source for bar speed. Selecting a device does not connect it or change existing measurements. You can use a chest strap for heart rate and the Watch for motion in the same session once Watch support is validated.</Note>
  <Lab>Heart rate from</Lab>
  {options('heartRate',[['none','Manual / no sensor'],['chest-strap','Chest strap'],['apple-watch','Apple Watch']])}
  <Lab>Bar speed from</Lab>
  {options('motion',[['none','Manual / no sensor'],['apple-watch','Apple Watch on wrist']])}
  {error?<p role="alert">{error}</p>:null}
  {chosen.motion==='apple-watch'?<Note>Wrist measurement is in development. Continue manual velocity logging until real-device accuracy is verified. No camera is used.</Note>:null}
  {chosen.heartRate==='apple-watch'?<Note>Live Watch connection is not yet available in this development build. No strap reading will be used in its place.</Note>:null}
  {chosen.heartRate==='chest-strap'?<HeartRateDiagnostic/>:null}
 </section>;
}
