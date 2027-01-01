import React,{useState} from 'react';
import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,within,fireEvent,waitFor,cleanup,act} from '@testing-library/react';
const f=vi.hoisted(()=>({strap: {status:vi.fn(),workoutTimerWindow:vi.fn()},watch:{status:vi.fn()},stop:vi.fn(async()=>({stopped:true}))}));
vi.mock('@capacitor/core',async original=>{const m=await original();return {...m,Capacitor:{...m.Capacitor,isNativePlatform:()=>true,getPlatform:()=>'ios'},registerPlugin:(name,opts)=>({FighterHeartRate:f.strap,FighterWatch:f.watch}[name]||m.registerPlugin(name,opts))};});
vi.mock('./native-sensor-runtime.jsx',()=>({NativeWorkoutSensors:()=>null,stopNativeSensorsForWorkout:f.stop}));
vi.mock('./workout-monitor-line.jsx',()=>({WorkoutMonitorLine:()=>null}));
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,beginAdaptiveSession} from './adaptive-ledger.js';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {SENSOR_DIARY_KEY} from './performance-lab/sensor-diary.js';
import {clearAutoWorkoutMemory,finishHRBlock} from './native-workout-heart-rate.js';
const day='2027-02-01',raw={id:'adaptive-owner-invented',version:1,start:day,age:35,physiqueFocus:[],days:['mon','wed','sat'],minutes:60,priority:'engine',experience:'experienced',equipment:['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready','bike'],combat:{},combatMinutes:{}};
const base=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:day,confirmed:true});
const session=base.plans[0].weeks[0].sessions.find(s=>s.blocks.some(b=>!b.sets&&(b.intervals||b.kind==='aerobic'||b.kind==='conditioning')));
const block=session.blocks.find(b=>!b.sets&&(b.intervals||b.kind==='aerobic'||b.kind==='conditioning')),id=session.id;
const start=new Date(session.date+'T09:00:00').getTime(),winStart=start+1000,winEnd=start+3000;
const trace=[{offsetMs:0,bpm:200,segment:0},{offsetMs:1000,bpm:100,segment:0},{offsetMs:2000,bpm:110,segment:0},{offsetMs:3000,bpm:120,segment:0},{offsetMs:4000,bpm:240,segment:0}];
const owner=kind=>({sourceKind:kind,mode:'heart-rate',active:true,startedAt:start,elapsedMs:4000,sessionId:kind+'-synthetic',workoutId:id,profileGeneration:'synthetic-generation',trace});
let disk,ledger;const saved=window.storage;
beforeEach(()=>{
 vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(start+5000);vi.clearAllMocks();clearAutoWorkoutMemory();
 f.strap.status.mockImplementation(async()=>({phase:'connected',workoutProof:null}));f.watch.status.mockImplementation(async()=>({reachable:true,capture:null}));
 disk={[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'none',workout:'none',autoWorkout:false}),[SENSOR_DIARY_KEY]:JSON.stringify({version:1,generation:'synthetic-generation',records:[]})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
 ledger=beginAdaptiveSession(base,session.date,{today:session.date,readiness:'G',cleared:true});ledger.sessions[id].sensorClock={version:1,startMs:start};
 finishHRBlock({workoutId:id,blockId:block.id,label:'Exact invented block',startMs:winStart},winEnd);
 finishHRBlock({workoutId:id,blockId:'other-block',label:'Other block not this one',startMs:start,endMs:start+1000},start+1000);
});
afterEach(()=>{cleanup();clearAutoWorkoutMemory();window.storage=saved;vi.useRealTimers();vi.unstubAllEnvs();});
function Harness(){const [data,setData]=useState(ledger);return <AdaptiveWorkoutPanel ledger={data} session={session} athleteGate={{cleared:true,level:'G'}} today={session.date} headHold={false} onChange={async n=>setData(n)} onRest={()=>true}/>;}
async function open(){render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));const card=document.querySelector('[data-exercise="'+block.id+'"]');if(!card)throw Error('No prescribed cardio card');const button=card.querySelector('button[aria-expanded]');if(button?.getAttribute('aria-expanded')==='false')fireEvent.click(button);return card;}
const settle=()=>act(async()=>{await new Promise(r=>setTimeout(r,1800));});
describe('adaptive live block observes actual linked owner, not future preference',()=>{
 it('shows only exact timed H10 values after auto preference is off',async()=>{
  const proof=owner('chest-strap');f.strap.status.mockImplementation(async()=>({phase:'connected',workoutProof:proof}));f.strap.workoutTimerWindow.mockImplementation(async()=>proof);
  const card=await open();await waitFor(()=>expect(within(card).getByTestId('hr-numbers')).toHaveTextContent(/110\s*bpm/));
  expect(within(card).getByTestId('hr-numbers')).toHaveTextContent(/120\s*bpm/);expect(within(card).getByTestId('hr-numbers')).not.toHaveTextContent(/240\s*bpm/);
  expect(f.strap.workoutTimerWindow).toHaveBeenCalledWith({workoutId:id,startMs:winStart,endMs:winEnd});expect(within(card).queryByText(/Other block not this one/)).toBeNull();
 });
 it('shows exact linked Watch interval after future auto preference is off',async()=>{
  f.watch.status.mockImplementation(async()=>({reachable:true,capture:owner('apple-watch')}));
  const card=await open();await waitFor(()=>expect(within(card).getByTestId('hr-numbers')).toHaveTextContent(/110\s*bpm/));expect(within(card).getByTestId('hr-numbers')).toHaveTextContent(/120\s*bpm/);
 });
 it.each(['wrong','dual','none'])('%s owner never lends another sensor block numbers',async mode=>{
  if(mode==='wrong')f.strap.status.mockImplementation(async()=>({phase:'connected',workoutProof:{...owner('chest-strap'),workoutId:'other-workout'}}));
  if(mode==='dual'){f.strap.status.mockImplementation(async()=>({phase:'connected',workoutProof:owner('chest-strap')}));f.watch.status.mockImplementation(async()=>({reachable:true,capture:owner('apple-watch')}));}
  const card=await open();await settle();expect(within(card).queryByTestId('hr-numbers')).toBeNull();expect(f.strap.workoutTimerWindow).not.toHaveBeenCalled();
 });
});
