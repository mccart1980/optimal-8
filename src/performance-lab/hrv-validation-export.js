// Beta-only, opt-in raw beat audit. No identifiers, wall-clock stamps,
// training records, storage, network, or physiological conclusions.
import {MORNING_QUICK_PROTOCOL,measurementMs} from './guided-strap-capture.js';
const maxTicks=600;
export function newMorningValidation(enabled){return enabled===true?{ticks:[]}:null;}
export function appendMorningValidation(trace,previous,next,rrTicks){
 if(!trace)return null;
 if(!['settling','recording','captured'].includes(next?.phase))return null;
 if(previous?.phase!=='recording')return trace; // settle and boundary packet never included
 if(!Array.isArray(rrTicks)||rrTicks.some(x=>!Number.isInteger(x)||x<256||x>2560))return null;
 if(next.intervalCount!==previous.intervalCount+rrTicks.length||trace.ticks.length!==previous.intervalCount||trace.ticks.length+rrTicks.length>maxTicks)return null;
 return {ticks:[...trace.ticks,...rrTicks]};
}
export function morningValidationFile(trace,capture){
 if(!trace||capture?.phase!=='captured'||capture.protocol!==MORNING_QUICK_PROTOCOL||
    trace.ticks.length!==capture.intervalCount||trace.ticks.length<2||trace.ticks.length>maxTicks||
    !Number.isFinite(capture.rrRmssdMs)||!Number.isFinite(capture.restingBpm)||
    capture.recordElapsedMs<measurementMs(capture.protocol)||capture.recordElapsedMs>measurementMs(capture.protocol)+5000)return null;
 const sumMs=trace.ticks.reduce((a,t)=>a+t*1000/1024,0);
 if(Math.abs(sumMs-capture.observedMs)>1e-6)return null;
 return {schema:'fighter-morning-rr-audit-v1',protocol:capture.protocol,ticksPerSecond:1024,rrTicks:[...trace.ticks],intervalCount:capture.intervalCount,recordElapsedMs:capture.recordElapsedMs,observedMs:capture.observedMs,reportedRmssdMs:capture.rrRmssdMs,reportedRestingBpm:capture.restingBpm,quality:'uncorrected-display-only'};
}
