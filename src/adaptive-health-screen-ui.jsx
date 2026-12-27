import React,{useState} from 'react';
import {C,SP,RAD,FS} from './ui.jsx';
import {HEALTH_QUESTIONS,makeHealthScreen,healthScreenCurrent} from './adaptive-health-screen.js';
const button={width:'100%',color:C.chalk,background:C.raise,border:'1px solid '+C.line,borderRadius:RAD.s,minHeight:48,font:'inherit'};
export function HealthScreenPanel({screen,today,onSave,onPending,busy=false}){
 const [open,setOpen]=useState(!healthScreenCurrent(screen,today)),[answers,setAnswers]=useState(Array(HEALTH_QUESTIONS.length).fill('')),[error,setError]=useState('');
 const current=healthScreenCurrent(screen,today);
 return <section aria-label="Private health screening" style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:SP.x2,display:'grid',gap:SP.x2,fontSize:FS.body}}>
 <strong>Health check before exercise</strong>
 <p>Complete before starting, each year, and whenever your health changes. This is not medical clearance. Only the date and outcome are saved privately.</p>
 {current?<p role="status">{screen.status==='no-concerns'?'No concerns reported on '+screen.date+'. This is not medical clearance.':'A concern was reported. Speak to a healthcare professional before starting or resuming this programme.'}</p>:<p>No current health check recorded. Complete it before starting this programme.</p>}
 {current&&!open?<button type="button" style={button} onClick={()=>{setAnswers(Array(HEALTH_QUESTIONS.length).fill(''));setOpen(true);onPending?.(true);}}>REVIEW HEALTH CHECK</button>:null}
 {open&&<><fieldset><legend>Health questions</legend>{HEALTH_QUESTIONS.map((q,i)=><label key={i} style={{display:'block',marginBottom:12}}>{q}<select aria-label={'Health question '+(i+1)} style={button} value={answers[i]} onChange={e=>setAnswers(a=>a.map((v,j)=>j===i?e.target.value:v))}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label>)}</fieldset>
 {answers.includes('yes')?<p role="alert">Do not start this programme until you have appropriate professional advice. If you have severe or urgent symptoms, seek urgent medical help.</p>:null}
 <button type="button" style={button} disabled={busy||answers.some(x=>!x)} onClick={async()=>{try{const outcome=makeHealthScreen(today,answers);await onSave(outcome);setOpen(false);onPending?.(false);setError('');}catch(e){setError(e.message);}}}>SAVE PRIVATE HEALTH CHECK</button></>}
 {error&&<p role="alert">{error}</p>}
 </section>;
}
