import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {C,FS,RAD,SP} from './ui.jsx';
import {speakNativeInstruction,stopNativeSpeech} from './native-timekeeper.js';
import {stopAudition} from './sound.js';
import {distanceTrialBusy} from './native-distance-trial.js';
import {createLiftTempoCoach,liftRepRange,explicitLiftTempo,tempoPhaseLabel} from './lift-tempo.js';
export const LiftTempoContext=createContext({enabled:false,blocked:true});
const control={width:'100%',minHeight:48,boxSizing:'border-box',font:'inherit',fontWeight:700,background:C.card2,color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.m,padding:SP.x2};
export function LiftTempoControls({allowed=false,reps,prescription,cue,tempo,unilateral=false}){
 const config=useContext(LiftTempoContext);
 const range=liftRepRange(reps),plan=explicitLiftTempo({prescription,cue,tempo});
 const [chosen,setChosen]=useState(''),[state,setState]=useState(null),mounted=useRef(true),coach=useRef(null),latest=useRef(config);
 latest.current=config;
 const planKey=JSON.stringify(plan),rangeKey=JSON.stringify(range),visible=allowed&&config.enabled&&!!range&&!!plan;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;coach.current?.cancel();coach.current=null;};},[]);
 useEffect(()=>{if(!visible||config.blocked)coach.current?.cancel('Tempo guide stopped. Finish or close the other timer before starting again.');},[visible,config.blocked]);
 useEffect(()=>{coach.current?.cancel('Tempo guide stopped because the set prescription changed.');},[planKey,rangeKey]);
 useEffect(()=>{coach.current?.cancel('Tempo guide stopped because the voice settings changed.');},[config.voice,config.style,config.loud]);
 useEffect(()=>{
  const stop=()=>{if(document.visibilityState!=='visible')coach.current?.cancel('Tempo guide stopped when the app left the foreground.');};
  const hide=()=>coach.current?.cancel('Tempo guide stopped when the app left the foreground.');
  document.addEventListener('visibilitychange',stop);window.addEventListener('pagehide',hide);
  return()=>{document.removeEventListener('visibilitychange',stop);window.removeEventListener('pagehide',hide);};
 },[]);
 if(!visible)return null;
 const count=range.min===range.max?range.min:Number(chosen),valid=count>=range.min&&count<=range.max&&Number.isInteger(count);
 const active=['starting','running','waiting','ready'].includes(state?.state);
 const start=()=>{
  if(config.blocked||distanceTrialBusy()||!valid||active)return;
  stopAudition();
  coach.current?.cancel();
  const saved={...latest.current};
  coach.current=createLiftTempoCoach({speak:words=>speakNativeInstruction(words,saved.voice||'',saved.loud===true,saved.style||'motivational'),stopSpeech:stopNativeSpeech,notify:s=>{if(mounted.current)setState(s);}});
  if(!coach.current.start(plan,count))setState({state:'stopped',message:'Another lift guide is running. Stop it first.'});
 };
 return <section aria-label="Lift tempo coach" data-testid="live-lift-tempo" style={{display:'grid',gap:SP.x2,marginTop:12,padding:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.m,fontSize:FS.meta}}>
  <strong>Live lift tempo</strong>
  <div>{plan.phases.map(p=>tempoPhaseLabel(p.kind)+(p.seconds===null?' on cue':' · '+p.seconds+'s')).join(' → ')}</div>
  <div>{plan.automatic?'The written timed phases repeat for your chosen reps.':'Only the written timed phases are counted. Untimed movements use a cue; the next rep waits for confirmation.'} {unilateral?'One side at a time. Reset safely before guiding the other side. ':''}Keep the app open and check you can hear the voice before lifting. Never reach for the phone while under load; use a spotter or leave the guide off. Stop for pain, poor form or fatigue. This is not a rep sensor and never logs a set.</div>
  {range.min!==range.max?<label>Reps to guide (within this set’s target)<select aria-label="Reps to guide" style={control} value={chosen} onChange={e=>setChosen(e.target.value)} disabled={active}><option value="">Choose reps</option>{Array.from({length:range.max-range.min+1},(_,i)=>range.min+i).map(n=><option key={n} value={n}>{n}</option>)}</select></label>:<div>{count} prescribed reps</div>}
  {config.blocked?<div role="status">Finish or close your existing workout timer first.</div>:null}
  {!active?<button type="button" style={control} disabled={!valid||config.blocked} onClick={start}>START LIFT TEMPO</button>:<button type="button" style={control} onClick={()=>coach.current?.cancel()}>STOP LIFT TEMPO</button>}
  {state?.state==='ready'||state?.state==='waiting'?<button type="button" style={control} onClick={()=>coach.current?.advance()}>{state.state==='ready'?'START HOLD WHEN SAFE':state.rep===count?'FINISH GUIDE WHEN SAFE':'NEXT REP WHEN SAFE'}</button>:null}
  {state?<div aria-live="polite" data-testid="lift-tempo-state">{state.message|| (state.state==='starting'?'Starting…':state.state==='ready'?'Rep '+state.rep+' · start the prescribed hold when safely in position':state.state==='waiting'?'Rep '+state.rep+' · '+tempoPhaseLabel(state.kind)+'; wait until safe':state.state==='running'?'Rep '+state.rep+' of '+count+' · '+tempoPhaseLabel(state.kind)+' · '+state.left+'s':'')}</div>:null}
 </section>;
}
