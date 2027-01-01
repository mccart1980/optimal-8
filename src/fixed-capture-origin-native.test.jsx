import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,act} from '@testing-library/react';
const fixture=vi.hoisted(()=>({capture:null,strap:{status:vi.fn(async()=>({phase:'idle',workoutProof:null})),startWorkoutCapture:vi.fn(async()=>({phase:'connected'})),scan:vi.fn(async()=>({phase:'scanning'})),releaseDiagnostic:vi.fn(async()=>({phase:'idle'}))},watch:{status:vi.fn(),sealSession:vi.fn(),discardSession:vi.fn(),beginSession:vi.fn()}}));
vi.mock('@capacitor/core',async original=>{const actual=await original();return {...actual,Capacitor:{...actual.Capacitor,isNativePlatform:()=>true,getPlatform:()=>'ios'},registerPlugin:(name,opts)=>({FighterHeartRate:fixture.strap,FighterWatch:fixture.watch}[name]||actual.registerPlugin(name,opts))};});
vi.mock('./native-timekeeper.js',()=>({queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>{})}));
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {SENSOR_DIARY_KEY,readSensorDiary} from './performance-lab/sensor-diary.js';
import {clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
const savedStorage=window.storage,day='2027-02-16',dk='mSw7-tue',start=new Date(2027,1,16,3,30).getTime(),end=new Date(2027,1,16,5,32).getTime(),workoutId='fixed:'+day+':'+dk;
afterEach(()=>{cleanup();window.storage=savedStorage;vi.unstubAllEnvs();vi.useRealTimers();clearAutoWorkoutMemory();fixture.capture=null;vi.clearAllMocks();});
function state(stamp){
 const G={booked:false,classic:false,spp:true,fitness:'moderate',rounds:6,mins:3,rest:60,weighIn:'before',emphasis:'none'};
 const st={welcome:false,ageGiven:35,v12:true,v16:true,start:'2027-01-04',sound:false,season:G,plans:[{from:'2027-01-04',made:'2027-01-01',inputs:G}],measurementMode:'monitor'};
 const disk={'o8s-settings':JSON.stringify(st),'o8s-migrated':'true','o8s-log':JSON.stringify({[dk+'-actual-start']:stamp,[dk+'-check']:{a:['n','n','n','n','n']},[dk+'-wkend']:{at:'05:32',ts:end}}),'o8s-ready':JSON.stringify({[dk]:'G'}),[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'none',workout:'apple-watch',autoWorkout:true}),[SENSOR_DIARY_KEY]:JSON.stringify({version:1,generation:'invented-generation',records:[]})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
 return disk;
}
async function summary(){
 render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(document.querySelector('[data-tile="GYM"]'));fireEvent.click(screen.getByTestId('hero-go'));
 await screen.findByTestId('summary-title');
}
describe('fixed workout capture start provenance',()=>{
 const prepare=()=>{
  fixture.strap.status.mockImplementation(async()=>({phase:'idle',workoutProof:null}));
  vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(start+60000);clearAutoWorkoutMemory();
  fixture.watch.status.mockImplementation(async()=>({reachable:true,capture:fixture.capture,fitnessAvailable:true}));
  fixture.watch.beginSession.mockImplementation(async({mode,workoutId,profileGeneration})=>{
   fixture.capture={mode,workoutId,profileGeneration,sessionId:'fresh-invented',active:true,startedAt:Date.now(),elapsedMs:0,trace:[]};
   return {capture:fixture.capture};
  });
 };
 const open=async(stamp,{source='apple-watch',failWrite=false}={})=>{
  const disk=state(stamp),log=JSON.parse(disk['o8s-log']);
  delete log[dk+'-wkend'];if(!stamp)delete log[dk+'-actual-start'];
  disk['o8s-log']=JSON.stringify(log);
  disk[SENSOR_SOURCE_PREFERENCE_KEY]=JSON.stringify({morning:'none',workout:source,autoWorkout:true});
  // Rehydrate the same mutable disk without relying on initial storage cache.
  window.storage=createNativeStorage({async write({values={},remove=[]}){if(failWrite&&values['o8s-log']&&JSON.parse(values['o8s-log'])[dk+'-actual-start'])throw Error('invented failed workout start write');Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
  render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
  fireEvent.click(document.querySelector('[data-tile="GYM"]'));
  return disk;
 };
 it('a restored same-day start alone must not create a new capture',async()=>{
  prepare();
  await open({at:'03:30',ts:start,d:day});
  await act(async()=>{await new Promise(r=>setTimeout(r,1800));});
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
 });
 it('an actual freshly pressed start can automatically create its one linked Watch capture',async()=>{
  prepare();const disk=await open(null);
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId('hero-go'));
  await waitFor(()=>expect(JSON.parse(disk['o8s-log'])[dk+'-actual-start']).toMatchObject({d:day,ts:start+60000}));
  await waitFor(()=>expect(fixture.watch.beginSession).toHaveBeenCalledWith(expect.objectContaining({mode:'heart-rate',workoutId})),{timeout:4000});
 });

 it('restored connected H10 does not launch a new capture or remembered scan',async()=>{
  prepare();fixture.strap.status.mockImplementation(async()=>({phase:'connected',workoutProof:null,rememberedWorkoutDevice:true}));
  await open({at:'03:30',ts:start,d:day},{source:'chest-strap'});
  await act(async()=>{await new Promise(r=>setTimeout(r,1800));});
  expect(fixture.strap.startWorkoutCapture).not.toHaveBeenCalled();
  expect(fixture.strap.scan).not.toHaveBeenCalled();
 });
 it('a freshly pressed start whose local log write fails never opens a sensor capture',async()=>{
  prepare();await open(null,{failWrite:true});
  fireEvent.click(screen.getByTestId('hero-go'));
  await act(async()=>{await new Promise(r=>setTimeout(r,1800));});
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
 });

 it('a freshly persisted start also launches exactly one H10 capture',async()=>{
  prepare();fixture.strap.status.mockImplementation(async()=>({phase:'connected',workoutProof:null,rememberedWorkoutDevice:true}));
  await open(null,{source:'chest-strap'});
  expect(fixture.strap.startWorkoutCapture).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId('hero-go'));
  await waitFor(()=>expect(fixture.strap.startWorkoutCapture).toHaveBeenCalledWith(expect.objectContaining({workoutId,profileGeneration:'invented-generation'})),{timeout:4000});
  expect(fixture.strap.startWorkoutCapture).toHaveBeenCalledTimes(1);
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
 });
});
