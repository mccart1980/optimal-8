// Accepting a proposed programme. Where the programme relies on something
// only the athlete can vouch for, the athlete confirms each one here first.
// A coach's tick when building is not the athlete's word.
import React,{useState} from 'react';
import {C,Btn,Note,Lab,bdy,RAD} from './ui.jsx';
import {planAbilities,abilityAthleteText} from './coach-abilities.js';

const tick={...bdy,display:'flex',alignItems:'flex-start',gap:8,minHeight:44,marginTop:8,overflowWrap:'anywhere'};
export function AcceptProposal({assignment,busy=false,onAccept}){
 const needs=planAbilities(assignment?.plan?.manifest),[confirmed,setConfirmed]=useState([]);
 if(!needs.length)return <Btn dis={busy} s={{width:'100%'}} on={()=>onAccept()}>ACCEPT ASSIGNMENT</Btn>;
 const all=needs.every(a=>confirmed.includes(a));
 return <section aria-label="Confirm before accepting" style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:12,marginTop:8,marginBottom:8}}>
  <Lab>Only you can confirm these</Lab>
  <Note>This programme includes exercises that depend on what you can already do. Your coach cannot confirm that for you. Tick each one only if it is true for you today.</Note>
  {needs.map(a=><label key={a} style={tick}><input type="checkbox" disabled={busy} checked={confirmed.includes(a)} onChange={e=>setConfirmed(e.target.checked?[...confirmed,a]:confirmed.filter(x=>x!==a))}/><span>{abilityAthleteText(a)}</span></label>)}
  <Note>If any of these is not true for you, do not accept. Decline this proposal and ask your coach for a programme without it.</Note>
  <Btn fill={all} dis={busy||!all} s={{width:'100%',marginTop:8}} on={()=>onAccept(needs)}>ACCEPT ASSIGNMENT</Btn>
  {!all?<Note>Accepting unlocks when every line above is ticked.</Note>:null}
 </section>;
}
