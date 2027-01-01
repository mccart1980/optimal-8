import React from 'react';
import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,act,waitFor,cleanup} from '@testing-library/react';
import {PendingWorkoutHRRecovery} from './pending-workout-hr-recovery.jsx';
import {createNativeStorage} from './native-storage.js';
import {readSensorDiary} from './performance-lab/sensor-diary.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
import {clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
const reading={active:false,sourceKind:'chest-strap',sessionId:'strap-r',workoutId:'first-workout',profileGeneration:null,startedAt:100000,elapsedMs:5000,reason:'phone-relaunched',invalidCount:0,interruptions:1,observedCount:2,trace:[{offsetMs:1000,bpm:100,segment:0},{offsetMs:2000,bpm:120,segment:0}]};
const watchReading={...reading,sourceKind:'apple-watch',sessionId:'watch-r',reason:'ended-by-athlete',mode:'heart-rate',timingBasis:'watch-measured',transferComplete:true,sealed:true};
function setup({s=null,w=null,source='apple-watch'}={}){
 let strap=s,watch=w;
 const pref=JSON.stringify({morning:source,workout:'chest-strap',autoWorkout:true});
 const writes=vi.fn(async()=>{}),storage=createNativeStorage({write:writes},{[SENSOR_SOURCE_PREFERENCE_KEY]:pref});
 const strapBridge={status:vi.fn(async()=>({phase:'idle',workoutProof:strap})),workoutResult:vi.fn(async()=>strap),acknowledgeWorkout:vi.fn(async({sessionId})=>{if(strap?.sessionId===sessionId)strap=null;}),scan:vi.fn(),startWorkoutCapture:vi.fn()};
 const watchBridge={status:vi.fn(async()=>({capture:watch,reachable:true})),sealSession:vi.fn(async()=>({capture:watch})),discardSession:vi.fn(async({sessionId})=>{if(watch?.sessionId===sessionId)watch=null;return {capture:watch};}),beginSession:vi.fn()};
 return {storage,strapBridge,watchBridge,pref,writes,swapStrap:v=>{strap=v;}};
}
beforeEach(clearAutoWorkoutMemory);afterEach(cleanup);
const press=async label=>{await act(async()=>fireEvent.click(screen.getByRole('button',{name:label})));};
describe('previous linked HR recovery independent of selected morning source',()=>{
 it('saves exact interrupted strap workout during Apple morning choice without changing preferences or starting a sensor',async()=>{
  const f=setup({s:reading});render(<PendingWorkoutHRRecovery {...f}/>);
  await screen.findByRole('button',{name:'SAVE CHEST STRAP WORKOUT'});
  expect(screen.getByText(/Partial chest strap workout recovered/)).toBeTruthy();
  await press('SAVE CHEST STRAP WORKOUT');
  await waitFor(()=>expect(screen.queryByLabelText('Previous workout heart rate')).toBeNull());
  expect((await readSensorDiary(f.storage)).records).toMatchObject([{workoutId:'first-workout',sourceKind:'chest-strap',reason:'phone-relaunched'}]);
  expect(f.strapBridge.acknowledgeWorkout).toHaveBeenCalledExactlyOnceWith({sessionId:'strap-r'});
  expect((await f.storage.get(SENSOR_SOURCE_PREFERENCE_KEY)).value).toBe(f.pref);
  expect(f.strapBridge.scan).not.toHaveBeenCalled();expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
 });
 it('saves fully transferred Watch HR while morning default remains strap',async()=>{
  const f=setup({w:watchReading,source:'chest-strap'});render(<PendingWorkoutHRRecovery {...f}/>);
  await screen.findByRole('button',{name:'SAVE WATCH WORKOUT'});await press('SAVE WATCH WORKOUT');
  await waitFor(()=>expect(screen.queryByLabelText('Previous workout heart rate')).toBeNull());
  expect((await readSensorDiary(f.storage)).records).toMatchObject([{sourceKind:'apple-watch',sessionId:'watch-r'}]);
  expect(f.watchBridge.sealSession).toHaveBeenCalledWith({sessionId:'watch-r',requireTransferComplete:true});
  expect(f.watchBridge.discardSession).toHaveBeenCalledExactlyOnceWith({sessionId:'watch-r'});
  expect((await f.storage.get(SENSOR_SOURCE_PREFERENCE_KEY)).value).toBe(f.pref);
  expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
 });
 it('keeps both conflicting sources pending without offering a destructive choice',async()=>{
  const f=setup({s:reading,w:watchReading});render(<PendingWorkoutHRRecovery {...f}/>);
  await screen.findByText(/Two heart-rate sources match/);
  expect(screen.queryByRole('button')).toBeNull();expect(f.writes).not.toHaveBeenCalled();
  expect(f.strapBridge.acknowledgeWorkout).not.toHaveBeenCalled();expect(f.watchBridge.discardSession).not.toHaveBeenCalled();
 });
 it('does not resolve a changed receipt that took the same workout identity after the card appeared',async()=>{
  const f=setup({s:reading});render(<PendingWorkoutHRRecovery {...f}/>);
  await screen.findByRole('button',{name:'SAVE CHEST STRAP WORKOUT'});
  f.swapStrap({...reading,sessionId:'other-strap'});
  await press('SAVE CHEST STRAP WORKOUT');
  expect(screen.getByRole('alert')).toHaveTextContent(/capture changed/i);
  expect(f.strapBridge.acknowledgeWorkout).not.toHaveBeenCalled();expect((await readSensorDiary(f.storage)).records).toEqual([]);
 });
 it('does not treat unavailable opposite source status as proof of no conflict',async()=>{
  const f=setup({s:reading});render(<PendingWorkoutHRRecovery {...f}/>);
  await screen.findByRole('button',{name:'SAVE CHEST STRAP WORKOUT'});
  f.watchBridge.status.mockRejectedValue(Error('unavailable'));
  await press('SAVE CHEST STRAP WORKOUT');
  expect(screen.getByRole('alert')).toHaveTextContent(/Both sensor states/);
  expect(f.strapBridge.acknowledgeWorkout).not.toHaveBeenCalled();expect((await readSensorDiary(f.storage)).records).toEqual([]);
 });
 it('requires confirmation for empty receipt and writes no fabricated reading',async()=>{
  const f=setup({s:{...reading,observedCount:0,trace:[]}}),confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  try{
   render(<PendingWorkoutHRRecovery {...f}/>);await screen.findByRole('button',{name:'CLEAR EMPTY CHEST STRAP CAPTURE…'});
   await press('CLEAR EMPTY CHEST STRAP CAPTURE…');expect(f.strapBridge.acknowledgeWorkout).not.toHaveBeenCalled();
   await press('CLEAR EMPTY CHEST STRAP CAPTURE…');
   await waitFor(()=>expect(screen.queryByLabelText('Previous workout heart rate')).toBeNull());
   expect(f.strapBridge.acknowledgeWorkout).toHaveBeenCalledExactlyOnceWith({sessionId:'strap-r'});
   expect((await readSensorDiary(f.storage)).records).toEqual([]);
  }finally{confirm.mockRestore();}
 });
 it('does not display unlinked, active or wrist-only sessions as stopped HR',async()=>{
  const f=setup({s:{...reading,workoutId:null},w:{...watchReading,mode:'wrist-motion'}});render(<PendingWorkoutHRRecovery {...f}/>);
  await waitFor(()=>expect(f.watchBridge.status).toHaveBeenCalled());expect(screen.queryByLabelText('Previous workout heart rate')).toBeNull();
 });
});

it('refuses exact pending strap action if Watch storage cannot rule out another receipt',async()=>{
 const f=setup({s:reading});render(<PendingWorkoutHRRecovery {...f}/>);
 await screen.findByRole('button',{name:'SAVE CHEST STRAP WORKOUT'});
 f.watchBridge.status.mockResolvedValue({storageFault:true,capture:null});
 await press('SAVE CHEST STRAP WORKOUT');
 expect(screen.getByRole('alert')).toHaveTextContent(/Both sensor states/);
 expect(f.strapBridge.acknowledgeWorkout).not.toHaveBeenCalled();
 expect((await readSensorDiary(f.storage)).records).toEqual([]);
});
it('offers previously inaccessible strap receipt recovery when Apple is the selected morning source; requires explicit confirmation',async()=>{
 const f=setup({source:'apple-watch'});let fault=true;
 f.strapBridge.status.mockImplementation(async()=>({phase:'idle',checkpointFault:fault,workoutProof:null}));
 f.strapBridge.discardInvalidCheckpoint=vi.fn(async()=>{fault=false;return {phase:'idle',checkpointFault:false};});
 const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
 try{
  render(<PendingWorkoutHRRecovery {...f}/>);await screen.findByRole('button',{name:'DISCARD UNREADABLE STRAP RECEIPT…'});
  await press('DISCARD UNREADABLE STRAP RECEIPT…');expect(f.strapBridge.discardInvalidCheckpoint).not.toHaveBeenCalled();
  await press('DISCARD UNREADABLE STRAP RECEIPT…');expect(f.strapBridge.discardInvalidCheckpoint).toHaveBeenCalledExactlyOnceWith({confirmed:true});
  await waitFor(()=>expect(screen.queryByLabelText('Previous workout heart rate')).toBeNull());
  expect(f.writes).not.toHaveBeenCalled();expect((await f.storage.get(SENSOR_SOURCE_PREFERENCE_KEY)).value).toBe(f.pref);
 }finally{confirm.mockRestore();}
});
it('never discards a receipt that became readable after the fault card appeared',async()=>{
 const f=setup({source:'apple-watch'});
 f.strapBridge.status.mockResolvedValue({phase:'idle',checkpointFault:true,workoutProof:null});f.strapBridge.discardInvalidCheckpoint=vi.fn();
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
 try{
  render(<PendingWorkoutHRRecovery {...f}/>);await screen.findByRole('button',{name:'DISCARD UNREADABLE STRAP RECEIPT…'});
  f.strapBridge.status.mockResolvedValue({phase:'idle',checkpointFault:false,workoutProof:reading});
  await press('DISCARD UNREADABLE STRAP RECEIPT…');
  expect(f.strapBridge.discardInvalidCheckpoint).not.toHaveBeenCalled();
  expect(await screen.findByRole('button',{name:'SAVE CHEST STRAP WORKOUT'})).toBeTruthy();
  expect(screen.getByRole('alert')).toHaveTextContent(/changed/i);
 }finally{confirm.mockRestore();}
});
