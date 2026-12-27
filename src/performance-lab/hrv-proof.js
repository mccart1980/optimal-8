// Candidate computation for independently validated normal-to-normal intervals.
// The BLE HRS characteristic provides RR intervals, not evidence of normal beats.
// It must not directly mark them as NN. No health diagnoses or automatic training gates.
export const HRV_PROTOCOL='resting-five-minute-v1';
const comparableKey=x=>[x.method,x.protocol,x.sourceKind,x.sourceId,x.durationClass].join('|');
export function comparableHrv(a,b){
 return !!a&&!!b&&[a,b].every(x=>['RMSSD','SDNN'].includes(x.method)&&typeof x.protocol==='string'&&x.protocol&&typeof x.sourceId==='string'&&x.sourceId&&typeof x.sourceKind==='string'&&x.sourceKind&&typeof x.durationClass==='string'&&x.durationClass&&Number.isFinite(x.ms)&&x.ms>=0)&&comparableKey(a)===comparableKey(b);
}
export function calculateValidatedRmssd({intervalsMs,validatedNormalBeats=false,protocol,sourceId,elapsedMs,hadGap,contactLost}={}){
 if(protocol!==HRV_PROTOCOL||typeof sourceId!=='string'||!sourceId.trim())return {status:'unavailable',reason:'unknown-protocol-or-source'};
 if(!validatedNormalBeats)return {status:'unavailable',reason:'normal-beat-validation-required'};
 if(hadGap!==false||contactLost!==false)return {status:'unavailable',reason:'interrupted-recording'};
 if(!Number.isFinite(elapsedMs)||elapsedMs<300000||elapsedMs>302000||!Array.isArray(intervalsMs)||intervalsMs.length<2)return {status:'unavailable',reason:'incomplete-five-minute-recording'};
 if(intervalsMs.some(x=>!Number.isFinite(x)||x<=0||x>60000))return {status:'unavailable',reason:'invalid-interval'};
 const observedMs=intervalsMs.reduce((a,b)=>a+b,0);
 // Proof window: allow one incomplete boundary beat at each end, but never fill a gap.
 if(Math.abs(elapsedMs-observedMs)>Math.max(intervalsMs[0],intervalsMs.at(-1))*2)return {status:'unavailable',reason:'interval-duration-mismatch'};
 let sum=0;for(let i=1;i<intervalsMs.length;i++)sum+=(intervalsMs[i]-intervalsMs[i-1])**2;
 const ms=Math.sqrt(sum/(intervalsMs.length-1));
 return Number.isFinite(ms)?{status:'measured',method:'RMSSD',sourceKind:'validated-strap',sourceId,protocol,durationClass:'five-minute',observedMs,intervalCount:intervalsMs.length,ms}:{status:'unavailable',reason:'invalid-computation'};
}
