import React,{useEffect,useRef,useState} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,Lab,Note,C} from './ui.jsx';
import {Trend} from './charts.jsx';
import {getSensorDiaryGeneration} from './performance-lab/sensor-diary.js';
import {morningSensorSeries,healthMorningPair,morningSourceLabel,morningMetricLabel,MORNING_SENSOR_FIELDS,validMorningSensorField,hasSensorMorningField} from './native-morning-observation.js';
const full={width:'100%',marginTop:8};
const formatTime=t=>new Date(t).toLocaleString('en-GB');
const labels={rhr:'Resting heart rate',hrv:'HRV'};
export function MorningSensorTrends({morning}){
 const list=morningSensorSeries(morning);
 return list.length?<section aria-label="Morning sensor trends" style={{marginTop:12}}>{list.map(s=><div key={s.key}><Lab>{morningSourceLabel(s)} · {s.field==='rhr'?'resting heart rate':morningMetricLabel(s)}{s.protocol?.includes('two-minute')?' · 2-minute scan':''}</Lab>
  {s.rows.length>1?<Trend data={s.rows.slice(-30).map(r=>[new Date(r.measuredAt).toLocaleDateString('en-GB'),r.value,r.measuredAt])} unit={s.unit} h={126} lineOnly/>:<Note>{s.rows[0].value} {s.unit} · {formatTime(s.rows[0].measuredAt)}. The chart starts with the second morning.</Note>}</div>)}
  <Note>Each source and method keeps its own line. Display only: not used for training advice.</Note></section>:null;
}
export function SavedMorningMeasurement({record,day=null,onClear}){
 const tags=record?.nativeMorning;
 if(!tags)return null;
 const list=MORNING_SENSOR_FIELDS.map(field=>{const parsed=validMorningSensorField(record,field,day);return parsed?{field,...parsed}:null;}).filter(Boolean);
 const invalid=MORNING_SENSOR_FIELDS.some(k=>hasSensorMorningField(record,k)&&!list.some(x=>x.field===k));
 const t=list.find(x=>x.field==='hrv')?.tag||list[0]?.tag;
 const mixed=new Set(list.map(x=>x.tag.source)).size>1;
 if(!t)return <div aria-label="Saved morning sensor reading unavailable" style={{margin:'4px 0 8px',fontSize:14,color:C.ash}}>
  <p role="status">Saved sensor reading unavailable. Measure again or clear it to enter manually.</p>
  {onClear?<Btn small s={full} on={onClear}>ENTER MANUALLY INSTEAD</Btn>:null}
 </div>;
 return <div aria-label="Confirmed morning sensor readings" style={{margin:'4px 0 8px',fontSize:14,color:C.ash}}>
  <p style={{margin:'4px 0'}}>✓ Recorded · {mixed?'separate sources':morningSourceLabel(t)+' · '+new Date(t.measuredAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</p>
  {invalid?<p role="status">Some saved sensor readings are unavailable.</p>:null}
  <details><summary style={{cursor:'pointer',padding:'5px 0'}}>Reading details</summary>
   {list.map(({field,tag})=><p key={field}>{labels[field]} · {morningSourceLabel(tag)} · {morningMetricLabel(tag)} · {formatTime(tag.measuredAt)}</p>)}
   <p>For your information only; not used for training advice.</p>
   {onClear?<Btn small s={full} on={onClear}>ENTER MANUALLY INSTEAD</Btn>:null}
  </details>
 </div>;
}
export function NativeMorningApplePanel({health:providedHealth,storage=globalThis.window?.storage,morningDate,onMorningReading,morningManualBlocked=false,replacementPending=()=>false,beforeStart=async()=>{}}){
 const health=useRef(providedHealth||registerPlugin('FighterHealth')).current;
 const [pair,setPair]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const request=useRef(0),mounted=useRef(false),generation=useRef(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current++;};},[]);
 const read=async()=>{
  if(busy||replacementPending())return;
  const n=++request.current;setPair(null);setBusy(true);setMessage('');
  const current=()=>mounted.current&&n===request.current;
  try{
   await beforeStart();generation.current=await getSensorDiaryGeneration(storage);
   if(!current()||replacementPending())return;
   const allowed=await health.requestRead({morningOnly:true});
   if(!allowed.available||!allowed.requestCompleted)throw Error('Apple Health request unavailable or not completed.');
   if(!current())return;
   const r=await health.latest({morningOnly:true});
   if(!r.available)throw Error('Apple Health is unavailable on this device.');
   const candidate=healthMorningPair(r.readings,morningDate);
   if(current())setPair(candidate);
  }catch(e){if(current())setMessage(e?.message||'Could not read Apple Health. Check permissions or enter the readings manually.');}
  finally{if(current())setBusy(false);}
 };
 const cancel=()=>{request.current++;setPair(null);setBusy(false);setMessage('Measurement cancelled. Nothing was imported.');};
 const confirm=async()=>{
  if(!pair||busy||morningManualBlocked||replacementPending())return;
  const n=++request.current;
  setBusy(true);setMessage('');
  try{
   const newGeneration=await getSensorDiaryGeneration(storage);
   if(!mounted.current||request.current!==n)return;
   if(replacementPending()||newGeneration!==generation.current)throw Error('The profile changed. Read again.');
   await onMorningReading(pair);
   if(mounted.current&&request.current===n){setPair(null);setMessage('Readings recorded. Tap Done.');}
  }catch(e){if(mounted.current&&request.current===n)setMessage(e?.message||'Could not use the readings.');}
  finally{if(mounted.current&&request.current===n)setBusy(false);}
 };
 return <section aria-label="Apple Health morning measurement" style={{minWidth:0,overflowWrap:'anywhere'}}>
  <Note>Today’s saved HR and HRV (SDNN) from Apple Health, not a live scan.</Note>
  <Btn fill s={full} dis={busy||replacementPending()} on={()=>read()}>START SCAN</Btn>
  {busy?<><Note>Reading Apple Health…</Note><Btn s={full} on={cancel}>CANCEL MEASUREMENT</Btn></>:null}
  {pair?<><Note>Resting heart rate: {Math.round(pair.rhr*10)/10} bpm · {formatTime(pair.metadata.rhr.measuredAt)}</Note>
   <Note>HRV (SDNN): {Math.round(pair.hrv*10)/10} ms · {formatTime(pair.metadata.hrv.measuredAt)}</Note>
   <Btn s={full} dis={busy||morningManualBlocked} on={confirm}>USE THESE READINGS</Btn>
   <Btn s={full} dis={busy} on={cancel}>DISCARD MEASUREMENT</Btn>
   {morningManualBlocked?<Note>Clear existing manual values before using this measurement.</Note>:null}</>:null}
  {message?<p role="status">{message}</p>:null}
 </section>;
}
