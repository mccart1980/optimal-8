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
