import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {WatchHeartRatePanel,WatchWristMotionPanel} from './native-watch-ui.jsx';
import {readSensorDiary} from './performance-lab/sensor-diary.js';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY,readWorkoutFitnessPreference} from './native-sensor-source-preference.js';
const available={supported:true,activated:true,paired:true,watchInstalled:true,reachable:true};
function fake(){let s=available;return {status:vi.fn(async()=>s),beginSession:vi.fn(async args=>{s={...s,capture:{sessionId:'abc',mode:args.mode,active:true,observedCount:0,workoutId:args.workoutId||null}};return s;}),stopSession:vi.fn(async()=>{s={...s,capture:{...s.capture,active:false}};return s;}),set(v){s=v;}};}
const storage={get:async()=>({value:null}),compareAndSet:async()=>{}};
afterEach(cleanup);
describe('Watch panel entry',()=>{
 it('allows only a started linked workout to begin',async()=>{
 const bridge=fake();const {rerender}=render(<WatchHeartRatePanel workoutId="w" workoutPhase="closed" bridge={bridge} storage={storage}/>);
 await screen.findByText('Watch companion reachable');expect(screen.queryByText('START WATCH CAPTURE')).toBeNull();
 rerender(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={bridge} storage={storage}/>);
 fireEvent.click(await screen.findByText('START WATCH CAPTURE'));await waitFor(()=>expect(bridge.beginSession).toHaveBeenCalledWith(expect.objectContaining({mode:'heart-rate',workoutId:'w'})));
 });
 it('requires separate per-workout consent on personal; diagnostic settings and beta never offer export',async()=>{
  const personal=fake(); personal.set({...available,fitnessAvailable:true});
  const {rerender}=render(<WatchHeartRatePanel bridge={personal} storage={storage}/>);
  await screen.findByText('Watch companion reachable');expect(screen.queryByLabelText(/Save this completed live Watch workout/)).toBeNull();
  rerender(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={personal} storage={storage}/>);
  const opt=await screen.findByLabelText(/Save this completed live Watch workout/);
  expect(opt.checked).toBe(false);fireEvent.click(opt);
  fireEvent.click(await screen.findByText('START WATCH CAPTURE'));
  await waitFor(()=>expect(personal.beginSession).toHaveBeenCalledWith(expect.objectContaining({workoutId:'w',fitnessOptIn:true})));
  cleanup();
  const beta=fake(); beta.set({...available,fitnessAvailable:false});
  render(<WatchHeartRatePanel workoutId="b" workoutPhase="started" bridge={beta} storage={storage}/>);
  await screen.findByText('Watch companion reachable');expect(screen.queryByLabelText(/Save this completed live Watch workout/)).toBeNull();
 });
 it('says what to do about the Watch message, warns against deleting the iPhone app, and names the next tap',async()=>{
  const bridge=fake();bridge.set({...available,reachable:false});
  const {unmount}=render(<WatchHeartRatePanel bridge={bridge} storage={storage}/>);
  const note=await screen.findByText(/Requires iPhone App/);expect(note.textContent).toMatch(/Don't delete the iPhone app/);
  fireEvent.click(await screen.findByText('START WATCH CAPTURE'));await screen.findByText('Now open Fighter on the Watch and tap START there');expect(screen.queryByText(/Requires iPhone App/)).toBeNull();
  unmount();const near=fake();render(<WatchHeartRatePanel bridge={near} storage={storage}/>);await screen.findByText('Watch companion reachable');expect(screen.queryByText(/Requires iPhone App/)).toBeNull();
 });
 it('offers a default-off separate automatic Fitness choice only in personal Watch settings',async()=>{
  const raw={[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({workout:'apple-watch',morning:'none',autoWorkout:true})};
  const store=createNativeStorage({async write({values}){Object.assign(raw,values)}},raw);
  const b=fake();b.set({...available,fitnessAvailable:true});
  render(<WatchHeartRatePanel automaticWorkoutHR bridge={b} storage={store}/>);
  const opt=await screen.findByLabelText(/Also save my completed automatic Apple Watch workouts/);
  expect(opt).not.toBeChecked();fireEvent.click(opt);await waitFor(()=>expect(opt).toBeChecked());
  expect(readWorkoutFitnessPreference((await store.get(SENSOR_SOURCE_PREFERENCE_KEY)).value)).toBe(true);
  expect(b.beginSession).not.toHaveBeenCalled();cleanup();
  const beta=fake();beta.set({...available,fitnessAvailable:false});render(<WatchHeartRatePanel automaticWorkoutHR bridge={beta} storage={store}/>);
  await screen.findByText('Watch companion reachable');expect(screen.queryByLabelText(/Also save my completed automatic Apple Watch workouts/)).toBeNull();
 });
 it('never stops or discards an existing Watch request to add Fitness',async()=>{
  const waiting={sessionId:'auto',mode:'heart-rate',active:true,workoutId:'w',watchState:'waiting',observedCount:0},base={...available,fitnessAvailable:true};
  const b=fake();b.set({...base,capture:waiting});b.discardSession=vi.fn();
  render(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={b} storage={storage}/>);
  await screen.findByText(/was not selected before this capture began/);
  expect(screen.queryByText('ALSO SAVE THIS WORKOUT TO APPLE FITNESS')).toBeNull();expect(b.beginSession).not.toHaveBeenCalled();expect(b.discardSession).not.toHaveBeenCalled();
 });
 it('offers explicit retry and retains a pending stopped HR capture; refuses save until the pending Fitness finish is acknowledged',async()=>{
  const c={sessionId:'pending',mode:'heart-rate',active:false,workoutId:'w',transferComplete:false,transferAcknowledged:false,fitnessFinishRequested:true,trace:[{offsetMs:1000,bpm:120,segment:0}]};
  const b=fake();b.set({...available,capture:c});b.retryTransfer=vi.fn(async()=>({...available,capture:c}));
  render(<WatchHeartRatePanel workoutId="w" workoutPhase="completed" bridge={b} storage={storage}/>);
  fireEvent.click(await screen.findByText('CHECK FOR WATCH TRANSFERS'));await waitFor(()=>expect(b.retryTransfer).toHaveBeenCalledWith({sessionId:'pending'}));
  expect(screen.getByText('SAVE RECEIVED READINGS')).toBeDisabled();expect(screen.getByText('DISCARD CAPTURE…')).toBeTruthy();
 });
 it('bar speed starts no HR stream and is labelled a test reading',async()=>{
 const bridge=fake();render(<WatchWristMotionPanel bridge={bridge} storage={storage}/>);await screen.findByText(/not validated bar speed/);
 fireEvent.click(await screen.findByText('START BAR SPEED'));await waitFor(()=>expect(bridge.beginSession).toHaveBeenCalledWith({mode:'wrist-motion'}));
 });
 it('refuses Watch HR start if strap capture unresolved',async()=>{
 const bridge=fake();render(<WatchHeartRatePanel bridge={bridge} storage={storage} beforeStart={async()=>{throw Error('Finish strap capture first.')}}/>);
 fireEvent.click(await screen.findByText('START WATCH CAPTURE'));await screen.findByText('Finish strap capture first.');expect(bridge.beginSession).not.toHaveBeenCalled();
 });
 it('does not start a new wrist capture over active Watch HR',async()=>{
 const bridge=fake();bridge.set({...available,capture:{sessionId:'h',mode:'heart-rate',active:true}});
 render(<WatchWristMotionPanel bridge={bridge} storage={storage}/>);await screen.findByText(/existing Watch heart-rate capture/);expect(screen.queryByText('START BAR SPEED')).toBeNull();
 });
 it('withholds interrupted speeds, saves the diagnostic summary, and does not expose raw files here',async()=>{
  const rep=(meanMps,endS)=>({meanMps,peakMps:meanMps+.3,travelM:.6,endS});
  const set={id:'s1',lift:'squat',startedAt:2000,endedAt:32000,lost:1,verified:false,type:'wrist-bar-speed',reps:[rep(.6,5),rep(.62,9),rep(.45,14)]};
  let raw=null;const store={get:async()=>raw===null?null:{value:raw},compareAndSet:async(k,old,next)=>{raw=next;}};
  const c={sessionId:'b',mode:'wrist-motion',active:false,sealed:true,sourceKind:'apple-watch',profileGeneration:null,workoutId:null,startedAt:1000,reason:'ended-by-athlete',trace:[],motionTrials:[],barSets:[set]};
  const bridge=fake();bridge.barSetFiles=vi.fn();bridge.set({...available,capture:c});bridge.sealSession=vi.fn(async()=>({...available,capture:c}));bridge.discardSession=vi.fn(async()=>{bridge.set({...available});return {...available,capture:null};});
  render(<WatchWristMotionPanel bridge={bridge} storage={store}/>);
  const row=await screen.findByTestId('watch-set');expect(row.textContent).toContain('Squat · Motion data incomplete');expect(row.textContent).not.toContain('m/s');expect(row.textContent).not.toContain('0.60, 0.62, 0.45');expect(row.textContent).toContain('No usable speed reading');
  fireEvent.click(screen.getByText('SAVE RECEIVED READINGS'));await screen.findByText('Received readings saved privately.');
  expect((await readSensorDiary(store)).records[0]).toMatchObject({kind:'bar-speed',displayOnly:true,quality:'unverified',barSets:[{id:'s1',reps:[{meanMps:.6},{meanMps:.62},{meanMps:.45}]}]});
  // Raw exports belong to the separate session-bound beta test, not this
  // ordinary Watch summary or heart-rate panel.
  expect(screen.queryByText('SHARE BAR SPEED TEST FILE')).toBeNull();
  expect(bridge.barSetFiles).not.toHaveBeenCalled();
 });
});

it('shows pending linked wrist transfer, explicit retry, and no new capture while an interrupted request remains',async()=>{
 const b=fake(),c={sessionId:'wrist-pending',mode:'wrist-motion',active:false,workoutId:'w',transferComplete:false,unresolvedBarAttempts:1,barRequest:{id:'cut'},trace:[],motionTrials:[],barSets:[]};
 b.set({...available,capture:c});b.retryTransfer=vi.fn(async()=>({...available,capture:c}));b.discardSession=vi.fn();
 render(<WatchWristMotionPanel bridge={b} storage={storage}/>);
 expect(await screen.findByText(/Watch transfer is pending/)).toBeTruthy();
 expect(screen.getByText(/An unfinished or ambiguous bar set remains/)).toBeTruthy();
 fireEvent.click(screen.getByText('CHECK FOR WATCH TRANSFERS'));
 await waitFor(()=>expect(b.retryTransfer).toHaveBeenCalledExactlyOnceWith({sessionId:'wrist-pending'}));
 expect(screen.queryByText('SAVE RECEIVED READINGS')).toBeNull();
 expect(screen.queryByText('START BAR SPEED')).toBeNull();
 expect(b.discardSession).not.toHaveBeenCalled();
});

it('recovery-only wrist panel never starts a new capture when Watch HR is the future source',async()=>{
 const b=fake();
 render(<WatchWristMotionPanel bridge={b} storage={storage} recoveryOnly/>);
 expect(await screen.findByText('No prior wrist capture to recover. Start your selected heart-rate source normally above.')).toBeTruthy();
 expect(screen.queryByText('START BAR SPEED')).toBeNull();expect(b.beginSession).not.toHaveBeenCalled();
});

it('exports the exact received pending summary only on explicit request without attaching or clearing it',async()=>{
 const b=fake(),receipt={reason:'cancellation-order-unproven',set:{id:'late-a',link:{id:'original-a'},reps:[]}},c={sessionId:'pending',mode:'wrist-motion',active:false,workoutId:'w',transferComplete:true,unresolvedBarAttempts:1,pendingBarReceipts:[receipt],trace:[],motionTrials:[],barSets:[]};
 b.set({...available,capture:c});b.discardSession=vi.fn();
 const previous=Object.getOwnPropertyDescriptor(navigator,'clipboard'),copy=vi.fn(async()=>{});
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:copy}});
 try{
  render(<WatchWristMotionPanel bridge={b} storage={storage} recoveryOnly/>);
  const button=await screen.findByText('EXPORT PENDING BAR DIAGNOSTICS');
  expect(copy).not.toHaveBeenCalled();fireEvent.click(button);
  await waitFor(()=>expect(copy).toHaveBeenCalledTimes(1));
  expect(JSON.parse(copy.mock.calls[0][0])).toMatchObject({sessionId:'pending',workoutId:'w',receipts:[receipt]});
  expect(b.discardSession).not.toHaveBeenCalled();expect(b.beginSession).not.toHaveBeenCalled();
 }finally{if(previous)Object.defineProperty(navigator,'clipboard',previous);else delete navigator.clipboard;}
});

it('shows only received Apple Watch BPM samples in the actual measurement panel',async()=>{
 const bridge=fake(),now=Date.now(),capture={sessionId:'watch-visual',mode:'heart-rate',active:true,workoutId:'w',startedAt:now-10000,lastMeasuredAt:now-1000,lastBpm:83,trace:[{offsetMs:2000,bpm:80,segment:0},{offsetMs:9000,bpm:83,segment:0}],observedCount:2,watchState:'recording'};
 bridge.set({...available,capture});render(<WatchHeartRatePanel bridge={bridge} storage={storage} workoutId="w" workoutPhase="started"/>);
 expect(await screen.findByTestId('live-hr-plot')).toBeTruthy();expect(screen.getByTestId('live-hr-new-point')).toBeTruthy();expect(screen.getByText('Heart rate trace · Apple Watch')).toBeTruthy();expect(screen.getByText('Received BPM samples. Gaps stay blank. Not an ECG.')).toBeTruthy();
 expect(bridge.beginSession).not.toHaveBeenCalled();
});
