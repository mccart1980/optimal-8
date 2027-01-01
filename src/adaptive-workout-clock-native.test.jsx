import React,{useState} from 'react';
import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
const f=vi.hoisted(()=>({auto:vi.fn(),stop:vi.fn(async()=>({stopped:true}))}));
vi.mock('./native-workout-heart-rate-ui.jsx',async original=>{const m=await original();return {...m,useAutoWorkoutHR:f.auto,WorkoutHeartRateSummary:({workoutId,startMs,endMs,blockId})=>blockId?null:<div data-testid="adaptive-hr-bounds" data-id={workoutId} data-start={startMs??''} data-end={endMs??''}/>};});
vi.mock('./native-sensor-runtime.jsx',()=>({NativeWorkoutSensors:()=>null,stopNativeSensorsForWorkout:f.stop}));
vi.mock('./workout-monitor-line.jsx',()=>({WorkoutMonitorLine:()=>null}));
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,stopAdaptiveSession} from './adaptive-ledger.js';
import {clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
const day='2027-02-01',start=new Date(2027,1,1,9,0).getTime(),end=start+600000;
const raw={id:'adaptive-invented',version:1,start:day,age:35,physiqueFocus:[],days:['mon','wed','sat'],minutes:45,priority:'balanced',experience:'experienced',equipment:['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],combat:{},combatMinutes:{}};
const base=()=>appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:day,confirmed:true});
const session=adaptiveDay(base(),day).session,id=session.id;
const gate={cleared:true,level:'G',returning:false};
const oldStorage=window.storage;let ledger;
beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(start);clearAutoWorkoutMemory();f.auto.mockClear();f.stop.mockClear();window.storage={};ledger=base();});
afterEach(()=>{cleanup();clearAutoWorkoutMemory();window.storage=oldStorage;vi.useRealTimers();});
function Harness(){const [state,setState]=useState(ledger);return <AdaptiveWorkoutPanel ledger={state} session={session} athleteGate={gate} today={day} headHold={false} onChange={async next=>{ledger=next;setState(next);}} onRest={()=>true}/>;}
const open=()=>render(<Harness/>);
function relaunch(){cleanup();clearAutoWorkoutMemory();window.storage={};f.auto.mockClear();open();}
async function stop(){fireEvent.change(screen.getByLabelText('End early and keep records'),{target:{value:'time'}});fireEvent.click(screen.getByRole('button',{name:'STOP AND KEEP PARTIAL RECORD'}));await screen.findByTestId('adaptive-hr-bounds');}
describe('adaptive native-linked workout clock provenance',()=>{
 it('persists the genuine workout start and stop, using exact same bounds after relaunch and receipt retry',async()=>{
  open();fireEvent.click(screen.getByRole('button',{name:'START WORKOUT'}));
  await waitFor(()=>expect(ledger.sessions[id]?.sensorClock).toMatchObject({version:1,startMs:start}));
  await waitFor(()=>expect(f.auto.mock.calls.some(x=>x[0]===id&&x[1]===true)).toBe(true));
  vi.setSystemTime(end);await stop();
  expect(ledger.sessions[id].sensorClock).toEqual({version:1,startMs:start,endMs:end});
  expect(validateAdaptiveLedger(JSON.parse(JSON.stringify(ledger))).sessions[id].sensorClock).toEqual({version:1,startMs:start,endMs:end});
  expect(f.stop).toHaveBeenCalledWith(id,{completed:false,startMs:start,endMs:end});
  relaunch();const row=screen.getByTestId('adaptive-hr-bounds');
  expect(row).toHaveAttribute('data-start',String(start));expect(row).toHaveAttribute('data-end',String(end));
 });
 it('a restored active workout can be reopened and stopped, but resume alone does not create a new automatic sensor session',async()=>{
  ledger=beginAdaptiveSession(ledger,day,{today:day,readiness:'G',cleared:true});ledger.sessions[id].sensorClock={version:1,startMs:start};
  vi.setSystemTime(start+60000);open();fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
  await waitFor(()=>expect(screen.queryByRole('button',{name:'RESUME WORKOUT'})).not.toBeInTheDocument());
  expect(f.auto.mock.calls.some(x=>x[0]===id&&x[1]===true)).toBe(false);
  vi.setSystemTime(end);await stop();expect(f.stop).toHaveBeenCalledWith(id,{completed:false,startMs:start,endMs:end});
 });
 it('an older closed workout without genuine clock does not invent a full workout window',()=>{
  ledger=stopAdaptiveSession(beginAdaptiveSession(ledger,day,{today:day,readiness:'G',cleared:true}),id,'time');open();
  const row=screen.getByTestId('adaptive-hr-bounds');expect(row).toHaveAttribute('data-start','');expect(row).toHaveAttribute('data-end','');
 });

 it.each([{version:1,startMs:start-86400000,endMs:end},{version:1,startMs:String(start),endMs:end},{version:1,startMs:start,endMs:start},{version:1,startMs:start,endMs:start+14400001},{version:2,startMs:start,endMs:end},{version:1,startMs:start}])('withholds invalid or incomplete saved timing %j without losing workout',clock=>{
  ledger=stopAdaptiveSession(beginAdaptiveSession(ledger,day,{today:day,readiness:'G',cleared:true}),id,'time');ledger.sessions[id].sensorClock=clock;open();
  const row=screen.getByTestId('adaptive-hr-bounds');expect(row).toHaveAttribute('data-start','');expect(row).toHaveAttribute('data-end','');expect(screen.getByText(/Ended early. Your sets are kept/)).toBeTruthy();
 });
});
