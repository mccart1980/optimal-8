import {describe,it,expect} from 'vitest';
import {newMorningValidation,appendMorningValidation,morningValidationFile} from './hrv-validation-export.js';
import {MORNING_QUICK_PROTOCOL,startStrapCapture,acceptStrapCapturePacket} from './guided-strap-capture.js';
const packet=(seq,t=1024)=>({deviceId:'private-device',connectionId:'private-connection',sequence:seq,receiptMonotonicMs:seq*1000,bytes:[22,60,t&255,t>>8]});
describe('private opted-in HRV validation export',()=>{
 it('contains precisely the accepted measurement beats, never settle, boundary or identity',()=>{
  let trace=newMorningValidation(true),s=startStrapCapture(packet(1),{protocol:MORNING_QUICK_PROTOCOL,sessionId:'secret-session',startedAt:12000});
  for(let i=2;i<=181;i++){const q=packet(i,i%2?1075:973),next=acceptStrapCapturePacket(s,q);trace=appendMorningValidation(trace,s,next,[i%2?1075:973]);s=next;}
  const file=morningValidationFile(trace,s);expect(file.rrTicks).toEqual(Array.from({length:120},(_,i)=>i%2?1075:973));
  expect(file).toMatchObject({reportedRestingBpm:60,intervalCount:120,recordElapsedMs:120000,observedMs:120000});
  expect(file.reportedRmssdMs).toBeCloseTo(102*1000/1024,8);expect(JSON.stringify(file)).not.toMatch(/private-device|private-connection|secret-session|startedAt|profileGeneration/);
 });
 it('does not collect without opt in and drops interrupted, changed or mismatched traces',()=>{
  expect(newMorningValidation(false)).toBeNull();
  const start={phase:'recording',intervalCount:3};
  expect(appendMorningValidation(null,start,{phase:'recording',intervalCount:4},[1024])).toBeNull();
  expect(appendMorningValidation({ticks:[1024,1024,1024]},start,{phase:'retake',intervalCount:0},[1024])).toBeNull();
  expect(appendMorningValidation({ticks:[1024]},start,{phase:'recording',intervalCount:4},[1024])).toBeNull();
  expect(morningValidationFile({ticks:[1024,1024]},start)).toBeNull();
 });
});
