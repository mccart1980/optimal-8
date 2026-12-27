// Use the actual app's one timer engine; no clock completion can log work.
// Interval durations are exact from immutable prescribed blocks, not guesses.
export function adaptiveClockSteps(kind,opt={}){
 const valid=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
 if(kind==='adaptive-work'){
  if(!valid(opt.seconds,1,5400))return [];
  return [{l:'CONTROLLED WORK',s:opt.seconds,t:'w',c:'Follow the exercise card. Stop if pain or symptoms occur.'}];
 }
 if(kind!=='adaptive-interval'||!valid(opt.count,1,10)||!valid(opt.workSeconds,1,600)||!valid(opt.restSeconds,1,600))return [];
 const phases=[];
 for(let i=1;i<=opt.count;i++){
  phases.push({l:'INTERVAL '+i+' OF '+opt.count+' — CONTROLLED WORK',s:opt.workSeconds,t:'w'});
  if(i<opt.count)phases.push({l:'RECOVERY · NEXT INTERVAL '+(i+1),s:opt.restSeconds,t:'r',c:'Keep the prescribed recovery. No extra hard work.'});
 }
 return phases;
}
export function adaptiveTimerPreset(block,sessionId){
 if(!block||block.sets||typeof sessionId!=='string'||!sessionId)return null;
 if(block.intervals){const opt={...block.intervals};if(!adaptiveClockSteps('adaptive-interval',opt).length)return null;return {kind:'adaptive-interval',opt,title:'INTERVAL WORK + RECOVERY',restGroup:'adaptive:'+sessionId};}
 const opt={seconds:block.minutes*60};if(!adaptiveClockSteps('adaptive-work',opt).length)return null;
 return {kind:'adaptive-work',opt,title:'WORK CLOCK',restGroup:'adaptive:'+sessionId};
}
