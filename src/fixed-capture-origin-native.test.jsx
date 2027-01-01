import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
const fixture=vi.hoisted(()=>({capture:null,strap:{status:vi.fn(async()=>({phase:'idle',workoutProof:null}))},watch:{status:vi.fn(),sealSession:vi.fn(),discardSession:vi.fn(),beginSession:vi.fn()}}));
vi.mock('@capacitor/core',async original=>{const actual=await original();return {...actual,Capacitor:{...actual.Capacitor,isNativePlatform:()=>true,getPlatform:()=>'ios'},registerPlugin:(name,opts)=>({FighterHeartRate:fixture.strap,FighterWatch:fixture.watch}[name]||actual.registerPlugin(name,opts))};});
vi.mock('./native-timekeeper.js',()=>({queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>{})}));
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {SENSOR_DIARY_KEY,readSensorDiary} from './performance-lab/sensor-diary.js';
import {clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
import {observedFixedStart,correctFixedDisplayStart} from './fixed-session-clock.js';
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
describe('dated fixed-start provenance',()=>{
 it('keeps observed epoch distinct, and never promotes a manual-only, wrong-date or invalid record',()=>{
  const original={at:'03:30',ts:start,d:day},corrected=correctFixedDisplayStart(original,'04:00',day);
  expect(corrected).toEqual({at:'04:00',manual:true,d:day,observedTs:start});
  expect(observedFixedStart(correctFixedDisplayStart(corrected,'04:15',day),day)).toBe(start);
  for(const stamp of [{at:'04:00',d:day,manual:true},{ts:start,manual:true,d:day},{ts:start,d:'2027-02-15'},{ts:start-86400000,d:day},{ts:String(start),d:day},{ts:start,d:day,manual:'false'},{observedTs:start-86400000,manual:true,d:day}])expect(observedFixedStart(stamp,day)).toBeNull();
 });
 it('real fixed summary after correction/relaunch supplies genuine bounds to its first delayed complete Watch receipt',async()=>{
  vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(end+60000);clearAutoWorkoutMemory();
  fixture.watch.status.mockImplementation(async()=>({reachable:true,capture:fixture.capture}));
  fixture.watch.sealSession.mockImplementation(async()=>({capture:{...fixture.capture,sealed:true}}));
  fixture.watch.discardSession.mockImplementation(async()=>{fixture.capture=null;return {capture:null};});
  const disk=state({at:'03:30',ts:start,d:day});
  await summary();
  fireEvent.click(screen.getByRole('button',{name:'Correct actual start time'}));
  fireEvent.change(screen.getByLabelText('Actual session start'),{target:{value:'04:00'}});
  fireEvent.click(screen.getByRole('button',{name:'Save time'}));
  await waitFor(()=>expect(JSON.parse(disk['o8s-log'])[dk+'-actual-start']).toMatchObject({at:'04:00',manual:true,d:day,observedTs:start}));
  cleanup();clearAutoWorkoutMemory();
  fixture.capture={sourceKind:'apple-watch',mode:'heart-rate',timingBasis:'watch-measured',sessionId:'delayed-synthetic',workoutId,profileGeneration:'invented-generation',active:false,transferComplete:true,transferAcknowledged:true,sealed:true,startedAt:start+5000,elapsedMs:end-start-5000,reason:'ended-by-athlete',invalidCount:0,interruptions:0,observedCount:2,trace:[{offsetMs:1000,bpm:100,segment:0},{offsetMs:2000,bpm:101,segment:0}]};
  await summary();
  await waitFor(async()=>expect((await readSensorDiary(window.storage)).records).toHaveLength(1),{timeout:7000});
  expect((await readSensorDiary(window.storage)).records[0]).toMatchObject({workoutId,sessionId:'delayed-synthetic',workoutStartMs:start,workoutEndMs:end,sourceKind:'apple-watch',transferComplete:true});
  expect(fixture.watch.sealSession).toHaveBeenCalledWith({sessionId:'delayed-synthetic',requireTransferComplete:true});
  expect(fixture.watch.discardSession).toHaveBeenCalledWith({sessionId:'delayed-synthetic'});
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
  expect(screen.getByTestId('sum-time')).toHaveTextContent(/Manual start time/);
 });
});

describe('fixed workout capture start provenance',()=>{
 const prepare=()=>{
  vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(start+60000);clearAutoWorkoutMemory();
  fixture.watch.status.mockImplementation(async()=>({reachable:true,capture:fixture.capture,fitnessAvailable:true}));
  fixture.watch.beginSession.mockImplementation(async({mode,workoutId,profileGeneration})=>{
   fixture.capture={mode,workoutId,profileGeneration,sessionId:'fresh-invented',active:true,startedAt:Date.now(),elapsedMs:0,trace:[]};
   return {capture:fixture.capture};
  });
 };
 const open=async(stamp)=>{
  const disk=state(stamp),log=JSON.parse(disk['o8s-log']);
  delete log[dk+'-wkend'];if(!stamp)delete log[dk+'-actual-start'];
  disk['o8s-log']=JSON.stringify(log);
  // Rehydrate the same mutable disk without relying on initial storage cache.
  window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
  render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
  fireEvent.click(document.querySelector('[data-tile="GYM"]'));
  return disk;
 };
 it('a restored same-day start alone must not create a new capture',async()=>{
  prepare();
  await open({at:'03:30',ts:start,d:day});
  await new Promise(r=>setTimeout(r,1800));
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
 });
 it('an actual freshly pressed start can automatically create its one linked Watch capture',async()=>{
  prepare();const disk=await open(null);
  expect(fixture.watch.beginSession).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId('hero-go'));
  await waitFor(()=>expect(JSON.parse(disk['o8s-log'])[dk+'-actual-start']).toMatchObject({d:day,ts:start+60000}));
  await waitFor(()=>expect(fixture.watch.beginSession).toHaveBeenCalledWith(expect.objectContaining({mode:'heart-rate',workoutId})),{timeout:4000});
 });
});
