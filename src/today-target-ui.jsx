// The Food tab's target card: today's target, where it comes from, why it
// is that number, what to do when there is none, and the athlete's own
// choice of which target the food log counts against. See today-target.js.
import React,{useEffect,useRef,useState} from 'react';
import {C,Btn,Card,Lab,Note,bdy,FS} from './ui.jsx';
import {todayTargetView} from './today-target.js';
import {CHECK_TIMEOUT_MS,withTimeout,clockTime} from './coach-freshness.js';
import {useExternalGuidanceForDay} from './nutrition-guidance-ui.jsx';
import {useFoodTargetChoice} from './food-target-choice.js';

// How long a coach target may stay on the Food tab without being checked
// again. A target can be paused, withdrawn or replaced from another phone.
//   - the card looks every COACH_TARGET_TICK_MS;
//   - a target is asked about again once its last question is COACH_TARGET_FRESH_MS old;
//   - a question that goes CHECK_TIMEOUT_MS unanswered counts as failed, and that team's target leaves the screen;
//   - whatever else happens, no answer older than COACH_TARGET_FRESH_MS plus two time limits (2 min 15 s) is shown.
// The re-check comes early enough that a team can still be confirmed in time when the team asked before it uses
// its whole fifteen seconds: the account service takes one question at a time.
export const COACH_TARGET_FRESH_MS=105000,COACH_TARGET_TICK_MS=15000;
const EMPTY={status:'off',teams:[],pending:0,checkedAt:0};
const unread=t=>({id:t.id,name:t.name,paused:false,failed:true,dayType:null,target:null,at:0});

// The athlete's own coach food targets for one day, read from the service
// only when a signed-in coach connection exists.
//   - checked when the tab opens, when the day changes, when the app comes
//     back to the front, and again once the last attempt is old enough (see
//     the times above);
//   - the teams are asked in turn, because the account service takes one
//     question at a time. Each gets its own time limit from the moment it is
//     asked, each answer is applied as it arrives, and a team that failed
//     last time is asked last. Every team carries the time of its own
//     answer, and its target leaves the screen by itself once that answer is
//     older than the limit, whatever any other team's check is doing;
//   - a failed check clears what it could not confirm. A team whose target
//     could not be read is marked, never shown as "no target".
export function useCoachFoodTargets(controller,day,{freshMs=COACH_TARGET_FRESH_MS,tickMs=COACH_TARGET_TICK_MS,timeoutMs=CHECK_TIMEOUT_MS}={}){
 const [state,setState]=useState(EMPTY),[again,setAgain]=useState(0),shown=useRef({key:null,tried:0,checking:false,failed:new Set()});
 const on=!!(controller?.coachNutritionMine&&controller?.coachNutritionDay&&day),limit=freshMs+2*timeoutMs;
 useEffect(()=>{
  if(!on){shown.current={key:null,tried:0,checking:false,failed:new Set()};setState(EMPTY);return;}
  let live=true;const first=shown.current.key!==day||shown.current.controller!==controller;
  if(first){shown.current={key:day,controller,tried:0,checking:false,failed:new Set()};setState({...EMPTY,status:'loading'});}
  // One round of checks at a time: a round in flight always runs to its answers or their time limits.
  shown.current.tried=Date.now();shown.current.checking=true;
  (async()=>{
   try{
    const mine=await withTimeout(controller.coachNutritionMine(),timeoutMs),list=Array.isArray(mine?.teams)?mine.teams:[];
    if(!live)return;
    const pausedNow=t=>({id:t.id,name:t.name,paused:true,failed:false,dayType:null,target:null,at:Date.now()});
    // On a screen already showing coach targets, each answer is applied as it arrives. A team that has gone or been
    // paused leaves at once, and a team that is slow to answer never holds back another team's fresh answer.
    setState(s=>s.status==='ready'?{...s,teams:list.map(t=>t.safetyActive===false?pausedNow(t):s.teams.find(x=>x.id===t.id)).filter(Boolean)}:s);
    const early=entry=>setState(s=>s.status==='ready'?{...s,teams:list.map(t=>t.id===entry.id?entry:s.teams.find(x=>x.id===t.id)).filter(Boolean)}:s);
    // The account service takes one question at a time, so the teams are asked in turn and each gets its own full
    // time limit from the moment it is asked. A team that failed last time is asked last, so one that keeps
    // failing never holds up the others.
    const failed=shown.current.failed,found={};
    for(const t of [...list].sort((a,b)=>Number(failed.has(a.id))-Number(failed.has(b.id)))){
     let entry;
     if(t.safetyActive===false)entry=pausedNow(t);
     else{
      try{const got=await withTimeout(controller.coachNutritionDay({team:t.id,day}),timeoutMs);entry={id:t.id,name:t.name,paused:false,failed:false,dayType:got?.dayType||null,target:got?.target||null,at:Date.now()};}
      catch{entry=unread(t);}
      if(!live)return;
     }
     if(entry.failed)failed.add(t.id);else failed.delete(t.id);
     found[t.id]=entry;early(entry);
    }
    const teams=list.map(t=>found[t.id]);
    shown.current.checking=false;
    setState({status:'ready',teams,pending:(Array.isArray(mine?.targets)?mine.targets:[]).filter(t=>t.accepted==null).length,checkedAt:Date.now()});
   }catch{if(live){shown.current.checking=false;setState({...EMPTY,status:'unavailable'});}}
  })();
  return()=>{live=false;};
 },[controller,day,on,again]);
 useEffect(()=>{
  if(!on)return;
  const hidden=()=>typeof document!=='undefined'&&document.visibilityState==='hidden';
  // Each team's answer expires on its own clock.
  const expire=()=>setState(s=>{if(s.status!=='ready')return s;const now=Date.now();let changed=false;const teams=s.teams.map(t=>t.at&&!t.failed&&now-t.at>limit?(changed=true,unread(t)):t);return changed?{...s,teams}:s;});
  const timer=setInterval(()=>{
   expire();
   // Ask again once the last attempt is old, whether it succeeded or not, but never while one is still in flight.
   const c=shown.current;if(!hidden()&&!c.checking&&c.tried&&Date.now()-c.tried>=freshMs)setAgain(n=>n+1);
  },tickMs);
  // Coming back to the app: anything too old leaves at once (a phone may not have run the clock while away), then ask.
  const back=()=>{if(hidden())return;expire();if(!shown.current.checking)setAgain(n=>n+1);};
  document.addEventListener('visibilitychange',back);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',back);};
 },[controller,day,on,freshMs,tickMs,limit]);
 return state;
}

