import {describe,it,expect,vi,beforeEach} from 'vitest';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY,setWorkoutAutoPreference} from './native-sensor-source-preference.js';
import {ensureAutoWorkoutHR,clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
const store=source=>createNativeStorage({write:vi.fn(async()=>{})},{[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'none',workout:source,autoWorkout:true})});
const pause=()=>new Promise(r=>setTimeout(r,0));
function fixture({watchMode=null,failStrap=false}={}){
 let strapCapture=null,watchCapture=watchMode?{sessionId:'existing-watch',workoutId:'motion-workout',mode:watchMode,active:true}:null,release;
 const gate=new Promise(r=>{release=r;});
 const strapBridge={status:vi.fn(async()=>({phase:'connected',workoutProof:strapCapture})),startWorkoutCapture:vi.fn(async args=>{
  await gate;if(failStrap)throw Error('synthetic connection lost before capture');
  strapCapture={sessionId:'strap-new',workoutId:args.workoutId,active:true};return {workoutProof:strapCapture};
 })};
 const watchBridge={status:vi.fn(async()=>({supported:true,activated:true,paired:true,watchInstalled:true,reachable:true,fitnessAvailable:false,capture:watchCapture})),
  beginSession:vi.fn(async args=>{await gate;watchCapture={sessionId:'watch-new',workoutId:args.workoutId,mode:args.mode,active:true};return {capture:watchCapture};})};
 return {strapBridge,watchBridge,release,get:()=>({strapCapture,watchCapture})};
}
beforeEach(clearAutoWorkoutMemory);
async function waitStart(f){for(let i=0;i<30;i++){if(f.strapBridge.startWorkoutCapture.mock.calls.length+f.watchBridge.beginSession.mock.calls.length)return;await pause();}throw Error('No start attempted');}
describe('actual heart-rate start arbitration with native bridge acknowledgement delayed',()=>{
 it('different live workout requests cannot both establish a heart-rate owner while checks see no active capture',async()=>{
  const f=fixture(),s=store('chest-strap'),w=store('apple-watch');
  const a=ensureAutoWorkoutHR('strap-workout',{storage:s,...f}),b=ensureAutoWorkoutHR('watch-workout',{storage:w,...f});
  await waitStart(f);await pause();f.release();
  await Promise.allSettled([a,b]);
  expect(f.strapBridge.startWorkoutCapture.mock.calls.length+f.watchBridge.beginSession.mock.calls.length).toBe(1);
  const {strapCapture,watchCapture}=f.get();expect([strapCapture,watchCapture].filter(Boolean)).toHaveLength(1);
 });
 it('a preference change while the other start is awaiting acknowledgement is respected after the queued check',async()=>{
  const f=fixture({failStrap:true}),s=store('chest-strap'),w=store('apple-watch');
  const first=ensureAutoWorkoutHR('strap-workout',{storage:s,...f});await waitStart(f);
  const second=ensureAutoWorkoutHR('watch-workout',{storage:w,...f});await pause();
  await setWorkoutAutoPreference(w,false);f.release();await Promise.allSettled([first,second]);
  expect(f.strapBridge.startWorkoutCapture).toHaveBeenCalledOnce();expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
  expect(f.get()).toEqual({strapCapture:null,watchCapture:null});
 });
 it('a failed start does not poison the next valid heart-rate request',async()=>{
  const f=fixture({failStrap:true}),s=store('chest-strap'),w=store('apple-watch');
  const a=ensureAutoWorkoutHR('first',{storage:s,...f});await waitStart(f);
  const b=ensureAutoWorkoutHR('next',{storage:w,...f});f.release();await Promise.allSettled([a,b]);
  expect(f.get().watchCapture?.workoutId).toBe('next');expect(f.get().strapCapture).toBeNull();
 });
 it('strap HR can still coexist with Watch wrist-only motion, not a second HR owner',async()=>{
  const f=fixture({watchMode:'wrist-motion'});f.release();
  await ensureAutoWorkoutHR('heart-workout',{storage:store('chest-strap'),...f});
  expect(f.get().strapCapture?.workoutId).toBe('heart-workout');expect(f.get().watchCapture?.mode).toBe('wrist-motion');expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
 });
});
