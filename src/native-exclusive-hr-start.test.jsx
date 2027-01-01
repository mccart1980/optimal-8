import React from 'react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act,waitFor,cleanup} from '@testing-library/react';
import {StrapHeartRatePanel,prepareStrapProfileReplacement} from './performance-lab/strap-heart-rate-panel.jsx';
import {WatchHeartRatePanel} from './native-watch-ui.jsx';
import {prepareWatchForStrap} from './native-watch.js';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY,setWorkoutAutoPreference} from './native-sensor-source-preference.js';
import {ensureAutoWorkoutHR,clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
const store=source=>createNativeStorage({write:vi.fn(async()=>{})},{[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'none',workout:source,autoWorkout:true})});
const pause=()=>new Promise(r=>setTimeout(r,0));
function fixture({watchMode=null,failStrap=false}={}){
 let strapCapture=null,watchCapture=watchMode?{sessionId:'existing-watch',workoutId:'motion-workout',mode:watchMode,active:true}:null,release;
 const gate=new Promise(r=>{release=r;});
 const strapBridge={status:vi.fn(async()=>({phase:'connected',stateVersion:1,workoutProof:strapCapture})),addListener:vi.fn(async()=>({remove:async()=>{}})),releaseDiagnostic:vi.fn(async()=>({phase:'connected',stateVersion:1,workoutProof:strapCapture})),startWorkoutCapture:vi.fn(async args=>{
  await gate;if(failStrap)throw Error('synthetic connection lost before capture');
  strapCapture={sessionId:'strap-new',workoutId:args.workoutId,active:true};return {workoutProof:strapCapture};
 })};
 const watchBridge={status:vi.fn(async()=>({supported:true,activated:true,paired:true,watchInstalled:true,reachable:true,fitnessAvailable:false,capture:watchCapture})),
  beginSession:vi.fn(async args=>{await gate;watchCapture={sessionId:'watch-new',workoutId:args.workoutId,mode:args.mode,active:true};return {capture:watchCapture};})};
 return {strapBridge,watchBridge,release,get:()=>({strapCapture,watchCapture})};
}
beforeEach(clearAutoWorkoutMemory);afterEach(cleanup);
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

it('manual Watch HR cannot race an automatic strap start through the same workout',async()=>{
 const f=fixture(),storage=store('chest-strap');
 const started=ensureAutoWorkoutHR('same-workout',{storage,...f});
 await waitStart(f);
 render(<WatchHeartRatePanel bridge={f.watchBridge} storage={storage} workoutId="same-workout" workoutPhase="started" beforeStart={()=>prepareStrapProfileReplacement(f.strapBridge)}/>);
 const button=await screen.findByRole('button',{name:'START WATCH CAPTURE'});
 await act(async()=>fireEvent.click(button));await pause();
 expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
 f.release();await started;
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent(/finish and save|discard/i));
 expect(f.watchBridge.beginSession).not.toHaveBeenCalled();expect(f.get().strapCapture?.workoutId).toBe('same-workout');
});
it('a manual Watch HR request queued behind another attempt is cancelled if the athlete leaves before it can start',async()=>{
 const f=fixture({failStrap:true}),storage=store('chest-strap');
 const starting=ensureAutoWorkoutHR('same-workout',{storage,...f}).catch(()=>{});
 await waitStart(f);
 const ui=render(<WatchHeartRatePanel bridge={f.watchBridge} storage={storage} workoutId="same-workout" workoutPhase="started" beforeStart={()=>prepareStrapProfileReplacement(f.strapBridge)}/>);
 await screen.findByRole('button',{name:'START WATCH CAPTURE'});
 await act(async()=>fireEvent.click(screen.getByRole('button',{name:'START WATCH CAPTURE'})));ui.unmount();
 f.release();await starting;await pause();
 expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
});
it('manual strap start and manual Watch HR are likewise one transaction at a time',async()=>{
 const f=fixture(),storage=store('none');
 render(<><StrapHeartRatePanel bridge={f.strapBridge} storage={storage} mode="workout" workoutId="same" workoutPhase="started" beforeStart={()=>prepareWatchForStrap(f.watchBridge)}/><WatchHeartRatePanel bridge={f.watchBridge} storage={storage} workoutId="same" workoutPhase="started" beforeStart={()=>prepareStrapProfileReplacement(f.strapBridge)}/></>);
 const s=await screen.findByRole('button',{name:'START WORKOUT HR CAPTURE'}),w=await screen.findByRole('button',{name:'START WATCH CAPTURE'});
 await act(async()=>{fireEvent.click(s);fireEvent.click(w);});await waitStart(f);await pause();f.release();
 await waitFor(()=>expect(f.get().strapCapture||f.get().watchCapture).toBeTruthy());
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent(/finish and save|discard/i));
 expect(f.strapBridge.startWorkoutCapture.mock.calls.length+f.watchBridge.beginSession.mock.calls.length).toBe(1);
});
