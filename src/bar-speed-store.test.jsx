import React,{useState} from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {BAR_SPEED_ITEMS} from './metrics.js';
import {WATCH_LIFTS,WATCH_LIFT_STOP,watchLiftOf,bestTwo,slowed,setsFor,localDay} from './bar-speed-store.js';
import {WatchSpeed} from './watch-speed-ui.jsx';
import {normalizeBarSpeedReading} from './performance-lab/sensor-diary.js';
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
 it('puts set 1 in the box only on a tap, marked as a wrist reading that changes no weight',async()=>{
  const bridge={status:vi.fn(async()=>({capture:{barSets:[set('a','08:00',[.52,.5,.41]),set('b','08:05',[.49])]}}))},onUse=vi.fn();
  function Card(){const [v,setV]=useState('');return <WatchSpeed lift="squat" day={day} value={v} bridge={bridge} storage={none} onUse={x=>{onUse(x);setV(x);}}/>;}
  render(<Card/>);const button=await screen.findByText('USE 0.51 FOR SET 1');expect(onUse).not.toHaveBeenCalled();expect(screen.getAllByTestId('watch-set')).toHaveLength(2);
  fireEvent.click(button);expect(onUse).toHaveBeenCalledExactlyOnceWith('0.51');await waitFor(()=>expect(screen.getByText('SET 1 SPEED IS IN')).toBeDisabled());
  expect(captureVelocity({newCapture:true,source:'app',lift:'squat',day,kg:100})).toMatchObject({source:'app',quality:'unverified'});
  expect(adjustLoad(100,diagnosticVelocityVerdict('0.51',.4))).toBe(100);
 });
 it('shows nothing when the Watch has read nothing for this lift',async()=>{
  const bridge={status:vi.fn(async()=>({capture:null}))};const {container}=render(<WatchSpeed lift="bench" day={day} bridge={bridge} storage={none} onUse={()=>{}}/>);
  await waitFor(()=>expect(bridge.status).toHaveBeenCalled());expect(container).toBeEmptyDOMElement();
 });
 it('saves only sound sets, always as unverified',()=>{
  const raw={active:false,sourceKind:'apple-watch',sessionId:'x:bar',profileGeneration:null,startedAt:at('07:00'),reason:'ended-by-athlete',barSets:[set('a','08:00',[.5])]};
  expect(normalizeBarSpeedReading(raw)).toMatchObject({kind:'bar-speed',quality:'unverified',displayOnly:true});
  for(const bad of [{verified:true},{lift:'curl'},{lost:-1},{endedAt:1},{reps:[{...rep(.5),peakMps:.1}]},{reps:[{...rep(.5),meanMps:NaN}]}])expect(()=>normalizeBarSpeedReading({...raw,barSets:[{...raw.barSets[0],...bad}]})).toThrow();
  expect(()=>normalizeBarSpeedReading({...raw,barSets:[raw.barSets[0],raw.barSets[0]]})).toThrow();expect(()=>normalizeBarSpeedReading({...raw,active:true})).toThrow();
 });
 it('lets the strap record beside bar speed, never beside Watch heart rate',async()=>{
  const with_=capture=>({status:async()=>({capture})});
  await expect(prepareWatchForStrap(with_({mode:'wrist-motion',active:true}))).resolves.toBeUndefined();await expect(prepareWatchForStrap(with_(null))).resolves.toBeUndefined();
  await expect(prepareWatchForStrap(with_({mode:'heart-rate',active:true}))).rejects.toThrow('Watch capture first');
 });
});
