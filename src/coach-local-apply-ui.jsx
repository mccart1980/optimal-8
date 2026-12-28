import React,{useState} from 'react';
import {Btn,Note,C,RAD} from './ui.jsx';
// Visible only when both candidate features and durable native bridge are
// enabled; acceptance, remote active choice and local activation stay separate.
export function CoachLocalApply({assignment,choices,busy,onApply,today}){
 const d=new Date(),now=today||[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const eligible=choices.filter(c=>c.assignment===assignment.id&&c.effective>=now);
 const [open,setOpen]=useState(false),[effective,setEffective]=useState(''),[confirm,setConfirm]=useState(false);
 if(!assignment.plan?.manifest||!eligible.length)return null;
 const selected=effective||eligible[0].effective;
 return <section aria-label={'Apply '+assignment.plan.title+' to this phone'} style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:10,marginTop:8}}>
 <Btn dis={busy} s={{width:'100%'}} on={()=>{setOpen(v=>!v);setConfirm(false);}}>{open?'CANCEL LOCAL PLAN':'APPLY SELECTED PLAN TO PHONE'}</Btn>
 {open?<><Note>Use the exact selected assignment from the chosen date. Previous training records are kept. Your readiness and safety checks still apply.</Note>
 <label>Selected start date<select style={{display:'block',width:'100%',boxSizing:'border-box',minWidth:0,minHeight:48,fontSize:16,background:C.raise,color:C.chalk,borderRadius:RAD.s}} value={selected} onChange={e=>{setEffective(e.target.value);setConfirm(false);}}>{eligible.map(c=><option key={c.effective} value={c.effective}>{c.effective}</option>)}</select></label>
 <label style={{display:'flex',minHeight:44,gap:8,alignItems:'center'}}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>Apply this version to my own training calendar.</label>
 <Btn fill dis={busy||!confirm||!eligible.some(c=>c.effective===selected)} s={{width:'100%'}} on={async()=>{const r=await onApply({assignment:assignment.id,effective:selected,confirmed:true});if(r){setOpen(false);setConfirm(false);}}}>CONFIRM LOCAL PROGRAMME</Btn></>:null}
 </section>;
}
