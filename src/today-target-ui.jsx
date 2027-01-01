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
//   - whatever else happens, no answer older than COACH_TARGET_FRESH_MS plus two time limits (2 min 15 s) is shown;
//   - after a failed check the card asks again COACH_TARGET_RETRY_MS later, then twice that later, before going
//     back to the usual wait; and it asks at once when the phone comes back online or the app returns to the front.
// The re-check comes early enough that a team can still be confirmed in time when the teams asked before it use
// their whole fifteen seconds: the account service takes one question at a time. With three or more teams the
// re-check therefore comes sooner (see coachTargetGapMs).
export const COACH_TARGET_FRESH_MS=105000,COACH_TARGET_TICK_MS=15000,COACH_TARGET_RETRY_MS=30000;
// Time between rounds of questions for `teams` active teams: every extra team beyond two could hold the queue for
// one more time limit, so the round starts that much earlier. Never more often than every second look.
export const coachTargetGapMs=(teams,{freshMs=COACH_TARGET_FRESH_MS,tickMs=COACH_TARGET_TICK_MS,timeoutMs=CHECK_TIMEOUT_MS}={})=>Math.max(2*tickMs,freshMs-Math.max(0,teams-2)*timeoutMs);
// `had`: the teams whose target has been on this screen since the tab opened (id to name), so that one which
// then stops being shared can be said plainly instead of just vanishing.
const EMPTY={status:'off',teams:[],pending:0,checkedAt:0,offline:false,had:{}};
const unread=t=>({id:t.id,name:t.name,paused:false,failed:true,checking:false,dayType:null,target:null,at:0});
const waiting=t=>({id:t.id,name:t.name,paused:false,failed:false,checking:true,dayType:null,target:null,at:0});
const offlineNow=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
const fresh=()=>({key:null,controller:null,tried:0,checking:false,failed:new Set(),streak:0,retryAt:0,teams:0});

