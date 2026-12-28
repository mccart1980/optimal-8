import React,{useEffect,useRef,useState} from 'react';
import {C,Btn,Lab,Note,bdy,RAD} from './ui.jsx';
const captions={
 'membership-accepted':'Connected to team','membership-revoked':'Removed sharing access',
 'assignment-proposed':'Proposed programme','assignment-accepted':'Accepted programme','assignment-selected':'Selected programme',
 'nutrition-consent-granted':'Enabled nutrition sharing','nutrition-consent-revoked':'Removed nutrition sharing','nutrition-targets-paused':'Paused nutrition targets',
 'nutrition-target-proposed':'Proposed nutrition target','nutrition-target-accepted':'Accepted nutrition target',
 'sharing-withdrawn':'Withdrew shared workout information','retained-plan-continued':'Chose to continue a kept programme alone','retained-plan-deleted':'Deleted a kept programme copy','assignment-declined':'Declined a proposed programme','sharing-switch-changed':'Changed a sharing setting','retained-plan-rescheduled':'Moved the start of a kept programme','retained-plan-continuation-cancelled':'Stopped following a kept programme'
};
const days={mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
const dateOf=t=>new Date(t).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
function detailText(d={}){
 if(d.ref)return [d.priority,d.effective?'From '+d.effective:null,d.days?.map(x=>days[x]||x).join(', '),d.sessionCount!=null?d.sessionCount+' visits':null,d.amendment?'Future revision from '+d.amendment.from+' ('+d.amendment.reason.replace(/-/g,' ')+')':null,d.adjustments?.length?d.adjustments.map(e=>e.date+': '+e.exerciseId+(e.delta?' '+(e.delta>0?'+1':'−1')+' set':' → '+e.replacement)).join('; '):null].filter(Boolean).join(' · ');
 if(typeof d.kcal==='number')return [d.dayType==='training'?'Training day':'Rest day',d.effective,d.kcal+' kcal',d.protein+'g protein',d.carbs+'g carbs',d.fat+'g fat'].join(' · ');
 return '';
}
export function CoachHistoryPanel({controller,team=null,athlete=null,refreshKey}){
 const coachView=!!team,[open,setOpen]=useState(false),[entries,setEntries]=useState([]),[cursor,setCursor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const generation=useRef(0);
 useEffect(()=>{generation.current++;setOpen(false);setEntries([]);setCursor(null);setBusy(false);setError('');return()=>{generation.current++;};},[controller,team,athlete,refreshKey]);
 const load=async(next=null)=>{
  const gen=++generation.current;setBusy(true);setError('');
  try{const result=coachView?await controller.coachHistoryMember({team,athlete,cursor:next}):await controller.coachHistoryMine(next);
   if(gen!==generation.current)return;
   setEntries(previous=>next?[...previous,...result.entries.filter(x=>!previous.some(p=>p.id===x.id))]:result.entries);setCursor(result.nextCursor||null);
  }catch(e){if(gen===generation.current){setEntries([]);setCursor(null);setError('History unavailable. Check your access and try again.');}}finally{if(gen===generation.current)setBusy(false);}
 };
 return <section aria-label={coachView?'Athlete programme change history':'My coach change history'} style={{background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:14,marginBottom:10}}>
  <Lab>{coachView?'Programme change history':'My coach change history'}</Lab>
  <Note>{coachView?'Only this athlete’s current shared programme changes.':'Your own record of changes and sharing decisions. After you leave a team, its identifying details are removed from this history.'}</Note>
  {!open?<Btn s={{width:'100%'}} on={()=>{setOpen(true);load();}}>VIEW CHANGE HISTORY</Btn>:<>
  <Btn s={{width:'100%'}} on={()=>{generation.current++;setOpen(false);setEntries([]);setCursor(null);setBusy(false);setError('');}}>HIDE HISTORY</Btn>
  {busy?<Note>Loading history…</Note>:null}{error?<p role="alert">{error}</p>:null}
  {!busy&&!error&&!entries.length?<Note>No changes recorded yet.</Note>:null}
  {entries.map(e=><article key={e.id} style={{...bdy,borderBottom:'1px solid '+C.line,padding:'10px 0'}}><strong>{captions[e.action]||'Recorded change'}</strong><Note>{e.role==='athlete'?(coachView?'Athlete':'You'):'Coach'} · {e.team||'Former team'} · {dateOf(e.at)}</Note>{detailText(e.detail)&&<Note>{detailText(e.detail)}</Note>}</article>)}
  {cursor?<Btn dis={busy} s={{width:'100%'}} on={()=>load(cursor)}>LOAD EARLIER CHANGES</Btn>:null}
  </>}
 </section>;
}