// One choice. The selected one is marked for screen readers (pressed) and by sight (filled dot, heavier border).
const choiceButton=on=>({...bdy,display:'block',width:'100%',minHeight:48,marginTop:6,padding:'12px 14px',borderRadius:10,border:(on?'2px solid '+C.accent:'1px solid '+C.line),background:on?C.card:'transparent',color:C.chalk,fontSize:FS.body,fontWeight:on?700:500,textAlign:'left',cursor:'pointer',overflowWrap:'anywhere'});
// What the card needs, worked out once so the food log below can use the same answer.
export function useTodayTarget({trainingType,type,target,goal,kg,blockedBy=[],age,today,guidanceBlocked=false,coachController=null,coachFreshness}){
 const coach=useCoachFoodTargets(coachController,today,coachFreshness),{choice,choose}=useFoodTargetChoice();
 const dietitian=useExternalGuidanceForDay({age,today,type,blocked:guidanceBlocked,activeBudget:!!target});
 return {view:todayTargetView({trainingType,type,target,goal,kg,blockedBy,coach,dietitian,choice}),choose};
}

// `coachFreshness` lets the automated checks use short times; the app never passes it.
export function TodayTargetCard(props){
 const {view,choose}=useTodayTarget(props);
 return <TodayTargetView view={view} choose={choose} onSetup={props.onSetup}/>;
}

export function TodayTargetView({view:v,choose,onSetup}){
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
  {v.options.length?<div role="group" aria-label="Count my food log against" style={{borderTop:'1px solid '+C.line,marginTop:10,paddingTop:8}}>
   <Lab>Count my food log against</Lab>
   {v.options.map(o=><button type="button" key={o.value} style={choiceButton(o.chosen)} aria-pressed={o.chosen} onClick={()=>choose(o.value==='own'?{source:'own'}:{source:'coach',team:o.value,...(o.team?{name:o.team}:{})})}><span aria-hidden="true">{o.chosen?'● ':'○ '}</span>{o.label}</button>)}
   <Note>This is your choice. The app never changes it for you, and what you have already logged is never altered.</Note>
  </div>:null}
  {v.notices.map(n=><Note key={n} c={C.warn}>{n}</Note>)}
  <Note>{v.counted}</Note>
 </Card>;
}

// The card plus whatever sits below it, sharing one answer about which
// target the log counts against today. `children` is called with
// {target, source} where source is 'own', 'coach' or 'none'.
export function FoodTargetSection({children,...props}){
 const {view,choose}=useTodayTarget(props);
 return <><TodayTargetView view={view} choose={choose} onSetup={props.onSetup}/>{children({target:view.log.target,source:view.log.source})}</>;
}
