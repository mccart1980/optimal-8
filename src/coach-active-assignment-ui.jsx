import React,{useState} from 'react';
import {Btn,Note,C,RAD} from './ui.jsx';
const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function endOf(start){const d=new Date(start+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+83);return d.toISOString().slice(0,10);}
export function ActiveAssignmentChoice({assignment,choices=[],busy,onChoose,today=localDate()}){
 const id=assignment.id,minimum=today>assignment.effective?today:assignment.effective,maximum=assignment.plan?.manifest?.coachAmendment?.from||endOf(assignment.plan?.effective||assignment.effective);
 const [open,setOpen]=useState(false),[start,setStart]=useState(minimum),[confirmed,setConfirmed]=useState(false);
 const latest=choices.filter(c=>c.effective<=today).at(-1);
 const upcoming=choices.filter(c=>c.effective>today&&c.assignment===id);
 return <section aria-label={'Choose active '+assignment.plan.title}>
  {latest?.assignment===id&&today<=maximum?<Note>Selected programme for today.</Note>:null}
  {upcoming.map(c=><Note key={c.effective}>Selected from {c.effective}.</Note>)}
  {minimum<=maximum?<Btn dis={busy} s={{width:'100%',marginTop:8}} on={()=>{setOpen(v=>!v);setStart(minimum);setConfirmed(false);}}>{open?'CLOSE SELECTION':'CHOOSE AS ACTIVE PROGRAMME'}</Btn>:<Note>This programme has ended.</Note>}
  {open?<div style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10,marginTop:8}}>
   <label style={{display:'block'}}>Use from date<input aria-label="Use from date" type="date" min={minimum} max={maximum} value={start} onChange={e=>{setStart(e.target.value);setConfirmed(false);}} style={{display:'block',width:'100%',minHeight:44,fontSize:16,background:C.raise,color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.s}}/></label>
   <label style={{display:'flex',alignItems:'center',gap:8,minHeight:44}}><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Use this programme from the chosen date. Earlier records remain unchanged.</label>
   <Btn fill dis={busy||!confirmed||!start||start<minimum||start>maximum} s={{width:'100%'}} on={async()=>{const r=await onChoose({assignment:id,effective:start,confirmed:true});if(r){setOpen(false);setConfirmed(false);}}}>CONFIRM ACTIVE PROGRAMME</Btn>
   <Note>This development selection only controls which assigned calendar may share completed sessions and nutrition summaries. It does not yet replace your local athlete plan.</Note>
  </div>:null}
 </section>;
}
