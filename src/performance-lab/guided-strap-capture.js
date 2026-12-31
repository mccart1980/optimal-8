// A bounded, foreground-only acquisition proof. RR data is not evidence of
// normal beats and is never written to a morning record here. The native bridge
// sequence identifies missed callbacks, not necessarily missed radio packets.
import {classifyStrapMeasurement,rrTicksToMilliseconds} from './heart-rate-protocol.js';
export const STRAP_CAPTURE={settleMs:60000,measureMs:300000,maxReceiptGapMs:5000,maxBeatGapMs:4000,maxBoundaryOvershootMs:5000,coverageToleranceMs:3000,maxIntervals:1800};
export const MORNING_QUICK_PROTOCOL='resting-two-minute-uncorrected-rr-v1';
export const MORNING_REFERENCE_PROTOCOL='resting-five-minute-uncorrected-rr-v1';
export const measurementMs=protocol=>protocol===MORNING_QUICK_PROTOCOL?120000:STRAP_CAPTURE.measureMs;
const active=x=>['settling','recording'].includes(x?.phase);
export const strapCaptureActive=active;
const fail=(state,reason)=>({...state,phase:'retake',reason,rrMs:[],intervalCount:0,observedMs:0});
const validPacket=p=>p&&typeof p.deviceId==='string'&&!!p.deviceId&&typeof p.connectionId==='string'&&!!p.connectionId&&Number.isSafeInteger(p.sequence)&&p.sequence>0&&Number.isFinite(p.receiptMonotonicMs)&&p.receiptMonotonicMs>=0;
function decode(p){
 return classifyStrapMeasurement(p.bytes).reading;
}
export function startStrapCapture(anchor,identity={}){
 const r=validPacket(anchor)?decode(anchor):null;
 // A strap reports once a second. Under 60 beats a minute some of those seconds hold no finished beat, so the packet in
 // hand may carry no interval even though the strap is sending them.
 if(!r||r.bpm===null||!(r.rrAvailable||identity.beatGapsSeen===true))return {phase:'retake',reason:'Need a current heart-rate packet with beat intervals.',rrMs:[],intervalCount:0,observedMs:0};
 return {phase:'settling',protocol:identity.protocol===MORNING_QUICK_PROTOCOL?MORNING_QUICK_PROTOCOL:MORNING_REFERENCE_PROTOCOL,sessionId:identity.sessionId??null,profileGeneration:identity.profileGeneration??null,startedAt:identity.startedAt??Date.now(),lastRR:null,squaredDiffs:0,diffCount:0,deviceId:anchor.deviceId,connectionId:anchor.connectionId,lastSequence:anchor.sequence,lastReceipt:anchor.receiptMonotonicMs,lastBeatAt:anchor.receiptMonotonicMs,settleFrom:anchor.receiptMonotonicMs,recordFrom:null,recordElapsedMs:0,rrMs:[],intervalCount:0,observedMs:0,contactReported:r.contact==='detected'};
}
export function interruptStrapCapture(state,reason='Recording interrupted. Start a new reading.'){
 return active(state)?fail(state,reason):state;
}
export function acceptStrapCapturePacket(state,packet){
 if(!active(state))return state;
 if(!validPacket(packet)||packet.deviceId!==state.deviceId||packet.connectionId!==state.connectionId)return fail(state,'Sensor changed or measurement became unavailable.');
 if(packet.sequence<=state.lastSequence)return state; // Duplicate/out-of-order old callback, never counted twice.
 const delta=packet.receiptMonotonicMs-state.lastReceipt;
 if(packet.sequence!==state.lastSequence+1||delta<=0||delta>STRAP_CAPTURE.maxReceiptGapMs)return fail(state,'A gap interrupted the recording.');
 const reading=decode(packet);
 if(!reading||reading.bpm===null)return fail(state,'Beat intervals or sensor contact were lost.');
 // One second with no finished beat is normal at a low resting heart rate. No interval for longer than any beat this
 // test accepts means the intervals have stopped.
 const lastBeatAt=reading.rrAvailable?packet.receiptMonotonicMs:state.lastBeatAt;
 if(!(packet.receiptMonotonicMs-lastBeatAt<=STRAP_CAPTURE.maxBeatGapMs))return fail(state,'Beat intervals or sensor contact were lost.');
 const rrs=rrTicksToMilliseconds(reading.rrTicks);
 // This conservative reference acquisition excludes extreme intervals; it does
 // not diagnose irregular beats or infer that any accepted RR is an NN interval.
 if(rrs.some(x=>x<250||x>2500))return fail(state,'A beat interval is outside this reference test’s capture range.');
 const next={...state,lastSequence:packet.sequence,lastReceipt:packet.receiptMonotonicMs,lastBeatAt,contactReported:state.contactReported&&reading.contact==='detected'};
 if(state.phase==='settling'){
  if(packet.receiptMonotonicMs-state.settleFrom<STRAP_CAPTURE.settleMs)return next;
  // Use the first receipt at/after the settle boundary as an anchor. No RR
  // from that packet enters the measurement, since it may span the boundary.
  return {...next,phase:'recording',recordFrom:packet.receiptMonotonicMs};
 }
 let lastRR=state.lastRR??null,squaredDiffs=state.squaredDiffs??0,diffCount=state.diffCount??0;
 for(const rr of rrs){if(lastRR!==null){squaredDiffs+=(rr-lastRR)**2;diffCount++;}lastRR=rr;}
 const count=state.intervalCount+rrs.length,observedMs=state.observedMs+rrs.reduce((sum,x)=>sum+x,0);
 const elapsedMs=packet.receiptMonotonicMs-state.recordFrom, duration=measurementMs(state.protocol);
 if(count>STRAP_CAPTURE.maxIntervals||elapsedMs>duration+STRAP_CAPTURE.maxBoundaryOvershootMs||Math.abs(observedMs-elapsedMs)>STRAP_CAPTURE.coverageToleranceMs)return fail(next,'Beat interval coverage does not match the recording time.');
 if(elapsedMs>=duration){
  // The diagnostic reports acquisition coverage, NOT a sport/medical HRV score.
  // Discard raw beat intervals now; no persistence or inference across gaps.
  return {...next,phase:'captured',recordElapsedMs:elapsedMs,intervalCount:count,observedMs,rrMs:[],lastRR:null,squaredDiffs:0,diffCount:0,rrRmssdMs:diffCount>0?Math.sqrt(squaredDiffs/diffCount):null,restingBpm:60000*count/observedMs,quality:'unvalidated',reason:null};
 }
 return {...next,recordElapsedMs:elapsedMs,intervalCount:count,observedMs,rrMs:[],lastRR,squaredDiffs,diffCount};
}
export function strapCaptureSecondsRemaining(state){
 if(state.phase==='settling')return Math.max(0,Math.ceil((STRAP_CAPTURE.settleMs-(state.lastReceipt-state.settleFrom))/1000));
 if(state.phase==='recording')return Math.max(0,Math.ceil((measurementMs(state.protocol)-state.recordElapsedMs)/1000));
 return 0;
}