// The athlete's own coach food targets for one day, read from the service
// only when a signed-in coach connection exists.
//   - checked when the tab opens, when the day changes, when the app comes
//     back to the front or the phone comes back online, and again once the
//     last attempt is old enough (see the times above);
//   - as soon as the list of teams is known every team is on the screen:
//     one already confirmed keeps its answer, one not yet answered is
//     marked as being checked, and each answer is applied the moment it
//     arrives. A slow team never holds back another team's answer;
//   - the teams are asked in turn, because the account service takes one
//     question at a time. Each gets its own time limit from the moment it is
//     asked. The team the athlete's food log is counting against is asked
//     first, and a team that failed last time is asked last. Every team
//     carries the time of its own answer, and its target leaves the screen
//     by itself once that answer is older than the limit, whatever any other
//     team's check is doing;
//   - a failed check clears what it could not confirm. A team whose target
//     could not be read is marked, never shown as "no target";
//   - a target that was on the screen and is then no longer shared is said
//     so, not just removed.
// `prefer` is the id of the team the food log is counting against, if any. `preferKnown` is false while that
// choice is still being read from the phone: the first team is not asked until it is known (it takes a moment),
// or a second has passed, whichever comes first.
export function useCoachFoodTargets(controller,day,{freshMs=COACH_TARGET_FRESH_MS,tickMs=COACH_TARGET_TICK_MS,timeoutMs=CHECK_TIMEOUT_MS,retryMs=COACH_TARGET_RETRY_MS,prefer=null,preferKnown=true}={}){
 const [state,setState]=useState(EMPTY),[again,setAgain]=useState(0),shown=useRef(fresh()),first=useRef({id:prefer,known:preferKnown,waiting:[]});
 first.current.id=prefer;
 useEffect(()=>{if(preferKnown){first.current.known=true;first.current.waiting.splice(0).forEach(go=>go());}},[preferKnown]);
 const on=!!(controller?.coachNutritionMine&&controller?.coachNutritionDay&&day),limit=freshMs+2*timeoutMs;
 useEffect(()=>{
  if(!on){shown.current=fresh();setState(EMPTY);return;}
  let live=true;
  if(shown.current.key!==day||shown.current.controller!==controller){shown.current={...fresh(),key:day,controller};setState({...EMPTY,status:'loading'});}
  // One round of checks at a time: a round in flight always runs to its answers or their time limits.
  const c=shown.current;c.tried=Date.now();c.checking=true;c.retryAt=0;
  (async()=>{
   let bad=false;
   try{
    const mine=await withTimeout(controller.coachNutritionMine(),timeoutMs),list=Array.isArray(mine?.teams)?mine.teams:[];
    if(!live)return;
    const pending=(Array.isArray(mine?.targets)?mine.targets:[]).filter(t=>t.accepted==null).length;
    const pausedNow=t=>({id:t.id,name:t.name,paused:true,failed:false,checking:false,dayType:null,target:null,at:Date.now()});
    c.teams=list.filter(t=>t.safetyActive!==false).length;
    // Everything known so far goes on the screen now. A team that has gone or been paused leaves at once; a team
    // already confirmed keeps its answer until its own re-check; a team not yet answered is marked as being checked.
    setState(s=>({status:'ready',pending,offline:offlineNow(),had:s.had,checkedAt:s.status==='ready'?s.checkedAt:0,teams:list.map(t=>t.safetyActive===false?pausedNow(t):(s.status==='ready'&&s.teams.find(x=>x.id===t.id&&!x.paused))||waiting(t))}));
    const place=entry=>setState(s=>s.status==='ready'?{...s,had:entry.target?{...s.had,[entry.id]:entry.name}:s.had,teams:s.teams.map(x=>x.id===entry.id?entry:x)}:s);
    // The account service takes one question at a time, so the teams are asked in turn and each gets its own full
    // time limit from the moment it is asked. The team the food log counts against goes first. A team that failed
    // last time goes last, so one that keeps failing never holds up the others.
    if(!first.current.known){await new Promise(go=>{first.current.waiting.push(go);setTimeout(go,1000);});if(!live)return;}
    const failed=c.failed,turn=t=>failed.has(t.id)?2:t.id===first.current.id?0:1;
    for(const t of list.filter(t=>t.safetyActive!==false).sort((a,b)=>turn(a)-turn(b))){
     let entry;
     try{const got=await withTimeout(controller.coachNutritionDay({team:t.id,day}),timeoutMs);entry={id:t.id,name:t.name,paused:false,failed:false,checking:false,dayType:got?.dayType||null,target:got?.target||null,at:Date.now()};}
     catch{entry=unread(t);bad=true;}
     if(!live)return;
     if(entry.failed)failed.add(t.id);else failed.delete(t.id);
     place(entry);
    }
    setState(s=>s.status==='ready'?{...s,checkedAt:Date.now()}:s);
   }catch{if(!live)return;bad=true;setState(s=>({...EMPTY,status:'unavailable',offline:offlineNow(),had:s.had}));}
   // A failed check is tried again soon: after retryMs the first time, twice that the second time. One that still
   // fails then goes back to the usual wait, so a service that stays down is not asked over and over.
   c.checking=false;c.streak=bad?c.streak+1:0;c.retryAt=bad&&c.streak<=2?Date.now()+c.streak*retryMs:0;
   if(c.recheckOnReturn){c.recheckOnReturn=false;if(!offlineNow())setAgain(n=>n+1);}
  })();
  return()=>{live=false;};
 },[controller,day,on,again]);
 useEffect(()=>{
  if(!on)return;
  const hidden=()=>typeof document!=='undefined'&&document.visibilityState==='hidden';
  // A look can come a moment early or late; this much early still counts, so a round is never put off by a whole look.
  const slack=Math.min(2000,tickMs/4);
  // Each team's answer expires on its own clock.
  const expire=()=>setState(s=>{if(s.status!=='ready')return s;const now=Date.now();let changed=false;const teams=s.teams.map(t=>t.at&&!t.failed&&!t.paused&&now-t.at>limit?(changed=true,unread(t)):t);return changed?{...s,teams}:s;});
  const timer=setInterval(()=>{
   expire();
   // Ask again once the last attempt is old, whether it succeeded or not, but never while one is still in flight.
   const c=shown.current;if(hidden()||c.checking||!c.tried)return;
   // A retry only ever brings the next round forward; it never puts the usual re-check back.
   const usual=c.tried+coachTargetGapMs(c.teams,{freshMs,tickMs,timeoutMs}),due=c.retryAt?Math.min(c.retryAt,usual):usual;
   if(Date.now()>=due-slack)setAgain(n=>n+1);
  },tickMs);
  // Coming back to the app, or back online: anything too old leaves at once (a phone may not have run the clock
  // while away), then ask.
  const back=()=>{if(hidden())return;expire();if(!offlineNow())setState(s=>s.status==='ready'&&s.offline?{...s,offline:false}:s);if(!shown.current.checking)setAgain(n=>n+1);else if(!offlineNow())shown.current.recheckOnReturn=true;};
  // The phone going offline is said at once (ChatGPT's Cycle 7 cross-audit finding: it was not said until the next
  // check failed). Nothing is hidden by this alone: a target confirmed a moment ago is no less true because the
  // signal dropped, and a gym signal drops often. It still leaves the screen at the next check, which will fail,
  // or at its own time limit, whichever comes first, exactly as before.
  const lost=()=>setState(s=>s.status==='ready'&&!s.offline?{...s,offline:true}:s);
  document.addEventListener('visibilitychange',back);
  if(typeof window!=='undefined'){window.addEventListener('online',back);window.addEventListener('offline',lost);}
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',back);if(typeof window!=='undefined'){window.removeEventListener('online',back);window.removeEventListener('offline',lost);}};
 },[controller,day,on,freshMs,tickMs,timeoutMs,limit]);
 return state;
}

