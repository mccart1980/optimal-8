import React from 'react';
import {describe,it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,within,act} from '@testing-library/react';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {openExerciseRow,openWholeDay,setButton} from './revised-test-navigation.jsx';
import {speakNativeInstruction,stopNativeSpeech} from './native-timekeeper.js';
import {cancelActiveLiftTempo} from './lift-tempo.js';
import {LiftTempoContext} from './lift-tempo-ui.jsx';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan} from './adaptive-ledger.js';
import {exerciseTitle} from './exercise-how.js';
const saved=window.storage;
vi.mock('./native-timekeeper.js',()=>({
 queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>({started:true,outputVolume:1})),
 listNativeSpeechVoices:vi.fn(async()=>({voices:[{id:'british',name:'British voice',language:'en-GB',quality:2}]})),
 speakNativeInstruction:vi.fn(async()=>({started:true})),stopNativeSpeech:vi.fn(async()=>{}),timerAlertPermission:vi.fn(async()=>({enabled:false})),requestTimerAlerts:vi.fn(async()=>({enabled:true}))
}));
afterEach(()=>{cleanup();cancelActiveLiftTempo();window.storage=saved;vi.useRealTimers();vi.unstubAllEnvs();vi.clearAllMocks();});
const SPP={booked:false,classic:false,spp:true,fitness:'moderate',rounds:6,mins:3,rest:60,weighIn:'before',emphasis:'none'};
async function boot(enabled=true,ready='G'){
 vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2027,1,22,6,0,0));
 let disk={'o8s-migrated':'true','o8s-settings':JSON.stringify({macroBase:1,iron:false,sound:false,autoRest:false,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,welcome:false,colours:'fighter',start:'2026-10-26',imStart:'2026-10-26',rangeStart:'2026-10-26',levelStart:'2026-10-26',program:'prep',easyPeak:'180',spokenCues:true,spokenLiftTempo:enabled,spokenStyle:'conversational',spokenVoice:'british',plans:[{from:'2027-02-15',made:'2027-02-14',inputs:SPP}],season:SPP}),
 'o8s-maxes':JSON.stringify({squat:140,bench:100,tbdl:180,pp:70}),'o8s-log':JSON.stringify({'mSw2-mon-check':{a:['n','n','n','n','n']}}),'o8s-ready':JSON.stringify({'mSw2-mon':ready})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
 render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 return disk;
}
function pick(name){
 openWholeDay();
 for(let k=0;k<8;k++){const b=document.querySelector('[data-chapter] [aria-expanded=false]');if(!b)break;fireEvent.click(b);}
 const row=[...document.querySelectorAll('[data-flow-name]')].find(e=>e.getAttribute('data-flow-name')===name);
 if(!row)throw Error(name+' not found: '+[...document.querySelectorAll('[data-flow-name]')].map(e=>e.getAttribute('data-flow-name')).join(' | '));
 openExerciseRow(row);return screen.getByTestId('now-card');
}
describe('live tempo in the existing fixed programme',()=>{
 it('uses prescribed calf timing on a real card, and logging remains manual',async()=>{
  const disk=await boot();const card=pick('Towel Calf Raise + Hanging Leg Raise');
  const panel=await within(card).findByTestId('live-lift-tempo');
  expect(panel).toHaveTextContent('Raise · 3s → Hold at top · 2s → Lower · 3s → Hold at bottom · 2s');
  expect(within(panel).getByRole('button',{name:'START LIFT TEMPO'})).toBeDisabled();
  fireEvent.change(within(panel).getByLabelText('Reps to guide'),{target:{value:'6'}});
  await waitFor(()=>expect(within(panel).getByRole('button',{name:'START LIFT TEMPO'})).not.toBeDisabled());
  vi.useFakeTimers({toFake:['Date','setTimeout','clearTimeout']});speakNativeInstruction.mockClear();
  fireEvent.click(within(panel).getByRole('button',{name:'START LIFT TEMPO'}));await act(async()=>await vi.advanceTimersByTimeAsync(3500));
  expect(speakNativeInstruction.mock.calls.map(c=>c[0])).toEqual(['Up, 3','2','1','Hold, 2']);
  expect(speakNativeInstruction.mock.calls.every(c=>c[1]==='british'&&c[3]==='conversational')).toBe(true);
  expect(JSON.parse(disk['o8s-log'])['mSw2-mon-s_calf']).toBeUndefined();
  fireEvent.click(within(panel).getByRole('button',{name:'STOP LIFT TEMPO'}));const n=speakNativeInstruction.mock.calls.length;
  await act(async()=>await vi.advanceTimersByTimeAsync(12000));expect(speakNativeInstruction).toHaveBeenCalledTimes(n);expect(stopNativeSpeech).toHaveBeenCalled();
  expect(JSON.parse(disk['o8s-log'])['mSw2-mon-s_calf']).toBeUndefined();
 });
 it('never silently enables coaching for existing athletes or adds a tempo to an untimed lift',async()=>{
  await boot(false);expect(within(pick('Towel Calf Raise + Hanging Leg Raise')).queryByTestId('live-lift-tempo')).toBeNull();
  cleanup();window.storage=saved;vi.useRealTimers();await boot();expect(within(pick('Romanian Deadlift')).queryByTestId('live-lift-tempo')).toBeNull();
 });
});

