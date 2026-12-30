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
 it('never opts a standalone diagnostic, wrist trial, beta or disconnected device into Fitness',async()=>{
  for(const [args,state] of [[{},{}],[{workoutId:'w',workoutPhase:'started',mode:'wrist-motion'},{}],[{workoutId:'w',workoutPhase:'started'},{fitnessAvailable:false}],[{workoutId:'w',workoutPhase:'started'},{reachable:false}]]){
   const b=bridge(); b.status.mockResolvedValue({fitnessAvailable:true,reachable:true,capture:null,...state});
   await expect(beginWatchCapture({bridge:b,storage,mode:'heart-rate',fitnessOptIn:true,...args})).rejects.toThrow('Fitness export');expect(b.beginSession).not.toHaveBeenCalled();
  }
 });
 it('sets the explicit opt-in for the exact live personal workout only',async()=>{
  const b=bridge();b.status.mockResolvedValue({...state,fitnessAvailable:true,capture:null});
  await beginWatchCapture({bridge:b,storage,mode:'heart-rate',workoutId:'w',workoutPhase:'started',fitnessOptIn:true});
  expect(b.beginSession).toHaveBeenCalledWith({mode:'heart-rate',workoutId:'w',fitnessOptIn:true});
 });
 it('exports only an explicitly completed matching active opt-in; other cases stop without write',async()=>{
  for(const [completed,fitnessAvailable,reachable,optedIn,expectExport] of [[true,true,true,true,true],[false,true,true,true,false],[true,false,true,true,false],[true,true,false,true,false],[true,true,true,false,false]]){
   const c={active:true,sessionId:'id',workoutId:'w',fitnessOptedIn:optedIn};
   const b=bridge(c);b.status.mockResolvedValue({...state,fitnessAvailable,reachable,capture:c});
   let t=0;await stopWatchWorkoutForRecord('w',b,completed,{now:()=>t,pause:async ms=>{t+=ms;}});
   expect(b.stopSession).toHaveBeenCalledWith(expectExport?{sessionId:'id',workoutCompleted:true,workoutId:'w'}:{sessionId:'id'});
  }
 });
 it('waits a few seconds for a Watch that drops out of reach at the finish, and never saves late',async()=>{
  const c={active:true,sessionId:'id',workoutId:'w',fitnessOptedIn:true},on={...state,fitnessAvailable:true,capture:c},off={...on,reachable:false};
  const run=async(states,step=1000)=>{let t=0,i=0;const b=bridge(c);b.status=vi.fn(async()=>states[Math.min(i++,states.length-1)]);await stopWatchWorkoutForRecord('w',b,true,{now:()=>t,pause:async()=>{t+=step;}});return b;};
  expect((await run([off,off,off,on])).stopSession).toHaveBeenCalledWith({sessionId:'id',workoutCompleted:true,workoutId:'w'});
  // still away after the wait: stop, no save
  const away=await run([off]);expect(away.stopSession.mock.calls).toEqual([[{sessionId:'id'}]]);expect(away.status.mock.calls.length).toBeLessThan(15);
  // the phone slept through the wait: back in reach, but too late to be the real finish
  expect((await run([off,on],60_000)).stopSession).toHaveBeenCalledWith({sessionId:'id'});
  // stopped by hand while waiting: nothing more is sent
  expect((await run([off,{...off,capture:{...c,active:false}}])).stopSession).not.toHaveBeenCalled();
 });
 it('does not present stale or invalid HR as live',()=>{
  expect(currentWatchReading({active:true,lastMeasuredAt:1000,lastBpm:120},1200)).toEqual({bpm:120,measuredAt:1000});expect(currentWatchReading({active:true,lastMeasuredAt:1000,lastBpm:120},20000)).toBeNull();expect(currentWatchReading({active:false,lastMeasuredAt:1000,lastBpm:120},1200)).toBeNull();expect(currentWatchReading({active:true,lastMeasuredAt:1000,lastBpm:0},1200)).toBeNull();
 });
});
