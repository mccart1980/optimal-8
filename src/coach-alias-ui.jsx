import React,{useState} from 'react';
import {Btn,Note,C,RAD} from './ui.jsx';
// Athlete-selected label for one team only. No email/name lookup.
export function CoachAliasEditor({team,busy,onSave}){
 const [open,setOpen]=useState(false),[value,setValue]=useState(team.alias||'');
 return <div style={{margin:'8px 0'}}><Note>{team.alias?'Your team display name: '+team.alias:'No display name shared with this team.'}</Note><Btn s={{width:'100%'}} dis={busy} on={()=>{setOpen(x=>!x);setValue(team.alias||'');}}>{open?'CANCEL NAME EDIT':'CHOOSE TEAM DISPLAY NAME'}</Btn>{open?<div><label style={{display:'block',marginTop:8}}>Display name (optional)
 <input aria-label={'Display name for '+team.name} style={{width:'100%',minHeight:48,fontSize:16,padding:8,boxSizing:'border-box',background:C.raise,color:C.chalk,border:'1px solid '+C.line,borderRadius:RAD.s}} maxLength={40} value={value} onChange={e=>setValue(e.target.value)}/></label><Note>Only this team sees this label. Use a nickname or leave blank.</Note>
 <Btn fill dis={busy||value.includes('@')} s={{width:'100%'}} on={async()=>{const result=await onSave({team:team.id,alias:value,confirmed:true});if(result)setOpen(false);}}>SAVE DISPLAY NAME</Btn></div>:null}</div>;
}
