import React,{useEffect,useState} from 'react';
import {isTestApp} from './beta-report.js';
import {readSensorDiary,SENSOR_DIARY_KEY} from './performance-lab/sensor-diary.js';
import {sensorProfileReplacementPending} from './native-sensor-profile-boundary.js';
import {fixedFirstTwoPoints,comparableFixedFirstTwoSeries} from './bar-speed-history-proof.js';
import {C,FS,Note} from './ui.jsx';
const LOG_KEY='o8s-log';
const liftNames={squat:'Back squat',bench:'Bench press',tbdl:'Trap-bar deadlift',pp:'Push press',tbjump:'Trap-bar jump',bthrow:'Bench throw'};
const contextNames={c_squat:'Camp back squat',c_bench:'Camp bench press',c_tbdl:'Camp trap-bar deadlift',c_pushpress:'Camp push press',s_tbjump:'SPP trap-bar jump',throw:'SPP bench throw',c_benchthrow:'Camp bench throw'};
const key=s=>JSON.stringify([s.exerciseId,s.setIndex,s.loadKg]);
const name=s=>(contextNames[s.exerciseId]||liftNames[s.lift]||'Lift')+' · Set '+(s.setIndex+1)+' · '+s.loadKg+' kg';
// This chart is an explicitly unvalidated Beta diagnostic, not a training
// recommendation or a consumer-facing bar velocity metric.
export function BetaWristDiagnosticHistory({storage=globalThis.window?.storage}){
 const enabled=isTestApp(),[snapshot,setSnapshot]=useState(null),[chosen,setChosen]=useState('');
 useEffect(()=>{
  if(!enabled||!storage?.get)return;
  let active=true,rev=0;
  const refresh=async()=>{
   const current=++rev;setSnapshot(null);
   if(sensorProfileReplacementPending())return;
   try{
    const [diary,raw]=await Promise.all([readSensorDiary(storage),storage.get(LOG_KEY)]);
    const log=raw?.value?JSON.parse(raw.value):{};
    const series=comparableFixedFirstTwoSeries(fixedFirstTwoPoints(diary,log)).sort((a,b)=>b.points.at(-1)[0].localeCompare(a.points.at(-1)[0])||name(a).localeCompare(name(b)));
    if(active&&current===rev&&!sensorProfileReplacementPending())setSnapshot({storage,series});
   }catch{if(active&&current===rev&&!sensorProfileReplacementPending())setSnapshot({storage,series:[],unavailable:true});}
  };
  const off=storage.subscribe?.(keys=>{if(keys.includes(SENSOR_DIARY_KEY)||keys.includes(LOG_KEY))refresh();});
  refresh();return()=>{active=false;rev++;off?.();};
 },[enabled,storage]);
 if(!enabled)return null;
 const data=snapshot?.storage===storage?snapshot:null,series=data?.series||[],s=series.find(x=>key(x)===chosen)||series[0];
 return <section aria-label="Unvalidated wrist history" style={{borderTop:'1px solid '+C.line,paddingTop:12}}>
  <h3 style={{margin:'0 0 6px'}}>Wrist estimate history (test only)</h3>
  <Note>Not measured bar speed. Same confirmed attempt, exercise, set and load; mean of the first two detected reps. Never used to change training weights.</Note>
  {!data?<p role="status">Checking private diagnostic history…</p>:data.unavailable?<p role="status">Diagnostic history unavailable.</p>:!s?<p role="status">Two matching, complete linked workout readings on different dates are needed.</p>:<>
   <label style={{fontSize:FS.meta,display:'block',margin:'10px 0'}}>Exercise, set and load
    <select aria-label="Comparable exercise, set and load" value={key(s)} onChange={e=>setChosen(e.target.value)} style={{display:'block',width:'100%',minHeight:44,fontSize:FS.meta}}>
     {series.map(x=><option value={key(x)} key={key(x)}>{name(x)}</option>)}
    </select>
   </label>
   {s.points.length>=3?<DiagnosticDots series={s}/>:null}
   <ul style={{listStyle:'none',padding:0,margin:'10px 0 0',display:'grid',gap:4}}>
    {s.points.map(([date,mean])=><li key={date} style={{display:'flex',justifyContent:'space-between',fontSize:FS.meta}}><span>{date.split('-').reverse().join('/')}</span><strong>{mean.toFixed(2)} m/s · estimate</strong></li>)}
   </ul>
  </>}
 </section>;
}
function DiagnosticDots({series}){
 const points=series.points,first=points[0][2],last=points.at(-1)[2],max=Math.max(1,Math.ceil(Math.max(...points.map(p=>p[1]))*2)/2);
 const y=v=>96-v/max*86,x=t=>12+(t-first)/Math.max(1,last-first)*276;
 return <svg viewBox="0 0 300 110" width="100%" role="img" aria-label={'Unvalidated wrist estimates, '+name(series)+', chronological dots with no interpolation'} style={{background:C.raise,borderRadius:10,display:'block'}}>
  {[0,max/2,max].map(v=><g key={v} aria-hidden="true"><path d={'M8 '+y(v)+'H292'} stroke={C.line}/><text x="14" y={Math.max(11,y(v)-3)} fontSize="14" fill={C.ash}>{v.toFixed(2)}</text></g>)}
  {points.map(([date,mean,t])=><circle key={date} cx={x(t)} cy={y(mean)} r="4" fill={C.accent}/>)}
 </svg>;
}
