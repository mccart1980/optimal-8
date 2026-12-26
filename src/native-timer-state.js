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
 const boundaries=[],cues=[],inRound=p=>!!p&&(p.t==="w"||!!p.inR);
 let at=phaseEnd;
 const add=(list,at,kind)=>{if(at>now)list.push({at,kind});};
 for(let i=timer.i;i<timer.steps.length;i++){
  const current=timer.steps[i],next=timer.steps[i+1];
  // Use only real round boundaries for multi-part rounds, not every burst.
  const edge=!next||!rounds||inRound(current)!==inRound(next);
  if(edge){
   let length=current.s;
   if(rounds&&inRound(current))for(let k=i-1;k>=0&&inRound(timer.steps[k]);k--)length+=timer.steps[k].s;
   if(length>=30||(timer.kind==="rest"&&current.t==="r"&&length>=10))add(cues,at-10000,"clacker");
   if(current.s>=10)for(const seconds of [3,2,1])add(cues,at-seconds*1000,"steel-tick");
   if(!next)add(boundaries,at,timer.kind==="rest"?"rest-end":"timer-end");
   else if(rounds)add(boundaries,at,inRound(next)?"round-start":"round-end");
   else add(boundaries,at,"segment-change");
  }
  if(next)at+=next.s*1000;
 }
 // Preserve all boundary bells that fit, especially the final finish.
 // Extra cues use only the remaining notification slots. iOS controls
 // notification delivery, so exact timing with the screen locked is best effort.
 const keep=boundaries.length>48?[...boundaries.slice(0,47),boundaries.at(-1)]:boundaries;
 return [...keep,...cues.slice(0,48-keep.length)].sort((a,b)=>a.at-b.at);
}
export function nativeActivityState(timer,phaseEnd,enabled,now=Date.now()){
 if(!enabled||!timer||timer.done||!Array.isArray(timer.steps)||timer.i>=timer.steps.length)return {active:false};
 const endAt=timerEndAt(timer,phaseEnd);
 const remaining=timer.run?Math.max(0,Math.ceil((endAt-now)/1000)):Math.ceil(timer.left+timer.steps.slice(timer.i+1).reduce((n,p)=>n+p.s,0));
 if(!Number.isFinite(remaining)||remaining<=0)return {active:false};
 return {active:true,paused:!timer.run,rest:timer.kind==="rest",remaining,endAt:endAt||0};
}
