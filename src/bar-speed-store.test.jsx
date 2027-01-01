import React,{useState} from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {BAR_SPEED_ITEMS} from './metrics.js';
import {WATCH_LIFTS,WATCH_LIFT_STOP,watchLiftOf,bestTwo,slowed,setsFor,localDay,firstTwo,validWristRepTimeline,linkedSets,requestLinkedWatchSet} from './bar-speed-store.js';
import {WatchSpeed,SetLine} from './watch-speed-ui.jsx';
import {normalizeBarSpeedReading,decodeSensorDiary} from './performance-lab/sensor-diary.js';
import {prepareWatchForStrap} from './native-watch.js';
import {captureVelocity,diagnosticVelocityVerdict,STOP_FAST,STOP_STRENGTH,adjustLoad} from './velocity.js';
afterEach(cleanup);
const day='2026-12-31',at=h=>new Date(day+'T'+h+':00').getTime();
const rep=(meanMps,endS=5)=>({meanMps,peakMps:meanMps+.2,travelM:.5,endS});
const set=(id,h,speeds,lift='squat')=>({id,lift,startedAt:at(h),endedAt:at(h)+30000,lost:0,verified:false,type:'wrist-bar-speed',reps:speeds.map((v,i)=>rep(v,5+i))});
const none={get:async()=>null,compareAndSet:async()=>{}};
describe('bar speed from the Watch',()=>{
 it('covers the lifts whose speed the programme asks for, with the programme\'s own stop lines',()=>{
  expect(['squat','c_squat','bench','c_bench','tbdl','c_tbdl','pushpress','s_tbjump','throw'].map(id=>watchLiftOf(BAR_SPEED_ITEMS[id]))).toEqual(['squat','squat','bench','bench','tbdl','tbdl','pp','tbjump','bthrow']);
  // one end of the bar on the floor: the wrist swings, so it is not offered
  expect(watchLiftOf(BAR_SPEED_ITEMS.s_lmpush)).toBeNull();expect(watchLiftOf(undefined)).toBeNull();
  for(const k of Object.keys(WATCH_LIFTS))expect(WATCH_LIFT_STOP[k]).toBe(['pp','tbjump','bthrow'].includes(k)?STOP_FAST:STOP_STRENGTH);
 });
 it('uses the mean of the two fastest reps and the drop from the first',()=>{
  expect(bestTwo([rep(.5),rep(.6),rep(.4)])).toBeCloseTo(.55);expect(bestTwo([rep(.5)])).toBe(.5);expect(bestTwo([])).toBeNull();
  expect(slowed([rep(.5),rep(.4)])).toBe(20);expect(slowed([rep(.5)])).toBeNull();
 });
 it('gives a card only its own lift, that day, in order, each set once',()=>{
  const other={...set('d','07:00',[.5]),startedAt:at('07:00')-86400000},sets=[set('b','09:00',[.5]),set('a','08:00',[.6]),set('c','08:30',[.7],'bench'),other,set('e','10:00',[]),set('b','09:00',[.5,.4])];
  expect(setsFor(sets,'squat',day).map(s=>[s.id,s.reps.length])).toEqual([['a',1],['b',2]]);expect(localDay(at('23:59'))).toBe(day);
 });
 const target={workoutId:'fixed:2026-12-31:mSw1-mon',exerciseId:'squat',lift:'squat',setIndex:0,loadKg:100};
 const link={...target,id:'request1',requestedAt:at('07:59')};
 const linked=(speeds=[.42,.52,.8],extra={})=>({...set('a','08:00',speeds),link,complete:true,...extra});
 const snapshot=(sets=[],request=link,progress=[])=>({reachable:true,capture:{active:true,mode:'heart-rate',sessionId:'x',workoutId:target.workoutId,profileGeneration:null,barRequest:request,barSets:sets,barProgress:progress}});
 it('uses first two detected only, never the fastest or a later valid substitute',()=>{
  expect(firstTwo(linked(),3)).toBeCloseTo(.47);
  expect(bestTwo(linked().reps)).toBeCloseTo(.66);
  for(const bad of [linked([.2,.6,.7]),linked([.5]),linked([.5,.6,.7],{lost:1}),linked([.5,.6,.7],{edited:true}),linked([.5,.6,.7],{complete:false}),linked([.5,.6,.7],{reps:[rep(.5,5),rep(.6,5),rep(.7,7)]})])expect(firstTwo(bad,3)).toBeNull();
  expect(firstTwo(linked(),4)).toBeNull();expect(firstTwo(linked(),null)).toBeNull();
  expect(linkedSets([linked(),linked([.4,.5],{id:'old',link:{...link,loadKg:90}}),set('legacy','08:00',[.5,.6]),linked([.4,.5],{id:'other',link:{...link,exerciseId:'other'}})],target)).toHaveLength(1);
 });
 it('rejects missing, reversed and nonpositive timing even when three speeds look valid',()=>{
  const good=linked();
  for(const bad of [{...good,endedAt:undefined},{...good,startedAt:NaN},{...good,endedAt:good.startedAt},{...good,reps:[rep(.42,-.5),rep(.52,6),rep(.8,7)]},{...good,reps:[rep(.42,0),rep(.52,6),rep(.8,7)]},{...good,reps:[rep(.42,5),rep(.52,6),rep(.8,100)]}]){
   expect(validWristRepTimeline(bad)).toBe(false);
   expect(firstTwo(bad,3)).toBeNull();
  }
  expect(firstTwo(good,3)).toBeCloseTo(.47);
 });
 it('preserves the normal linked-set log and hides malformed individual and mean speeds',async()=>{
  const bad=linked([.42,.52,.8],{reps:[rep(.42,-.5),rep(.52,6),rep(.8,7)]});
  const bridge={status:vi.fn(async()=>snapshot([bad]))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none} logged loggedReps={3}/>);
  expect(await screen.findByText(/Invalid motion timing or rep data/)).toBeTruthy();
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
  expect(screen.queryByText(/Each rep:|0\.42|0\.52|0\.80/)).toBeNull();
 });
 it('withholds provisional speed for malformed rep timing without stopping a valid capture',async()=>{
  const bad=linked([.42,.52],{complete:false,reps:[rep(.42,0),rep(.52,6)]});
  const bridge={status:vi.fn(async()=>snapshot([],link,[bad]))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none}/>);
  const readout=await screen.findByTestId('watch-live-reps');
  expect(readout).toHaveTextContent(/Invalid motion timing or rep data/);
  expect(readout).not.toHaveTextContent(/m\/s/);
  expect(screen.getByText('CANCEL LINKED SET')).toBeTruthy();
 });
 it('automatically shows a matching first-two estimate after the normal set log, without copying or changing weight',async()=>{
  const bridge={status:vi.fn(async()=>snapshot([linked()]))};
  const props={...target,workoutPhase:'started',bridge,storage:none};
  const {rerender}=render(<WatchSpeed {...props}/>);
  await screen.findByText(/Log the actual reps and weight normally/);
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
  rerender(<WatchSpeed {...props} logged loggedReps={3}/>);
  expect(await screen.findByTestId('watch-first-two')).toHaveTextContent('0.47 m/s');
  expect(screen.getByTestId('watch-first-two')).toHaveTextContent('3 detected / 3 logged');
  expect(screen.getByTestId('watch-set')).not.toHaveTextContent('0.66 m/s');
  expect(screen.queryByText(/USE .* SET 1/)).toBeNull();
  rerender(<WatchSpeed {...props} logged loggedReps={4}/>);
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
  expect(captureVelocity({newCapture:true,source:'app',lift:'squat',day,kg:100})).toMatchObject({source:'app',quality:'unverified'});
  expect(adjustLoad(100,diagnosticVelocityVerdict('0.47',.4))).toBe(100);
 });
 it('does not label the fastest-two number as the result of a saved linked set',()=>{
  render(<SetLine set={linked()} n={1} name/>);
  expect(screen.getByTestId('watch-set')).toHaveTextContent('Squat · Set 1');
  expect(screen.getByTestId('watch-set')).not.toHaveTextContent('0.66 m/s');
  expect(screen.getByText(/First-two estimate is checked against the exact lift log/)).toBeTruthy();
 });
 it('distinguishes zero confirmed reps from no motion samples',()=>{
  const unmeasured={...set('empty','08:00',[]),motionEvidence:{sampleCount:0,movingSamples:0,peakAcceleration:0}};
  const moved={...set('moved','08:00',[]),motionEvidence:{sampleCount:300,movingSamples:100,peakAcceleration:4}};
  const {rerender}=render(<SetLine set={unmeasured} n={1}/>);
  expect(screen.getByTestId('watch-set')).toHaveTextContent('no motion samples received');
  rerender(<SetLine set={moved} n={1}/>);
  expect(screen.getByTestId('watch-set')).toHaveTextContent('movement captured; no reps confirmed');
  expect(screen.queryByText(/Each rep:|m\/s/)).toBeNull();
 });
 it('labels older unlinked fastest-two readings separately',()=>{
  render(<SetLine set={set('legacy','08:00',[.42,.52,.8])} n={1} name/>);
  expect(screen.getByTestId('watch-set')).toHaveTextContent('0.66 m/s, two fastest (legacy test)');
 });
 it('requests an exact set even with Watch HR active and shows provisional live reps, with explicit cancellation',async()=>{
  let state=snapshot([],null);const bridge={status:vi.fn(async()=>state),requestBarSet:vi.fn(async()=>state=snapshot([],link,[linked([.42,.52],{complete:false})])),cancelBarSet:vi.fn(async()=>state=snapshot([],null))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none}/>);
  fireEvent.click(await screen.findByText('CONFIRM 100 KG · START WATCH SET 1'));
  await waitFor(()=>expect(bridge.requestBarSet).toHaveBeenCalledExactlyOnceWith({sessionId:'x',...target}));
  expect(await screen.findByTestId('watch-live-reps')).toHaveTextContent('2 detected so far');
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
  fireEvent.click(screen.getByText('CANCEL LINKED SET'));
  await waitFor(()=>expect(bridge.cancelBarSet).toHaveBeenCalledExactlyOnceWith({sessionId:'x',requestId:'request1'}));
 });
 it('withholds all provisional speeds after a known 120ms source gap, including before final confirmation',async()=>{
  const e={sampleCount:1100,movingSamples:300,peakAcceleration:4,sourceGapCount:1,anchorLossCount:0};
  const gapped=linked([.42,.52],{complete:false,motionEvidence:e});
  expect(firstTwo({...gapped,complete:true},2)).toBeNull();
  const bridge={status:vi.fn(async()=>snapshot([],link,[gapped]))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none}/>);
  const live=await screen.findByTestId('watch-live-reps');
  expect(live).toHaveTextContent(/Motion data incomplete/);
  expect(live).not.toHaveTextContent(/m\/s|0\.42|0\.52|0\.47/);
 });
 it('retains provisional estimates for an in-progress zero-gap control without claiming final validation',async()=>{
  const e={sampleCount:1100,movingSamples:300,peakAcceleration:4,sourceGapCount:0,anchorLossCount:0};
  const bridge={status:vi.fn(async()=>snapshot([],link,[linked([.42,.52],{complete:false,motionEvidence:e})]))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none}/>);
  const live=await screen.findByTestId('watch-live-reps');
  expect(live).toHaveTextContent('first-two detected mean 0.47 m/s (not recorded yet)');
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
 });
 it('does not show a mean for mismatching load, workout, lift, set or multiple matching measurements',async()=>{
  const bridge={status:vi.fn(async()=>snapshot([linked(),linked([.5,.6,.7],{id:'duplicate'})]))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none} logged loggedReps={3}/>);
  await screen.findByText(/Several readings match this set/);
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
  for(const patch of [{exerciseId:'bench'},{setIndex:1},{loadKg:90},{workoutId:'wrong'}])expect(linkedSets([linked()],{...target,...patch})).toHaveLength(0);
 });
 it('will neither reuse a different workout capture nor request a set with an unknown load',async()=>{
  const bridge={status:async()=>({reachable:true,capture:{workoutId:'other',active:true,sessionId:'x'}})};
  await expect(requestLinkedWatchSet({bridge,storage:none,target,workoutPhase:'started'})).rejects.toThrow('other Watch capture');
  await expect(requestLinkedWatchSet({bridge,storage:none,target:{...target,loadKg:null},workoutPhase:'started'})).rejects.toThrow('confirm the set load');
 });
 it('saves only sound sets, always as unverified',()=>{
  const raw={active:false,sourceKind:'apple-watch',sessionId:'x:bar',profileGeneration:null,startedAt:at('07:00'),reason:'ended-by-athlete',barSets:[set('a','08:00',[.5])]};
  expect(normalizeBarSpeedReading(raw)).toMatchObject({kind:'bar-speed',quality:'unverified',displayOnly:true});
  expect(normalizeBarSpeedReading({...raw,workoutId:target.workoutId,barSets:[linked()]}).barSets[0]).toMatchObject({link,complete:true,verified:false});
  expect(()=>normalizeBarSpeedReading({...raw,workoutId:'wrong',barSets:[linked()]})).toThrow();

  for(const bad of [{verified:true},{lift:'curl'},{lost:-1},{endedAt:1},{reps:[{...rep(.5),peakMps:.1}]},{reps:[{...rep(.5),meanMps:NaN}]}])expect(()=>normalizeBarSpeedReading({...raw,barSets:[{...raw.barSets[0],...bad}]})).toThrow();
  expect(()=>normalizeBarSpeedReading({...raw,barSets:[raw.barSets[0],raw.barSets[0]]})).toThrow();expect(()=>normalizeBarSpeedReading({...raw,active:true})).toThrow();
 });
 it('retains incomplete source status after saving and reopening a linked set',()=>{
  const e={sampleCount:1200,movingSamples:300,peakAcceleration:4,sourceComplete:false,sourceGapCount:1,anchorLossCount:0};
  const readings={active:false,sourceKind:'apple-watch',sessionId:'x:bar',profileGeneration:null,workoutId:target.workoutId,startedAt:at('07:00'),reason:'ended-by-athlete',barSets:[linked([.42,.52,.8],{motionEvidence:{...e,rawSamples:[1,2,3]}})]};
  expect(firstTwo(readings.barSets[0],3)).toBeNull();
  const record=normalizeBarSpeedReading(readings),saved=decodeSensorDiary(JSON.stringify({version:1,generation:null,records:[record]})).records[0];
  expect(saved.barSets[0].motionEvidence).toEqual(e);
  expect(firstTwo(saved.barSets[0],3)).toBeNull();
  const good=normalizeBarSpeedReading({...readings,barSets:[linked([.42,.52,.8],{motionEvidence:{...e,sourceComplete:true,sourceGapCount:0}})]});
  expect(firstTwo(good.barSets[0],3)).toBeCloseTo(.47);
  for(const broken of [{...e,sourceComplete:true},{...e,sampleCount:1},{...e,sourceComplete:'false'},{...e,sourceGapCount:-1}]){
   expect(()=>normalizeBarSpeedReading({...readings,barSets:[linked([.42,.52,.8],{motionEvidence:broken})]})).toThrow();
  }
  // An older record remains readable. No sensor validation or load advice is created.
  expect(normalizeBarSpeedReading({...readings,barSets:[linked()]}).barSets[0].motionEvidence).toBeUndefined();
 });
 it('shows an incomplete linked signal instead of numeric speeds',async()=>{
  const e={sampleCount:1100,movingSamples:300,peakAcceleration:4,sourceComplete:false,sourceGapCount:1,anchorLossCount:0};
  const bridge={status:vi.fn(async()=>snapshot([linked([.42,.52,.8],{motionEvidence:e})]))};
  render(<WatchSpeed {...target} workoutPhase="started" bridge={bridge} storage={none} logged loggedReps={3}/>);
  expect(await screen.findByText(/Motion data incomplete/)).toBeInTheDocument();
  expect(screen.queryByTestId('watch-first-two')).toBeNull();
  expect(screen.queryByText(/Each rep:/)).toBeNull();
 });
 it('lets the strap record beside bar speed, never beside Watch heart rate',async()=>{
  const with_=capture=>({status:async()=>({capture})});
  await expect(prepareWatchForStrap(with_({mode:'wrist-motion',active:true}))).resolves.toBeUndefined();await expect(prepareWatchForStrap(with_(null))).resolves.toBeUndefined();
  await expect(prepareWatchForStrap(with_({mode:'heart-rate',active:true}))).rejects.toThrow('Watch capture first');
 });
});
