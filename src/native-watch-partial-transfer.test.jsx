import React from 'react';
import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,act,cleanup,waitFor} from '@testing-library/react';
import {PendingWorkoutHRRecovery} from './pending-workout-hr-recovery.jsx';
import {createNativeStorage} from './native-storage.js';
import {readSensorDiary,saveWorkoutReading,normalizeWorkoutReading} from './performance-lab/sensor-diary.js';
import {workoutHeartRateTrendPoints} from './workout-hr-history.js';
import {saveAutomaticWorkoutHR,clearAutoWorkoutMemory} from './native-workout-heart-rate.js';
const record={active:false,sourceKind:'apple-watch',sessionId:'watch-r',workoutId:'previous-workout',profileGeneration:null,startedAt:100000,elapsedMs:5000,reason:'ended-by-athlete',invalidCount:0,interruptions:0,observedCount:5,trace:[0,1,2,3,4].map(x=>({offsetMs:x*1000,bpm:100+x,segment:0})),mode:'heart-rate',timingBasis:'watch-measured',transferComplete:false,transferAcknowledged:true,sealed:true,workoutStartMs:100000,workoutEndMs:105000};
const storage=()=>createNativeStorage({write:vi.fn(async()=>{})},{});
function fixture(raw=record){
 let capture=raw;
 const s=storage(),strapBridge={status:vi.fn(async()=>({phase:'idle',workoutProof:null}))};
 const watchBridge={status:vi.fn(async()=>({capture,reachable:true})),sealSession:vi.fn(async()=>({capture:{...capture,sealed:true}})),discardSession:vi.fn(async({sessionId})=>{if(capture?.sessionId===sessionId)capture=null;return {capture};}),beginSession:vi.fn()};
 return {storage:s,strapBridge,watchBridge};
}
beforeEach(clearAutoWorkoutMemory);afterEach(cleanup);
describe('explicit received-only Watch saving, distinct from proven complete transfer',()=>{
 it('persists incomplete transfer even with dense observed samples and excludes it from full workout trend',()=>{
  const r=normalizeWorkoutReading(record);
  expect(r).toMatchObject({transferComplete:false,interrupted:true,observedCount:5});
  expect(workoutHeartRateTrendPoints([r],'apple-watch')).toEqual([]);
  const complete=normalizeWorkoutReading({...record,transferComplete:true});
  expect(complete).toMatchObject({transferComplete:true,interrupted:false});
  expect(workoutHeartRateTrendPoints([complete],'apple-watch')).toHaveLength(1);
 });
 it('keeps legacy Watch transfer status unknown and out of verified workout trend, without modifying the old record',()=>{
  const old={...record};delete old.transferComplete;
  const r=normalizeWorkoutReading(old);
  expect(r).not.toHaveProperty('transferComplete');
  expect(workoutHeartRateTrendPoints([r],'apple-watch')).toEqual([]);
 });
 it('offers a separately confirmed received-only rescue on the morning card, no automatic start or fabricated BPM',async()=>{
  const f=fixture(),confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  try{
   render(<PendingWorkoutHRRecovery {...f}/>);
   const button=await screen.findByRole('button',{name:'SAVE RECEIVED WATCH READINGS…'});
   await act(async()=>fireEvent.click(button));expect(f.watchBridge.sealSession).not.toHaveBeenCalled();
   await act(async()=>fireEvent.click(button));
   await waitFor(()=>expect(screen.queryByLabelText('Previous workout heart rate')).toBeNull());
   const r=(await readSensorDiary(f.storage)).records[0];
   expect(r).toMatchObject({sourceKind:'apple-watch',sessionId:'watch-r',transferComplete:false,interrupted:true,observedCount:5});
   expect(f.watchBridge.discardSession).toHaveBeenCalledExactlyOnceWith({sessionId:'watch-r'});
   expect(f.watchBridge.beginSession).not.toHaveBeenCalled();
  }finally{confirm.mockRestore();}
 });
 it('does not offer cutoff of incomplete transfer while an Apple Fitness finish acknowledgement is still pending',async()=>{
  const f=fixture({...record,fitnessFinishRequested:true,transferAcknowledged:false});render(<PendingWorkoutHRRecovery {...f}/>);
  await screen.findByRole('button',{name:'SAVE WATCH WORKOUT'});
  expect(screen.queryByRole('button',{name:'SAVE RECEIVED WATCH READINGS…'})).toBeNull();
 });
 it('a legacy saved same exact receipt can be natively acknowledged after an upgrade adds positive transfer proof, without overwriting original metadata',async()=>{
  const raw={...record,transferComplete:true},f=fixture(raw),legacy={...raw};delete legacy.transferComplete;
  await saveWorkoutReading(legacy,f.storage);const old=(await readSensorDiary(f.storage)).records;
  await saveAutomaticWorkoutHR(raw.workoutId,{...f,pause:async()=>{}});
  expect((await readSensorDiary(f.storage)).records).toEqual(old);
  expect(f.watchBridge.discardSession).toHaveBeenCalledExactlyOnceWith({sessionId:'watch-r'});
 });

 it('separately offers confirmed HR save while an ambiguous bar attempt remains pending',async()=>{
  const f=fixture({...record,transferComplete:true,unresolvedBarAttempts:1});
  render(<PendingWorkoutHRRecovery storage={f.storage} strapBridge={f.strapBridge} watchBridge={f.watchBridge}/>);
  expect(await screen.findByText(/Bar-speed capture remains pending/)).toBeTruthy();
  expect(screen.getByText('SAVE WATCH HEART RATE (KEEP BAR PENDING)')).toBeTruthy();
  expect(screen.getByText('SAVE RECEIVED WATCH READINGS…')).toBeTruthy();
  fireEvent.click(screen.getByText('SAVE WATCH HEART RATE (KEEP BAR PENDING)'));
  await waitFor(async()=>expect((await readSensorDiary(f.storage)).records).toHaveLength(1));
  expect(f.watchBridge.sealSession).not.toHaveBeenCalled();expect(f.watchBridge.discardSession).not.toHaveBeenCalled();
 });
});
