import React,{useState} from 'react';
import {C,Btn,Note,Lab,FS,RAD} from './ui.jsx';
import {coachAlternatives,coachEditableBlock} from './coach-adjustments.js';
const field={width:'100%',minHeight:48,color:C.chalk,background:C.raise,border:'1px solid '+C.line,borderRadius:RAD.s,fontSize:FS.body,padding:8,boxSizing:'border-box'};
export function CoachAdjustmentEditor({plan,edits=[],disabled,onEdits}){
 const [date,setDate]=useState(''),[exercise,setExercise]=useState(''),[change,setChange]=useState('');
 const sessions=plan.weeks.flatMap(w=>w.sessions).filter(s=>!edits.some(e=>e.date===s.date)&&s.blocks.some(b=>coachEditableBlock(s,b)));
 const session=sessions.find(s=>s.date===date),block=session?.blocks.find(b=>b.id===exercise),alternatives=block?coachAlternatives(plan,session,block):[];
 const canIncrease=!!block&&block.sets<4&&Object.values(plan.profile.combat).every(x=>x==='none');
 const apply=()=>{if(!block||!change||disabled)return;const e={date,exerciseId:block.id,...(change==='minus'?{delta:-1}:change==='plus'?{delta:1}:{replacement:change})};onEdits([...edits,e]);setDate('');setExercise('');setChange('');};
 return <section aria-label="Customise reviewed workouts" style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10,margin:'12px 0'}}>
  <Lab>Customise a workout</Lab><Note>Optional: edit one suitable resistance exercise per dated visit. Full rest, equipment, weekly workload and safety limits still apply. No changes to heavy primary lifts, explosive, recovery or health-controlled work.</Note>
  {edits.map(e=><div key={e.date}><Note>{e.date}: {e.exerciseId}{e.delta?e.delta>0?' +1 set':' −1 set':' → '+e.replacement}</Note><Btn dis={disabled} s={{width:'100%'}} on={()=>onEdits(edits.filter(x=>x.date!==e.date))}>REMOVE THIS EDIT</Btn></div>)}
  {!sessions.length||edits.length>=12?<Note>No further eligible edits fit this review.</Note>:<><label style={{display:'block'}}>Workout date<select aria-label="Workout date to customise" style={field} disabled={disabled} value={date} onChange={e=>{setDate(e.target.value);setExercise('');setChange('');}}><option value="">Choose date</option>{sessions.map(s=><option value={s.date} key={s.date}>{s.date} · {s.day} · {s.plannedMinutes}/{s.minutes} min</option>)}</select></label>
  {session?<label style={{display:'block'}}>Exercise<select aria-label="Exercise to customise" style={field} disabled={disabled} value={exercise} onChange={e=>{setExercise(e.target.value);setChange('');}}><option value="">Choose exercise</option>{session.blocks.filter(b=>coachEditableBlock(session,b)).map(b=><option key={b.id} value={b.id}>{b.variant||b.library} · {b.sets} sets</option>)}</select></label>:null}
  {block?<label style={{display:'block'}}>Change<select aria-label="Programme change" style={field} disabled={disabled} value={change} onChange={e=>setChange(e.target.value)}><option value="">Choose change</option>{block.sets>1?<option value="minus">Reduce by one set</option>:null}{canIncrease?<option value="plus">Add one set if time and workload permit</option>:null}{alternatives.map(x=><option key={x.id} value={x.id}>Swap to {x.name}</option>)}</select></label>:null}
  <Btn fill dis={disabled||!block||!change} s={{width:'100%',marginTop:8}} on={apply}>REVIEW CUSTOM CHANGE</Btn></>}
 </section>;
}
