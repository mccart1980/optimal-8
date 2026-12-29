import {describe,it,expect,vi} from 'vitest';
import {beginWatchCapture,stopWatchWorkoutForRecord,prepareWatchProfileReplacement,currentWatchReading} from './native-watch.js';
const state={supported:true,activated:true,paired:true,watchInstalled:true,reachable:true};
function bridge(c=null){return {status:vi.fn(async()=>({...state,capture:c})),beginSession:vi.fn(async args=>({...state,capture:{sessionId:'new',...args,active:true}})),stopSession:vi.fn(async()=>({...state,capture:{...c,active:false}}))}}
const storage={get:async()=>({value:null}),compareAndSet:async()=>{}};
describe('Watch capture guardrails',()=>{
 it('requires actual started linked workout',async()=>{
  const b=bridge();await expect(beginWatchCapture({bridge:b,storage,mode:'heart-rate',workoutId:'w',workoutPhase:'closed'})).rejects.toThrow('Start the workout');expect(b.beginSession).not.toHaveBeenCalled();
 });
 it('starts wrist mode with exact exercise and no HR maximum',async()=>{
  const b=bridge();await beginWatchCapture({bridge:b,storage,mode:'wrist-motion',workoutId:'w',workoutPhase:'started',exerciseId:'bench',setIndex:1,confirmedMaxBpm:180});
  expect(b.beginSession).toHaveBeenCalledWith({mode:'wrist-motion',workoutId:'w',exerciseId:'bench',setIndex:1});
 });
 it('preserves pending capture and blocks profile replacement',async()=>{
  const b=bridge({active:false,sessionId:'old'});await expect(prepareWatchProfileReplacement(b)).rejects.toThrow('save or discard');await expect(beginWatchCapture({bridge:b,storage,mode:'heart-rate'})).rejects.toThrow('previous Watch capture');
 });
 it('stops only exact linked active capture',async()=>{
  const b=bridge({active:true,sessionId:'id',workoutId:'w'});await stopWatchWorkoutForRecord('other',b);expect(b.stopSession).not.toHaveBeenCalled();await stopWatchWorkoutForRecord('w',b);expect(b.stopSession).toHaveBeenCalledWith({sessionId:'id'});
 });
 it('does not present stale or invalid HR as live',()=>{
  expect(currentWatchReading({active:true,lastMeasuredAt:1000,lastBpm:120},1200)).toEqual({bpm:120,measuredAt:1000});expect(currentWatchReading({active:true,lastMeasuredAt:1000,lastBpm:120},20000)).toBeNull();expect(currentWatchReading({active:false,lastMeasuredAt:1000,lastBpm:120},1200)).toBeNull();expect(currentWatchReading({active:true,lastMeasuredAt:1000,lastBpm:0},1200)).toBeNull();
 });
});
