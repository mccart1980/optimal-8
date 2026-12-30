import {describe,it,expect} from 'vitest';
import {startStrapCapture,acceptStrapCapturePacket,interruptStrapCapture,strapCaptureSecondsRemaining} from './guided-strap-capture.js';
const packet=(sequence,receiptMonotonicMs=sequence*1000,patch={})=>({deviceId:'strap-fixture',connectionId:'test-connection',sequence,receiptMonotonicMs,bytes:[22,60,0,4],...patch});
function advance(state,first,last){for(let i=first;i<=last;i++)state=acceptStrapCapturePacket(state,packet(i));return state;}
describe('guided foreground strap acquisition',()=>{
 it('settles 60 seconds, does not count boundary beats, and measures five minutes of observed RR only',()=>{
  let state=startStrapCapture(packet(1));expect(state.phase).toBe('settling');expect(strapCaptureSecondsRemaining(state)).toBe(60);
  state=advance(state,2,60);expect(state.phase).toBe('settling');expect(state.intervalCount).toBe(0);
  state=acceptStrapCapturePacket(state,packet(61));expect(state.phase).toBe('recording');expect(state.intervalCount).toBe(0);expect(strapCaptureSecondsRemaining(state)).toBe(300);
  state=advance(state,62,360);expect(state.phase).toBe('recording');expect(state.intervalCount).toBe(299);
  state=acceptStrapCapturePacket(state,packet(361));expect(state).toMatchObject({phase:'captured',intervalCount:300,observedMs:300000,recordElapsedMs:300000,rrMs:[],quality:'unvalidated'});expect(state).not.toHaveProperty('rmssd');
 });
 it('rejects no RR and poor contact at start',()=>{
  for(const bytes of [[0,60],[20,60,0,4],[16,0,0,4],[23,44,1,0,4]])expect(startStrapCapture(packet(1,1000,{bytes})).phase).toBe('retake');
 });
 it('never double counts callbacks and fails on skipped, stale-clock or changed source/connection',()=>{
  const record=advance(startStrapCapture(packet(1)),2,61); const next=acceptStrapCapturePacket(record,packet(62));
  expect(acceptStrapCapturePacket(next,packet(62))).toBe(next);
  for(const changed of [packet(64),packet(63,62000),packet(63,70000),packet(63,63000,{connectionId:'new'}),packet(63,63000,{deviceId:'another'}),packet(63,63000,{bytes:[0,60]}),packet(63,63000,{bytes:[20,60,0,4]}),packet(63,63000,{bytes:[23,44,1,0,4]})]){
   expect(acceptStrapCapturePacket(next,changed)).toMatchObject({phase:'retake',intervalCount:0,rrMs:[]});
  }
 });
 it('fails with a material mismatch in receipt time and beat coverage, rather than filling gaps',()=>{
  const record=advance(startStrapCapture(packet(1)),2,61);
  let state=record;
  for(let i=62;i<=65;i++)state=acceptStrapCapturePacket(state,packet(i,i*1000,{bytes:[22,120,0,2]}));
  expect(state.phase).toBe('recording');
  for(let i=66;i<=70;i++)state=acceptStrapCapturePacket(state,packet(i,i*1000,{bytes:[22,120,0,2]}));
  expect(state).toMatchObject({phase:'retake',intervalCount:0});
 });
 it('requires a fresh full capture after cancellation or loss; does not restart silently',()=>{
  const record=advance(startStrapCapture(packet(1)),2,65);
  const ended=interruptStrapCapture(record);
  expect(ended).toMatchObject({phase:'retake',intervalCount:0,observedMs:0});
  expect(acceptStrapCapturePacket(ended,packet(66))).toBe(ended);
 });
});
