// The Food tab's target card: today's target, where it comes from, why it
// is that number, and what to do when there is none. It shows; it does not
// decide. See today-target.js.
import React,{useEffect,useState} from 'react';
import {C,Btn,Card,Lab,Note} from './ui.jsx';
import {todayTargetView} from './today-target.js';
import {useExternalGuidanceForDay} from './nutrition-guidance-ui.jsx';

// The athlete's own coach food targets for one day, read from the service
// only when a signed-in coach connection exists. A failure changes nothing.
export function useCoachFoodTargets(controller,day){
 const [state,setState]=useState({status:'off',teams:[],pending:0});
 useEffect(()=>{
  if(!controller?.coachNutritionMine||!controller?.coachNutritionDay||!day){setState({status:'off',teams:[],pending:0});return;}
  let live=true;setState({status:'loading',teams:[],pending:0});
  (async()=>{
   try{
    const mine=await controller.coachNutritionMine(),list=Array.isArray(mine?.teams)?mine.teams:[],teams=[];
    for(const t of list){
     if(t.safetyActive===false){teams.push({id:t.id,name:t.name,paused:true,dayType:null,target:null});continue;}
     let found={dayType:null,target:null};try{found=await controller.coachNutritionDay({team:t.id,day});}catch{}
     teams.push({id:t.id,name:t.name,paused:false,dayType:found?.dayType||null,target:found?.target||null});
    }
    if(live)setState({status:'ready',teams,pending:(Array.isArray(mine?.targets)?mine.targets:[]).filter(t=>t.accepted==null).length});
   }catch{if(live)setState({status:'unavailable',teams:[],pending:0});}
  })();
  return()=>{live=false;};
 },[controller,day]);
 return state;
}

export function TodayTargetCard({trainingType,type,target,goal,kg,blockedBy=[],age,today,guidanceBlocked=false,coachController=null,onSetup}){
 const coach=useCoachFoodTargets(coachController,today);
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
  {v.notices.map(n=><Note key={n} c={C.warn}>{n}</Note>)}
  <Note>{v.counted}</Note>
 </Card>;
}
