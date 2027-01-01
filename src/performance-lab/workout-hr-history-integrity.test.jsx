import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup,waitFor} from '@testing-library/react';
vi.mock('../charts.jsx',async original=>({...await original(),Trend:({data})=><div data-testid="history-trend">{JSON.stringify(data)}</div>}));
import {SensorDiaryHistory} from './sensor-diary-ui.jsx';
import {normalizeWorkoutReading,normalizeMorningReading,SENSOR_DIARY_KEY} from './sensor-diary.js';
import {createNativeStorage} from '../native-storage.js';
import {MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL} from './guided-strap-capture.js';
const base=1_800_000_000_000;
const rec=(i,{bpm=120,window='actual',source='chest-strap',workoutId='workout-'+i}={})=>{
 const startedAt=base+i*100000;
 const trace=Array.from({length:21},(_,n)=>({offsetMs:n*1000,bpm:n<10?180:bpm,segment:0}));
 const bounds=window==='actual'?{workoutStartMs:startedAt+10000,workoutEndMs:startedAt+20000}:window==='mostly-missing'?{workoutStartMs:startedAt+19000,workoutEndMs:startedAt+39000}:{};
 return normalizeWorkoutReading({active:false,sourceKind:source,sessionId:'synthetic-'+i,workoutId,profileGeneration:null,startedAt,elapsedMs:20000,reason:'ended-by-athlete',invalidCount:0,interruptions:0,observedCount:trace.length,trace,timingBasis:source==='apple-watch'?'watch-measured':'receipt-monotonic',...bounds});
};
const storage=records=>createNativeStorage({write:vi.fn(async()=>{})},{[SENSOR_DIARY_KEY]:JSON.stringify({version:1,generation:null,records})});
const trends=()=>screen.queryAllByTestId('history-trend').map(e=>JSON.parse(e.textContent).map(row=>row[1]));
afterEach(cleanup);
describe('saved workout HR history uses exact session window, not capture outside it',()=>{
 it('chart average and highest match observed samples inside the saved workout window only',async()=>{
  render(<SensorDiaryHistory storage={storage([rec(1,{bpm:120}),rec(2,{bpm:130})])}/>);
  await waitFor(()=>expect(screen.getAllByTestId('history-trend')).toHaveLength(2));
  expect(trends()).toEqual([[120,130],[120,130]]);
  expect(screen.getByText(/Observed peak 120 bpm · sampled mean 120 bpm/)).toBeTruthy();
  expect(screen.getByText(/Observed peak 130 bpm · sampled mean 130 bpm/)).toBeTruthy();
 });
 it('does not mistake high capture-wide coverage for enough actual workout coverage',async()=>{
  render(<SensorDiaryHistory storage={storage([rec(1),rec(2,{window:'mostly-missing'})])}/>);
  await waitFor(()=>expect(screen.queryByText('No private sensor readings saved.')).toBeNull());
  expect(trends()).toEqual([]);
  expect(screen.getByText(/Partial \/ interrupted capture · 5% sampled/)).toBeTruthy();
 });
 it('does not mix recording-only legacy durations into full workout trend',async()=>{
  render(<SensorDiaryHistory storage={storage([rec(1),rec(2,{window:'unknown'})])}/>);
  await waitFor(()=>expect(screen.queryByText('No private sensor readings saved.')).toBeNull());
  expect(trends()).toEqual([]);
  expect(screen.getByText(/Recording only; workout length unavailable/i)).toBeTruthy();
 });
 it('does not choose one of two legacy HR owners for the same workout trend',async()=>{
  render(<SensorDiaryHistory storage={storage([rec(1,{workoutId:'same'}),rec(2,{source:'apple-watch',workoutId:'same'}),rec(3)])}/>);
  await waitFor(()=>expect(screen.queryByText('No private sensor readings saved.')).toBeNull());
  expect(trends()).toEqual([]);
 });
});
const morning=(i,protocol,rmssd)=>{
 const seconds=protocol===MORNING_QUICK_PROTOCOL?120:300;
 return normalizeMorningReading({phase:'captured',quality:'unvalidated',sessionId:'morning-test-'+i,profileGeneration:null,startedAt:base+i*1000000,protocol,recordElapsedMs:seconds*1000,observedMs:seconds*1000,intervalCount:seconds,rrRmssdMs:rmssd,restingBpm:60,contactReported:true});
};
it('private morning charts separate 2-minute and 5-minute RMSSD/RHR, and label actual duration',async()=>{
 const arr=[morning(1,MORNING_REFERENCE_PROTOCOL,41),morning(2,MORNING_REFERENCE_PROTOCOL,42),morning(3,MORNING_QUICK_PROTOCOL,31),morning(4,MORNING_QUICK_PROTOCOL,32)];
 render(<SensorDiaryHistory storage={storage(arr)}/>);
 await waitFor(()=>expect(screen.getAllByTestId('history-trend')).toHaveLength(4));
 expect(trends()).toEqual(expect.arrayContaining([[41,42],[31,32]]));
 expect(screen.getAllByText(/Two-minute observed intervals/)).toHaveLength(2);
 expect(screen.getAllByText(/Five-minute observed intervals/)).toHaveLength(2);
});

it('never combines a single external workout bound with a recording bound, and persisted exact bounds win',async()=>{
 const {workoutHeartRateWindow}=await import('../workout-hr-history.js');
 const legacy=rec(1,{window:'unknown'}),stored=rec(2);
 expect(workoutHeartRateWindow(legacy,legacy.startedAt+1000,null)).toEqual({startMs:legacy.startedAt,endMs:legacy.startedAt+legacy.elapsedMs,wholeWorkout:false});
 expect(workoutHeartRateWindow(stored,stored.startedAt,stored.startedAt+1000)).toEqual({startMs:stored.workoutStartMs,endMs:stored.workoutEndMs,wholeWorkout:true});
});
it('optional high-HR time uses direct adjacent samples inside exact bounds, never outside or an unobserved crossing',async()=>{
 const {observedHighTimeForWindow}=await import('../workout-hr-history.js');
 const r={sourceKind:'chest-strap',startedAt:100000,confirmedMaxBpm:180,trace:[{offsetMs:0,bpm:190,segment:0},{offsetMs:1000,bpm:190,segment:0},{offsetMs:2000,bpm:150,segment:0},{offsetMs:3000,bpm:164,segment:0},{offsetMs:4000,bpm:168,segment:0},{offsetMs:5000,bpm:170,segment:1}]};
 expect(observedHighTimeForWindow(r,102000,105000)).toBe(1000);
 expect(observedHighTimeForWindow(r,110000,120000)).toBeNull();
});
