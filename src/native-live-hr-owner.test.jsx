import React from 'react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
const native=vi.hoisted(()=>({strap:{},watch:{}}));
vi.mock('@capacitor/core',async orig=>({...await orig(),Capacitor:{isNativePlatform:()=>true,getPlatform:()=>'ios'},registerPlugin:name=>name==='FighterHeartRate'?native.strap:native.watch}));
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {clearAutoWorkoutMemory,openHRBlock,finishHRBlock,liveWorkoutBlockReadout} from './native-workout-heart-rate.js';
import {WorkoutMonitorLine} from './workout-monitor-line.jsx';
import {useMonitoredWorkoutHR} from './native-workout-heart-rate-ui.jsx';
const id='linked-workout',start=100000;
const trace=[{offsetMs:1000,bpm:100,segment:0},{offsetMs:2000,bpm:120,segment:0},{offsetMs:10000,bpm:200,segment:1}];
const raw={sessionId:'strap-s',workoutId:id,profileGeneration:null,sourceKind:'chest-strap',startedAt:start,trace};
const strap={...raw,active:true,currentBpm:120};
const watch={...raw,sessionId:'watch-s',sourceKind:'apple-watch',mode:'heart-rate',active:true,lastBpm:120,lastMeasuredAt:Date.now()};
const storage=(source='none',auto=false)=>createNativeStorage({write:vi.fn(async()=>{})},{[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'none',workout:source,autoWorkout:auto})});
const sb=(capture=strap)=>({status:vi.fn(async()=>({phase:'connected',workoutProof:capture})),workoutTimerWindow:vi.fn(async()=>raw)});
const wb=(capture=watch)=>({status:vi.fn(async()=>({capture,reachable:true}))});
const timer=()=>finishHRBlock(openHRBlock({workoutId:id,blockId:'bike',label:'Bike'},start),start+5000);
beforeEach(()=>{clearAutoWorkoutMemory();native.strap={};native.watch={};});
afterEach(()=>{cleanup();vi.unstubAllEnvs();delete window.storage;});
describe('live block uses actual exact linked HR owner, not future start preference',()=>{
 it('keeps strap timer result with future automatic recording switched off',async()=>{
  timer();const s=sb(),w=wb(null);
  const r=await liveWorkoutBlockReadout(id,'bike',{storage:storage('chest-strap',false),strapBridge:s,watchBridge:w});
  expect(r).toMatchObject([{sourceKind:'chest-strap',metrics:{mean:110,peak:120,coverage:.2}}]);
  expect(s.workoutTimerWindow).toHaveBeenCalledExactlyOnceWith({workoutId:id,startMs:start,endMs:start+5000});
 });
 it('keeps Watch block from actual linked owner when future preference names strap',async()=>{
  timer();const s=sb(null),w=wb();
  const r=await liveWorkoutBlockReadout(id,'bike',{storage:storage('chest-strap',true),strapBridge:s,watchBridge:w});
  expect(r).toMatchObject([{sourceKind:'apple-watch',metrics:{mean:110,peak:120,coverage:.2}}]);
  expect(s.workoutTimerWindow).not.toHaveBeenCalled();
 });
 it('shows neither source when two exact captures match, or the opposite state is unknown',async()=>{
  timer();const s=sb(),w=wb();
  expect(await liveWorkoutBlockReadout(id,'bike',{storage:storage('chest-strap',true),strapBridge:s,watchBridge:w})).toEqual([]);
  w.status.mockRejectedValue(Error('unavailable'));
  expect(await liveWorkoutBlockReadout(id,'bike',{storage:storage('chest-strap',true),strapBridge:s,watchBridge:w})).toEqual([]);
  expect(s.workoutTimerWindow).not.toHaveBeenCalled();
 });
 it('does not use a result from a different strap receipt even with the same workout ID',async()=>{
  timer();const s=sb();s.workoutTimerWindow.mockResolvedValue({...raw,sessionId:'different'});
  expect(await liveWorkoutBlockReadout(id,'bike',{storage:storage('chest-strap',true),strapBridge:s,watchBridge:wb(null)})).toEqual([]);
 });
 it('reads no unrelated or wrist-motion capture',async()=>{
  timer();const s=sb({...strap,workoutId:'prior'}),w=wb({...watch,mode:'wrist-motion'});
  expect(await liveWorkoutBlockReadout(id,'bike',{storage:storage('apple-watch',true),strapBridge:s,watchBridge:w})).toEqual([]);
  expect(s.workoutTimerWindow).not.toHaveBeenCalled();
 });
 it('monitor line still says actual recording after future preference is turned off',async()=>{
  vi.stubEnv('MODE','native');window.storage=storage('none',false);native.strap=sb();native.watch=wb(null);
  render(<WorkoutMonitorLine active workoutId={id}/>);
  expect(await screen.findByText('Heart rate 120 bpm · recording from your strap')).toBeTruthy();
  expect(screen.getByTestId('workout-monitor')).toHaveAttribute('data-recording','1');
 });
});

function PolicyProbe({workoutId=id,live=true}){
 const monitored=useMonitoredWorkoutHR(workoutId,true,live);
 return <span>{monitored?'Sensor readout':'Manual entry available'}</span>;
}
it('monitored fixed card cannot turn back into manual entry just because future preference is off',async()=>{
 vi.stubEnv('MODE','native');window.storage=storage('none',false);native.strap=sb();native.watch=wb(null);
 render(<PolicyProbe/>);await screen.findByText('Sensor readout');
 expect(screen.queryByText('Manual entry available')).toBeNull();
});
it('preserves manual fallback only when no monitoring was chosen and neither exact source owns this workout',async()=>{
 vi.stubEnv('MODE','native');window.storage=storage('none',false);native.strap=sb(null);native.watch=wb(null);
 render(<PolicyProbe/>);expect(await screen.findByText('Manual entry available')).toBeTruthy();
});
