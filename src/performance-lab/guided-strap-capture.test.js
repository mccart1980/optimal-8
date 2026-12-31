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
  for(const changed of [packet(64),packet(63,62000),packet(63,70000),packet(63,63000,{connectionId:'new'}),packet(63,63000,{deviceId:'another'}),packet(63,63000,{bytes:[20,60,0,4]}),packet(63,63000,{bytes:[23,44,1,0,4]})]){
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
 // One packet a second. A beat interval goes in only once the beat has finished, which is what a strap does.
 const rest=(bpm,seconds,stopAt=Infinity)=>{const beat=60000/bpm;let state=null,due=beat,seen=0;
  for(let i=1;i<=seconds;i++){const rr=[];while(due<=i*1000){if(i<stopAt)rr.push(Math.round(beat*1.024));due+=beat;}
   const p=packet(i,i*1000,{bytes:rr.length?[16,Math.round(bpm),...rr.flatMap(v=>[v&255,v>>8])]:[0,Math.round(bpm)]});
   if(rr.length)seen=i;
   if(!state){if(i>=4)state=startStrapCapture(p,{beatGapsSeen:i-seen<=4});continue;}
   state=acceptStrapCapturePacket(state,p);if(!['settling','recording'].includes(state.phase))return state;}
  return state;};
 it('finishes for an athlete whose resting heart rate is under 60, with every beat counted once',()=>{
  for(const bpm of [36,42,48,54,59,60,66,90]){const s=rest(bpm,380);expect([bpm,s.phase]).toEqual([bpm,'captured']);expect(Math.abs(s.restingBpm-bpm)).toBeLessThan(.6);expect(Math.abs(s.intervalCount-bpm*5)).toBeLessThanOrEqual(2);}
 });
 it('still asks for a retake when the intervals really stop',()=>{
  const s=rest(48,380,150);expect(s).toMatchObject({phase:'retake',intervalCount:0,rrMs:[]});
  expect(startStrapCapture(packet(1,1000,{bytes:[0,48]})).phase).toBe('retake');
  expect(startStrapCapture(packet(1,1000,{bytes:[20,48,0,4]}),{beatGapsSeen:true}).phase).toBe('retake');
 });
 it('requires a fresh full capture after cancellation or loss; does not restart silently',()=>{
  const record=advance(startStrapCapture(packet(1)),2,65);
  const ended=interruptStrapCapture(record);
  expect(ended).toMatchObject({phase:'retake',intervalCount:0,observedMs:0});
  expect(acceptStrapCapturePacket(ended,packet(66))).toBe(ended);
 });
});

describe('short daily resting scan (separate from five-minute reference)',()=>{
 it('discards settle beats and computes the exact 120-second successive-RR RMSSD',()=>{
  const quick='resting-two-minute-uncorrected-rr-v1';
  let s=startStrapCapture(packet(1),{protocol:quick});
  s=advance(s,2,61);expect(strapCaptureSecondsRemaining(s)).toBe(120);
  const intervals=[];
  // 120 observed seconds, alternating 950/1050 ms; actual BLE RR is quantised in 1/1024 s.
  for(let i=62;i<=181;i++){const ticks=i%2?1075:973;intervals.push(ticks*1000/1024);s=acceptStrapCapturePacket(s,packet(i,i*1000,{bytes:[16,60,ticks&255,ticks>>8]}));}
  expect(s).toMatchObject({phase:'captured',recordElapsedMs:120000,intervalCount:120,protocol:quick});
  const expected=Math.sqrt(intervals.slice(1).reduce((sum,v,i)=>sum+(v-intervals[i])**2,0)/(intervals.length-1));
  expect(s.rrRmssdMs).toBeCloseTo(expected,8);expect(s.restingBpm).toBeCloseTo(60,6);
 });
 it('rejects missed packets and incomplete recordings with the short protocol too',()=>{
  const s=advance(startStrapCapture(packet(1),{protocol:'resting-two-minute-uncorrected-rr-v1'}),2,61);
  expect(acceptStrapCapturePacket(s,packet(63)).phase).toBe('retake');
  expect(advance(s,62,180).phase).toBe('recording');
 });
});
