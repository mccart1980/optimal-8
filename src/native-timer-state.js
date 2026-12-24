// Native timers use an absolute phase deadline. A suspension is elapsed time,
// not permission to restart a round or replay every missed cue.
export const NATIVE_TIMER_KEY = "o8s-native-timer";
export function recoverNativeTimer(snapshot,now=Date.now()) {
  if(!snapshot || snapshot.version!==1 || !snapshot.timer) return null;
  const t=snapshot.timer, steps=t.steps;
  if(!Array.isArray(steps)||!steps.length||steps.some(p=>!p||!Number.isFinite(p.s)||p.s<=0)
    ||!Number.isInteger(t.i)||t.i<0||t.i>steps.length||!Number.isFinite(t.left)||t.left<0) return null;
  if(t.done) return {timer:{...t,run:false,left:0,done:true},endAt:0};
  if(t.i>=steps.length) return null;
  if(!t.run) return {timer:{...t,run:false},endAt:0};
  if(!Number.isFinite(snapshot.endAt)||snapshot.endAt<=0||!Number.isFinite(now))return null;
  let endAt=snapshot.endAt,i=t.i;
  while(now>=endAt && i+1<steps.length){i++;endAt+=steps[i].s*1000;}
  if(now>=endAt)return {timer:{...t,i:steps.length,left:0,run:false,done:true,missed:true},endAt:0};
  return {timer:{...t,i,left:Math.max(1,Math.ceil((endAt-now)/1000))},endAt};
}
export const nativeTimerSnapshot=(timer,endAt)=>({version:1,timer,endAt:timer?.run?endAt:0});
export function timerEndAt(timer,phaseEnd) {
  if(!timer?.run||!Number.isFinite(phaseEnd)||!Array.isArray(timer.steps)||timer.i>=timer.steps.length)return null;
  return phaseEnd+timer.steps.slice(timer.i+1).reduce((sum,p)=>sum+p.s*1000,0);
}

// System notifications are a suspended-app fallback, not a promise that
// the OS can play the exact second-by-second foreground sequence under Focus.
export function nativeTimerAlerts(timer,phaseEnd,rounds,now=Date.now()){
 if(!timer?.run||!Number.isFinite(phaseEnd)||!Array.isArray(timer.steps)||timer.i>=timer.steps.length)return [];
 const alerts=[],inRound=p=>!!p&&(p.t==="w"||!!p.inR);
 let at=phaseEnd;
 for(let i=timer.i;i<timer.steps.length;i++){
  const current=timer.steps[i],next=timer.steps[i+1];
  if(at>now){
    if(!next)alerts.push({at,kind:timer.kind==="rest"?"rest-end":"timer-end"});
    else if(rounds&&inRound(current)!==inRound(next))alerts.push({at,kind:inRound(next)?"round-start":"round-end"});
  }
  if(next)at+=next.s*1000;
 }
 // Bound the number of pending notifications and always retain the finish.
 return alerts.length>48?[...alerts.slice(0,47),alerts.at(-1)]:alerts;
}
export function nativeActivityState(timer,phaseEnd,enabled,now=Date.now()){
 if(!enabled||!timer||timer.done||!Array.isArray(timer.steps)||timer.i>=timer.steps.length)return {active:false};
 const endAt=timerEndAt(timer,phaseEnd);
 const remaining=timer.run?Math.max(0,Math.ceil((endAt-now)/1000)):Math.ceil(timer.left+timer.steps.slice(timer.i+1).reduce((n,p)=>n+p.s,0));
 if(!Number.isFinite(remaining)||remaining<=0)return {active:false};
 return {active:true,paused:!timer.run,rest:timer.kind==="rest",remaining,endAt:endAt||0};
}
