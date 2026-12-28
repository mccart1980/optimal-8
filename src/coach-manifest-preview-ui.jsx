import {adaptiveEffortLabel} from './adaptive-coaching-cues.js';
import React,{useState} from 'react';
import {WarmUpGuide,RampGuide} from './adaptive-preparation-ui.jsx';
import {Note,C,RAD} from './ui.jsx';
import {verifiedCoachManifest} from './coach-manifest-contract.js';
import {equipmentLabel,LEGACY_BENCH_WARNING} from './adaptive-catalog.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {AdaptiveFocusSummary} from './adaptive-focus-summary-ui.jsx';
const format=b=>b.sets?b.sets+' sets · '+(b.reps?b.reps.join('–')+' reps':b.holdSeconds?b.holdSeconds+'s hold':b.distanceM+'m carry')+' · '+b.restSeconds+'s rest':b.intervals?b.intervals.count+' intervals · '+b.intervals.workSeconds+'s work / '+b.intervals.restSeconds+'s recovery':b.minutes+' minutes';
// kept: the athlete's own retained copy after a coaching link has ended. It
// is no longer an assignment or a proposal, so it is not worded as one.
export function CoachManifestPreview({plan,kept=false}){
 const [week,setWeek]=useState(1);
 let full=null;try{if(plan.manifest)full=verifiedCoachManifest(plan);}catch{return <Note c={C.oxide}>{kept?'This kept programme failed its integrity check. It cannot be used.':'Assigned prescription failed integrity checks. It cannot be used.'}</Note>;}
 const sessions=(full||plan).sessions;
 const delivery=focusDelivery(full?.manifest);
 const amendment=full?.manifest.coachAmendment;
 const reasonLabels={equipment:'Equipment changed','training-review':'Training review','visit-workload':'Adjust workout workload',time:'Available workout time'};
 return <>{amendment?(kept?<Note>Revised version from {amendment.from}: {reasonLabels[amendment.reason]}. It applies from that date only. Earlier workout records remain unchanged.</Note>:<Note>Proposed change from {amendment.from}: {reasonLabels[amendment.reason]}. Earlier workout records remain unchanged. This revised programme only applies after you accept and select it.</Note>):null}{delivery?<div style={{overflowWrap:'anywhere'}}><AdaptiveFocusSummary plan={full.manifest} delivery={delivery}/></div>:null}{full?<><Note>Recorded equipment: {full.manifest.equipment?.map(equipmentLabel).join(' · ')||'None declared'}.</Note>{full.manifest.equipment?.includes('bench')?<Note c={C.warn}>{LEGACY_BENCH_WARNING}</Note>:null}</>:null}<details><summary style={{minHeight:44,paddingTop:8}}>{kept?'Your kept programme':'Preview assigned workouts'}</summary>
 <Note>{sessions.length} dated sessions · {typeof plan.minutes==='number'?plan.minutes+' min per visit':plan.days.map(d=>d.toUpperCase()+' '+plan.minutes[d]+' min').join(' · ')}</Note>
 {!full?<Note>This older version shows the shared calendar only, not a complete runnable prescription.</Note>:<><Note>Full version {full.version} · {full.manifest.profile.experience==='new'?'New to this training':full.manifest.profile.experience==='some'?'Some experience':'Experienced'} · {full.priority}</Note>{Object.entries(full.manifest.profile.combat).some(([,v])=>v!=='none')?<Note>Additional sport: {Object.entries(full.manifest.profile.combat).filter(([,v])=>v!=='none').map(([d,v])=>d.toUpperCase()+' '+v+(full.manifest.profile.combatMinutes?.[d]!=null?' '+full.manifest.profile.combatMinutes[d]+' min':' (duration unknown)')).join(' · ')}</Note>:null}</>}
 <label>Preview week<select aria-label={kept?'Kept programme week':'Preview assigned programme week'} style={{display:'block',width:'100%',minHeight:48,fontSize:16,color:C.chalk,background:C.raise,border:'1px solid '+C.line,borderRadius:RAD.s}} value={week} onChange={e=>setWeek(Number(e.target.value))}>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>Week {i+1}</option>)}</select></label>
 {sessions.filter(s=>s.week===week).map(s=><article key={s.id} style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10,marginTop:8}}><strong>{s.date} · {s.plannedMinutes} minutes</strong>{s.warmUpMinutes?<WarmUpGuide session={s}/>:null}{s.blocks.map(b=><div key={b.id}><strong>{b.variant||b.library}</strong><Note>{format(b)}{adaptiveEffortLabel(b)?' · '+adaptiveEffortLabel(b):''}{b.cue?' · '+b.cue:''}{b.effort?.method==='rir'?'; leave '+b.effort.min+'–'+b.effort.max+' reps in reserve':''}</Note><RampGuide block={b}/></div>)}{s.coolDownMinutes?<Note>Cool down {s.coolDownMinutes} min · setup {s.setupBufferMinutes} min</Note>:null}{s.warnings?.map(w=><Note key={w}>{w}</Note>)}</article>)}
 </details></>;
}
