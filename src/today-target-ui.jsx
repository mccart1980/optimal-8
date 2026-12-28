// The Food tab's target card: today's target, where it comes from, why it
// is that number, and what to do when there is none. It shows; it does not
// decide. See today-target.js.
import React,{useEffect,useRef,useState} from 'react';
import {C,Btn,Card,Lab,Note} from './ui.jsx';
import {todayTargetView} from './today-target.js';
import {CHECK_TIMEOUT_MS,withTimeout,clockTime} from './coach-freshness.js';
import {useExternalGuidanceForDay} from './nutrition-guidance-ui.jsx';

// How long a coach target may stay on the Food tab without being checked
// again. A target can be paused, withdrawn or replaced from another phone.
export const COACH_TARGET_FRESH_MS=120000,COACH_TARGET_TICK_MS=15000;
const EMPTY={status:'off',teams:[],pending:0,checkedAt:0};

// The athlete's own coach food targets for one day, read from the service
// only when a signed-in coach connection exists.
//   - checked when the tab opens, when the day changes, when the app comes
//     back to the front, and again once the answer is two minutes old;
//   - a quiet re-check keeps the last answer on screen only until the new
//     one arrives (15 seconds at most), then replaces it;
//   - a failed check clears everything it could not confirm. A team whose
//     own target could not be read is marked, never shown as "no target".
export function useCoachFoodTargets(controller,day,{freshMs=COACH_TARGET_FRESH_MS,tickMs=COACH_TARGET_TICK_MS,timeoutMs=CHECK_TIMEOUT_MS}={}){
 const [state,setState]=useState(EMPTY),[again,setAgain]=useState(0),shown=useRef({key:null,at:0,tried:0,checking:false});
 const on=!!(controller?.coachNutritionMine&&controller?.coachNutritionDay&&day);
 useEffect(()=>{
  if(!on){shown.current={key:null,at:0,tried:0,checking:false};setState(EMPTY);return;}
  let live=true;const first=shown.current.key!==day||shown.current.controller!==controller;
  if(first){shown.current={key:day,controller,at:0,tried:0,checking:false};setState({...EMPTY,status:'loading'});}
  // One check at a time: a check in flight always runs to its answer or its time limit.
  shown.current.tried=Date.now();shown.current.checking=true;
  (async()=>{
   try{
    const mine=await withTimeout(controller.coachNutritionMine(),timeoutMs),list=Array.isArray(mine?.teams)?mine.teams:[],teams=[];
    for(const t of list){
     if(t.safetyActive===false){teams.push({id:t.id,name:t.name,paused:true,failed:false,dayType:null,target:null});continue;}
     try{const found=await withTimeout(controller.coachNutritionDay({team:t.id,day}),timeoutMs);teams.push({id:t.id,name:t.name,paused:false,failed:false,dayType:found?.dayType||null,target:found?.target||null});}
     catch{teams.push({id:t.id,name:t.name,paused:false,failed:true,dayType:null,target:null});}
    }
    if(!live)return;
    shown.current.at=Date.now();shown.current.checking=false;
    setState({status:'ready',teams,pending:(Array.isArray(mine?.targets)?mine.targets:[]).filter(t=>t.accepted==null).length,checkedAt:shown.current.at});
   }catch{if(live){shown.current.at=0;shown.current.checking=false;setState({...EMPTY,status:'unavailable'});}}
  })();
  return()=>{live=false;};
 },[controller,day,on,again]);
 useEffect(()=>{
  if(!on)return;
  const hidden=()=>typeof document!=='undefined'&&document.visibilityState==='hidden';
  // Ask again once the last attempt is old, whether it succeeded or not, but never while one is still in flight.
  const timer=setInterval(()=>{const c=shown.current;if(!hidden()&&!c.checking&&c.tried&&Date.now()-c.tried>=freshMs)setAgain(n=>n+1);},tickMs);
  const back=()=>{if(!hidden()&&!shown.current.checking)setAgain(n=>n+1);};
  document.addEventListener('visibilitychange',back);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',back);};
 },[controller,day,on,freshMs,tickMs]);
 return state;
}

// `coachFreshness` lets the automated checks use short times; the app never passes it.
export function TodayTargetCard({trainingType,type,target,goal,kg,blockedBy=[],age,today,guidanceBlocked=false,coachController=null,coachFreshness,onSetup}){
 const coach=useCoachFoodTargets(coachController,today,coachFreshness);
 const dietitian=useExternalGuidanceForDay({age,today,type,blocked:guidanceBlocked,activeBudget:!!target});
 const v=todayTargetView({trainingType,type,target,goal,kg,blockedBy,coach,dietitian});
 return <Card>
  <Lab>Today's training and fuel</Lab>
  <Note>{v.day}</Note>
  {v.own?<section aria-label="Today's food target">
   <Note c={C.chalk} bold>{v.own.numbers}</Note>
   <Note>{v.own.from}{v.own.dayType?' Today counts as '+v.own.dayType+'.':''}</Note>
   <details style={{marginTop:8}}><summary style={{minHeight:44,display:'flex',alignItems:'center',cursor:'pointer',color:C.chalk}}>Why this number</summary>{v.own.why.map(line=><Note key={line}>{line}</Note>)}<Note>It is a guide for training, not medical advice.</Note></details>
  </section>:<section aria-label="No food target today">
   <Note>No personalised budget is set for today. Your past food log is preserved.</Note>
   <Note c={C.chalk}>{v.none.why}</Note>
   {v.dietitian?<Note>Your dietitian’s guidance for today is shown below as a private reference.</Note>:null}
   <Note>You can keep logging either way.</Note>
   <Btn s={{width:'100%',marginTop:8}} on={onSetup}>SET UP MY NUTRITION</Btn>
  </section>}
  {v.coachTargets.map(c=><section key={c.team+c.effective} aria-label={'Coach food target from '+c.team} style={{borderTop:'1px solid '+C.line,marginTop:10,paddingTop:2}}>
   <Note c={C.chalk} bold>{c.numbers}</Note>
   <Note>From your coach at {c.team}, for a {c.dayType}. You accepted it; it applies from {c.effective}.</Note>
  </section>)}
  {v.checkedAt?<Note>Coach targets checked at {clockTime(v.checkedAt)}.</Note>:null}
  {v.notices.map(n=><Note key={n} c={C.warn}>{n}</Note>)}
  <Note>{v.counted}</Note>
 </Card>;
}
