import React from 'react';
import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,act,waitFor,cleanup,within} from '@testing-library/react';
import {healthMorningPair,applyMorningPair,strapMorningPair,manualMorningField,clearMorningSensorFields,morningSensorSeries} from './native-morning-observation.js';
import {morningFlag,baseline,rolling7} from './metrics.js';
import {parseFighterBackup} from './backup-check.js';
import {localPerformanceSummary} from './coach-performance-share.js';
import {NativeMorningApplePanel} from './native-morning-check.jsx';
import {NativeSensorSourceHub} from './native-sensor-source-hub.jsx';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
const date='2027-01-04',now=new Date(2027,0,4,6).getTime(),readings={restingHeartRate:{value:56,measuredAt:now-120000},hrv:{value:38,measuredAt:now-60000}};
describe('morning observations: same-day review, source and quality',()=>{
 it('labels and retains confirmed SDNN separately from uncorrected RR RMSSD, no trace or identifiers',()=>{
  const pair=healthMorningPair(readings,date,now);
  const a=applyMorningPair({kg:'80'},pair,date,now);
  expect(a).toMatchObject({kg:'80',rhr:'56',hrv:'38',nativeMorning:{hrv:{source:'apple-health',metric:'SDNN',quality:'unvalidated-display-only'}}});
  const strap=strapMorningPair({phase:'captured',quality:'unvalidated',sessionId:'private-fixture',profileGeneration:null,startedAt:now-360000,measuredAt:now,recordElapsedMs:300000,observedMs:300000,intervalCount:300,rrRmssdMs:22,restingBpm:60,contactReported:true,deviceId:'private-id',rrMs:[1000]},date,now);
  const b=applyMorningPair(a,strap,date,now);expect(b.nativeMorning.hrv.metric).toBe('uncorrected-RR-RMSSD');
  expect(JSON.stringify(b)).not.toMatch(/private-fixture|private-id|rrMs|intervalCount/);
  expect(()=>applyMorningPair(b,{...strap,metadata:{...strap.metadata,hrv:pair.metadata.hrv}},date,now)).toThrow();
 });
 it('records short scan duration honestly, preserves legacy reference and rejects shortened reference captures',()=>{
  const raw={phase:'captured',quality:'unvalidated',sessionId:'test',profileGeneration:null,startedAt:now-180000,measuredAt:now,recordElapsedMs:120000,observedMs:120000,intervalCount:120,rrRmssdMs:25,restingBpm:60,contactReported:true};
  expect(()=>strapMorningPair(raw,date,now)).toThrow();
  const pair=strapMorningPair({...raw,protocol:'resting-two-minute-uncorrected-rr-v1'},date,now);
  const rec=applyMorningPair({},pair,date,now);
  const stale={rhr:'59',hrv:'22',nativeMorning:{rhr:{...rec.nativeMorning.rhr,protocol:undefined},hrv:{...rec.nativeMorning.hrv,protocol:undefined}}};
  expect(morningSensorSeries({'2027-01-03':stale,[date]:rec})).toHaveLength(2);
  // A genuine previous-day legacy record has that day's timestamps.
  // Preserve its separate reference protocol without treating today's value as yesterday's.
  const legacy={...stale,nativeMorning:Object.fromEntries(Object.entries(stale.nativeMorning).map(([k,v])=>[k,{...v,measuredAt:now-86400000,confirmedAt:now-86400000}]))};
  expect(morningSensorSeries({'2027-01-03':legacy,[date]:rec})).toHaveLength(4);
  expect(rec.nativeMorning.hrv.protocol).toBe('resting-two-minute-uncorrected-rr-v1');
  const backup=parseFighterBackup(JSON.stringify({st:{},done:{},log:{},morning:{[date]:rec}}));
  expect(backup.morning[date]).toEqual(rec);expect(morningFlag(rec,backup.morning,{},date)).toMatchObject({rhr:null,hrv:null,level:''});
  expect(()=>strapMorningPair({...raw,protocol:'resting-two-minute-uncorrected-rr-v1',recordElapsedMs:119000},date,now)).toThrow();
 });
 it('rejects missing, stale, future, mismatched and manually entered values before import',()=>{
  for(const x of [{...readings,hrv:null},{...readings,hrv:{value:38,measuredAt:now-86400000}},{...readings,hrv:{value:38,measuredAt:now+1000}}])expect(()=>healthMorningPair(x,date,now)).toThrow();
  const pair=healthMorningPair(readings,date,now);
  expect(()=>applyMorningPair({rhr:'70'},pair,date,now)).toThrow(/Clear the existing manual/);
  expect(()=>applyMorningPair({},pair,'2027-01-05',now+86400000)).toThrow();
 });
 it('does not change readiness or mix source-derived values into the existing manual baseline and rolling averages',()=>{
  const prior={'2027-01-02':{rhr:'50',hrv:'70'}};
  const bad=healthMorningPair({restingHeartRate:{value:100,measuredAt:now},hrv:{value:5,measuredAt:now}},date,now);
  const imported=applyMorningPair({},bad,date,now);
  const records={...prior,[date]:imported};
  expect(morningFlag(imported,records,{},date)).toMatchObject({rhr:null,hrv:null,rhrUp:false,hrvDown:false,level:''});
  expect(baseline(records,{})).toMatchObject({rhr:50,hrv:70});expect(rolling7(records,'hrv','2027-01-05').avg).toBe(70);
  expect(manualMorningField(imported,'rhr','100.0')).toBe(imported);expect(manualMorningField(imported,'rhr','56')).toBe(imported);expect(manualMorningField(imported,'rhr','')).toBe(imported);
  const cleared=clearMorningSensorFields({...imported,kg:'80'});expect(cleared).toEqual({kg:'80',rhr:'',hrv:''});const manual=manualMorningField(cleared,'rhr','56');expect(manual.rhr).toBe('56');expect(manual.nativeMorning).toBeUndefined();
 });
});
describe('backup round trip of reviewed summary only',()=>{
 it('preserves the source and display-only safety tag through the existing Fighter snapshot parser',()=>{
  const rec=applyMorningPair({},healthMorningPair(readings,date,now),date,now);
  const backup=parseFighterBackup(JSON.stringify({st:{},done:{},log:{},morning:{[date]:rec}}));
  expect(backup.morning[date]).toEqual(rec);expect(morningFlag(backup.morning[date],backup.morning,{},date)).toMatchObject({rhr:null,hrv:null,level:''});
  expect(JSON.stringify(backup)).not.toMatch(/deviceId|sessionId|rrTicks|trace/);
  const workout={status:'completed',dose:{actualDose:'normal',blocks:[{id:'lift',sets:1,reps:[8,8]}]},sets:{one:{exerciseId:'lift',completed:true,index:0,weight:20,reps:8}},morning:{[date]:rec}};
  expect(localPerformanceSummary(workout,'exercise-results')).toEqual({setsDone:1,setsPlanned:1,closedStatus:'completed',results:[{exerciseId:'lift',setsDone:1,totalReps:8,maxKg:20}]});
 });
});
describe('inline Apple Health and remembered morning source',()=>{
 beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(now);});
 afterEach(()=>{cleanup();vi.useRealTimers();});
 const storage=createNativeStorage({async write(){}},{});
 it('requires a current complete Apple Health pair and explicit confirmation',async()=>{
  const health={requestRead:vi.fn(async()=>({available:true,requestCompleted:true})),latest:vi.fn(async()=>({available:true,readings}))},use=vi.fn();
  render(<NativeMorningApplePanel health={health} storage={storage} morningDate={date} onMorningReading={use}/>);
  expect(health.latest).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'START SCAN'}));
  await screen.findByText(/HRV \(SDNN\): 38 ms/);expect(use).not.toHaveBeenCalled();
  expect(health.latest).toHaveBeenCalledWith({morningOnly:true});
  fireEvent.click(screen.getByRole('button',{name:'USE THESE READINGS'}));await waitFor(()=>expect(use).toHaveBeenCalledWith(expect.objectContaining({rhr:56,hrv:38})));
 });
 it('rejects stale Health data and cancels an in-flight request without a later write',async()=>{
  let resolve;const health={requestRead:vi.fn(async()=>({available:true,requestCompleted:true})),latest:vi.fn(()=>new Promise(r=>{resolve=r}))},use=vi.fn();
  const {unmount}=render(<NativeMorningApplePanel health={health} storage={storage} morningDate={date} onMorningReading={use}/>);
  fireEvent.click(screen.getByRole('button',{name:'START SCAN'}));await waitFor(()=>expect(resolve).toBeTypeOf('function'));
  fireEvent.click(screen.getByRole('button',{name:'CANCEL MEASUREMENT'}));await act(async()=>resolve({available:true,readings}));expect(use).not.toHaveBeenCalled();expect(screen.queryByRole('button',{name:'USE THESE READINGS'})).toBeNull();unmount();
  health.latest.mockResolvedValue({available:true,readings:{...readings,hrv:{value:38,measuredAt:now-86400000}}});
  render(<NativeMorningApplePanel health={health} storage={storage} morningDate={date} onMorningReading={use}/>);
  fireEvent.click(screen.getByRole('button',{name:'START SCAN'}));await screen.findByText(/must be accessible and dated today/);expect(screen.queryByRole('button',{name:'USE THESE READINGS'})).toBeNull();
 });
 it('restores the saved strap without making the user choose a source again',async()=>{
  const disk={[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'chest-strap',workout:'apple-watch'})};
  const s=createNativeStorage({async write({values}){Object.assign(disk,values);}},disk);
  render(<NativeSensorSourceHub kind="morning" storage={s} prepareSource={vi.fn(async()=>{})} strapPanel={()=> <button>START MORNING MEASUREMENT</button>} watchPanel={()=> <div>Apple panel</div>} onMorningReading={vi.fn()} morningDate={date}/>);
  await screen.findByRole('button',{name:'START MORNING MEASUREMENT'});expect(screen.getByRole('combobox')).toHaveValue('chest-strap');expect(screen.queryByText('Apple panel')).toBeNull();
 });
 it('remembers the previously declared chest-strap equipment as the initial default, then persists it',async()=>{
  const disk={},s=createNativeStorage({async write({values}){Object.assign(disk,values);}},disk);
  render(<NativeSensorSourceHub kind="morning" storage={s} prepareSource={vi.fn(async()=>{})} strapPanel={()=> <button>START MORNING MEASUREMENT</button>} onMorningReading={vi.fn()} initialMorningSource="chest-strap" morningDate={date}/>);
  await screen.findByRole('button',{name:'START MORNING MEASUREMENT'});expect(JSON.parse(disk[SENSOR_SOURCE_PREFERENCE_KEY]).morning).toBe('chest-strap');expect(screen.getByRole('combobox')).toHaveValue('chest-strap');
 });
});
