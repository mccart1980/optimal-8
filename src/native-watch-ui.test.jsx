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
 it('shows each set as it comes, saves it as a test reading, and shares the raw file',async()=>{
  const rep=(meanMps,endS)=>({meanMps,peakMps:meanMps+.3,travelM:.6,endS});
  const set={id:'s1',lift:'squat',startedAt:2000,endedAt:32000,lost:1,verified:false,type:'wrist-bar-speed',reps:[rep(.6,5),rep(.62,9),rep(.45,14)]};
  let raw=null;const store={get:async()=>raw===null?null:{value:raw},compareAndSet:async(k,old,next)=>{raw=next;}};
  const c={sessionId:'b',mode:'wrist-motion',active:false,sealed:true,sourceKind:'apple-watch',profileGeneration:null,workoutId:null,startedAt:1000,reason:'ended-by-athlete',trace:[],motionTrials:[],barSets:[set]};
  const bridge=fake();bridge.set({...available,capture:c});bridge.sealSession=vi.fn(async()=>({...available,capture:c}));bridge.discardSession=vi.fn(async()=>{bridge.set({...available});return {...available,capture:null};});
  render(<WatchWristMotionPanel bridge={bridge} storage={store}/>);
  const row=await screen.findByTestId('watch-set');expect(row.textContent).toContain('Squat · 3 reps · 0.61 m/s');expect(row.textContent).toContain('0.60, 0.62, 0.45');expect(row.textContent).toContain('last rep 25% slower than the first (stop line 20%)');expect(row.textContent).toContain('a rep may be missing');
  fireEvent.click(screen.getByText('SAVE RECEIVED READINGS'));await screen.findByText('Received readings saved privately.');
  expect((await readSensorDiary(store)).records[0]).toMatchObject({kind:'bar-speed',displayOnly:true,quality:'unverified',barSets:[{id:'s1',reps:[{meanMps:.6},{meanMps:.62},{meanMps:.45}]}]});
  bridge.barSetFiles=vi.fn(async()=>({count:0,json:'{}'}));fireEvent.click(screen.getByText('SHARE BAR SPEED TEST FILE'));await screen.findByText(/No test files yet/);
  const share=vi.fn(async()=>{});vi.stubGlobal('navigator',Object.assign(Object.create(navigator),{canShare:()=>true,share}));
  bridge.barSetFiles=vi.fn(async()=>({count:1,json:'{"sets":[]}'}));fireEvent.click(screen.getByText('SHARE BAR SPEED TEST FILE'));await screen.findByText('1 set shared.');
  expect(share.mock.calls[0][0].files[0].name).toBe('fighter-bar-speed-test.json');vi.unstubAllGlobals();
 });
});