// One choice. The selected one is marked for screen readers (pressed) and by sight (filled dot, heavier border).
const choiceButton=on=>({...bdy,display:'block',width:'100%',minHeight:48,marginTop:6,padding:'12px 14px',borderRadius:10,border:(on?'2px solid '+C.accent:'1px solid '+C.line),background:on?C.card:'transparent',color:C.chalk,fontSize:FS.body,fontWeight:on?700:500,textAlign:'left',cursor:'pointer',overflowWrap:'anywhere'});
// What the card needs, worked out once so the food log below can use the same answer.
export function useTodayTarget({trainingType,type,target,goal,kg,blockedBy=[],age,today,guidanceBlocked=false,coachController=null,coachFreshness,training=null}){
 const {choice,choose,loaded}=useFoodTargetChoice(),coach=useCoachFoodTargets(coachController,today,{...coachFreshness,prefer:choice?.source==='coach'?choice.team:null,preferKnown:loaded});
 const dietitian=useExternalGuidanceForDay({age,today,type,blocked:guidanceBlocked,activeBudget:!!target});
 return {view:todayTargetView({trainingType,type,target,goal,kg,blockedBy,coach,dietitian,choice,training}),choose};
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
  {v.checking.length?<div role="status" aria-label="Coach targets being checked">{v.checking.map(name=><Note key={name}>Checking the coach target from {name} now.</Note>)}</div>:null}
  {v.checkedAt?<Note>Coach targets checked at {clockTime(v.checkedAt)}.</Note>:null}
  {v.offlineNow?<div role="status" aria-label="Phone offline"><Note c={C.warn}>This phone looks offline. {v.coachTargets.length?'A coach target shown here cannot be checked again until it is back online, and leaves this card if it stays unchecked.':'Coach targets cannot be checked until it is back online.'} The app will check the moment it is.</Note></div>:null}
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