it('runs the written adaptive bottom pause on the real workout panel without making up a lowering or drive duration',async()=>{
 const start='2026-12-28';
 const initial=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'tempo-fixture',version:1,start,age:30,physiqueFocus:[],days:['mon','sat'],minutes:45,priority:'strength',experience:'some',equipment:['space','outdoor-route'],combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}},{today:start,confirmed:true});
 const session=initial.plans[0].weeks.find(w=>w.week===6).sessions.find(s=>s.blocks.some(b=>b.tempo&&!b.alternateWith));
 const block=session.blocks.find(b=>b.tempo&&!b.alternateWith);
 expect(block.tempo).toBe('Pause for one second at the bottom of every rep.');
 let current=initial;
 function RealWorkoutFixture(){
  const [ledger,setLedger]=React.useState(initial);
  return <LiftTempoContext.Provider value={{enabled:true,blocked:false,voice:'british',style:'motivational',loud:true}}>
    <AdaptiveWorkoutPanel ledger={ledger} session={session} athleteGate={{level:'G',cleared:true,returning:false,reason:'Synthetic clearance fixture'}} today={session.date} onChange={async next=>{current=next;setLedger(next);}} onRest={()=>{}} onClose={()=>{}}/>
  </LiftTempoContext.Provider>;
 }
 render(<RealWorkoutFixture/>);
 fireEvent.click(screen.getByRole('button',{name:'START WORKOUT'}));
 await screen.findByText(/0 of \d+ exercises logged/);
 const article=screen.getByRole('heading',{name:exerciseTitle(block)}).closest('article');
 if(!within(article).queryByRole('button',{name:'HIDE DETAILS'}))fireEvent.click(within(article).getByRole('button',{name:/LOG \d+ SETS/}));
 const panel=within(article).getByTestId('live-lift-tempo');
 expect(panel).toHaveTextContent('Hold · 1s → Return as prescribed on cue');
 fireEvent.change(within(panel).getByLabelText('Reps to guide'),{target:{value:String(block.reps[0])}});
 vi.useFakeTimers({toFake:['Date','setTimeout','clearTimeout']});speakNativeInstruction.mockClear();
 fireEvent.click(within(panel).getByRole('button',{name:'START LIFT TEMPO'}));await act(async()=>await vi.advanceTimersByTimeAsync(0));
 expect(within(panel).getByRole('button',{name:'START HOLD WHEN SAFE'})).toBeTruthy();expect(speakNativeInstruction).not.toHaveBeenCalled();
 fireEvent.click(within(panel).getByRole('button',{name:'START HOLD WHEN SAFE'}));await act(async()=>await vi.advanceTimersByTimeAsync(1000));
 expect(speakNativeInstruction.mock.calls.map(c=>c[0])).toEqual(['Hold, 1','Return']);
 expect(panel).toHaveTextContent('Rep 1 · Return as prescribed; wait until safe');
 expect(current.sessions[session.id].sets).toEqual({});
 fireEvent.click(within(panel).getByRole('button',{name:'STOP LIFT TEMPO'}));
 const n=speakNativeInstruction.mock.calls.length;await act(async()=>await vi.advanceTimersByTimeAsync(10000));expect(speakNativeInstruction).toHaveBeenCalledTimes(n);
 expect(current.sessions[session.id].sets).toEqual({});
});
