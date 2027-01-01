import React,{useState,useEffect} from 'react';
import {C,Lab,Note,Btn} from '../ui.jsx';
import {Trend} from '../charts.jsx';
import {SetLine} from '../watch-speed-ui.jsx';
import {MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL} from './guided-strap-capture.js';
import {metricsForWindow,workoutHeartRateWindow,observedHighTimeForWindow,workoutHeartRateTrendPoints} from '../workout-hr-history.js';
import {SENSOR_DIARY_KEY,readSensorDiary,exportSensorDiaryJSON,deleteSensorReading} from './sensor-diary.js';
const round=v=>v==null?'Not measured':Math.round(v*10)/10;
const full={width:'100%',marginTop:8};
const protocolName=p=>p===MORNING_QUICK_PROTOCOL?'2-minute scan':'5-minute reference';
const sourceLabel=s=>s==='apple-watch'?'Apple Watch':'Chest strap';
function WorkoutDiaryNote({reading:r}){
 const bounds=workoutHeartRateWindow(r);
 if(!bounds)return <Note>Workout heart-rate timing unavailable.</Note>;
 const m=metricsForWindow(r,bounds.startMs,bounds.endMs),high=observedHighTimeForWindow(r,bounds.startMs,bounds.endMs);
 return <><Note>{r.workoutId?'Linked workout':'Standalone reading'} · {r.interrupted||m.coverage<.8?'Partial / interrupted capture':'Completed capture'} · {Math.round(m.coverage*100)}% sampled</Note>
  {r.workoutId&&!bounds.wholeWorkout?<Note>Recording only; workout length unavailable.</Note>:null}
  <Note>Observed peak {round(m.peak)} bpm · sampled mean {round(m.mean)} bpm</Note>
  {high!=null?<Note>Observed time at or above 90%: {Math.round(high/1000)} seconds.</Note>:null}
 </>;
}
export function SensorDiaryHistory({workoutId=null,storage=globalThis.window?.storage}){
 const [rows,setRows]=useState([]),[error,setError]=useState(''),[json,setJson]=useState(''),[remove,setRemove]=useState(null),[msg,setMsg]=useState('');
 useEffect(()=>{let live=true;const refresh=()=>readSensorDiary(storage).then(d=>{if(live){setRows(d.records.slice().sort((a,b)=>b.startedAt-a.startedAt));setError('');}}).catch(()=>{if(live)setError('Private sensor records are unavailable.');});refresh();const unsub=storage?.subscribe?.(keys=>{if(keys.includes(SENSOR_DIARY_KEY))refresh();});return()=>{live=false;unsub?.();};},[storage]);
 const records=workoutId?rows.filter(r=>r.workoutId===workoutId):rows;
 const morningTrend=(protocol,key,label,unit)=>{const series=records.filter(r=>r.kind==='morning-strap'&&r.protocol===protocol&&Number.isFinite(r[key])).slice(0,12).reverse();return series.length>1?<div><Lab>{label} · {protocolName(protocol)}</Lab><Trend data={series.map(r=>[new Date(r.startedAt).toLocaleDateString('en-GB'),r[key],r.startedAt])} unit={unit} h={126} lineOnly/></div>:null;};
 const workoutTrend=source=>{const points=workoutHeartRateTrendPoints(records,source);return points.length>1?<div key={source}><Lab>{sourceLabel(source)} · workout average</Lab><Trend data={points.map(r=>[new Date(r.startedAt).toLocaleDateString('en-GB'),r.mean,r.startedAt])} unit="bpm" h={126} lineOnly/><Lab>{sourceLabel(source)} · highest observed</Lab><Trend data={points.map(r=>[new Date(r.startedAt).toLocaleDateString('en-GB'),r.peak,r.startedAt])} unit="bpm" h={126} lineOnly/><Note>Same source, exact workout windows with at least 80% coverage. Different sessions are not like-for-like. No readiness inference.</Note></div>:null;};
 return <section aria-label="Private sensor readings" style={{marginTop:12}}>
 <Lab>Saved readings</Lab><Note>Readings stay on this phone. Export before you reset or restore the app.</Note>
 {error?<p role="alert">{error}</p>:null}{records.length===0?<Note>No private sensor readings saved.</Note>:null}
 {!workoutId?<>{[MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL].map(protocol=><React.Fragment key={protocol}>{morningTrend(protocol,'restingBpm','Chest strap morning HR','bpm')}{morningTrend(protocol,'rrRmssdMs','Chest strap uncorrected RR RMSSD','ms')}</React.Fragment>)}{['chest-strap','apple-watch'].map(workoutTrend)}
 {rows.length>0?<Btn s={full} on={async()=>{try{setJson(await exportSensorDiaryJSON(storage));}catch(e){setMsg(e.message);}}}>EXPORT PRIVATE READINGS</Btn>:null}
 {json?<><textarea aria-label="Private sensor JSON" readOnly value={json} style={{width:'100%',minHeight:96}}/><Btn s={full} on={async()=>{try{const file=new File([json],'optimal-fighter-sensor-readings.json',{type:'application/json'});if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file]});setMsg('Share completed.');}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(json);setMsg('JSON copied.');}else setMsg('Select and copy the JSON into a private file.');}catch(e){setMsg('Share not completed.');}}}>SHARE OR COPY JSON</Btn><Btn s={full} on={()=>setJson('')}>CLOSE EXPORT</Btn></>:null}</>:null}
 {records.slice(0,30).map(r=><div key={r.sessionId} style={{borderTop:'1px solid '+C.line,padding:8}}>
 <strong>{r.sourceKind} · {new Date(r.startedAt).toLocaleString('en-GB')}</strong>
 {r.kind==='workout-heart-rate'?<WorkoutDiaryNote reading={r}/>:r.kind==='morning-strap'?<Note>Resting HR {round(r.restingBpm)} bpm · uncorrected RR RMSSD {round(r.rrRmssdMs)} ms. {r.protocol===MORNING_QUICK_PROTOCOL?'Two-minute':'Five-minute'} observed intervals, not validated normal beats.</Note>:r.kind==='bar-speed'?<><Note>Bar speed from the wrist · test reading</Note>{r.barSets.map((s,i)=><SetLine key={s.id} set={s} n={i+1} name/>)}</>:<><Note>Unverified wrist movement estimate, not validated bar speed. {r.acceptedTrials} accepted / {r.motionTrials.length} attempts · {round(r.meanAcceptedWristMps)} m/s mean; never used for training loads.</Note>{r.exerciseId?<Note>{r.exerciseId} · set {r.setIndex+1}</Note>:null}</>}
 {!workoutId?(remove===r.sessionId?<><Note>Delete only this sensor record?</Note><Btn s={full} on={async()=>{try{await deleteSensorReading(r.sessionId,storage);setRows(x=>x.filter(a=>a.sessionId!==r.sessionId));setRemove(null);}catch(e){setMsg(e.message);}}}>CONFIRM REMOVE</Btn><Btn s={full} on={()=>setRemove(null)}>CANCEL</Btn></>:<Btn s={full} on={()=>setRemove(r.sessionId)}>REMOVE READING…</Btn>):null}
 </div>)}{records.length>30?<Note>Latest 30 shown. Export includes all readings.</Note>:null}{msg?<p role="status">{msg}</p>:null}
 </section>;
}
