import React from 'react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act,waitFor,cleanup} from '@testing-library/react';
import {StrapHeartRatePanel,prepareStrapProfileReplacement,clearStrapCapture,stopStrapWorkoutForRecord} from './strap-heart-rate-panel.jsx';
import {readSensorDiary} from './sensor-diary.js';
const result={sessionId:'test-capture',workoutId:'real-session-fixture',sourceKind:'chest-strap',profileGeneration:null,startedAt:Date.now(),elapsedMs:5000,active:false,reason:'ended-by-athlete',observedCount:2,invalidCount:0,interruptions:0,trace:[{offsetMs:1000,bpm:120,segment:0},{offsetMs:2000,bpm:135,segment:0}]};
function fixture(){
 const listeners=new Map();let snapshot={phase:'idle',stateVersion:0,selectedId:null,connectionId:null,devices:[],workoutProof:null};let raw=null;
 const response=patch=>{snapshot={...snapshot,...patch,stateVersion:snapshot.stateVersion+1};listeners.get('state')?.(snapshot);return Promise.resolve(snapshot);};
 const bridge={addListener:vi.fn(async(e,fn)=>{listeners.set(e,fn);return {remove:vi.fn(async()=>{listeners.delete(e);})};}),status:vi.fn(async()=>snapshot),
 scan:vi.fn(()=>response({phase:'scan-finished',devices:[{id:'fixture',name:'Synthetic strap'}]})),connect:vi.fn(()=>response({phase:'connected',selectedId:'fixture',connectionId:'g1'})),
 close:vi.fn(()=>response({phase:'idle',connectionId:null})),releaseDiagnostic:vi.fn(async()=>snapshot),
 startWorkoutCapture:vi.fn(args=>response({workoutProof:{...result,active:true,workoutId:args.workoutId||null,trace:undefined,observedCount:0,sampledCoverageMs:0,elapsedMs:0}})),
 endWorkoutCapture:vi.fn(()=>response({phase:'idle',workoutProof:{...result,trace:undefined,sampledCoverageMs:1000}})),workoutResult:vi.fn(async()=>result),acknowledgeWorkout:vi.fn(()=>response({workoutProof:null})),clearCapture:vi.fn(()=>response({workoutProof:null,phase:'idle'}))};
 return {bridge,packet:patch=>listeners.get('packet')?.({deviceId:'fixture',connectionId:'g1',sequence:1,receivedAt:Date.now(),receiptMonotonicMs:1000,bytes:[22,60,0,4],...patch}),response,storage:{get:async()=>raw===null?null:{value:raw},compareAndSet:vi.fn(async(k,old,next)=>{if(raw!==old)throw Error('Changed');raw=next;})}};
}
const click=async name=>{await act(async()=>{fireEvent.click(screen.getByRole('button',{name}));});};
describe('actual strap panel bridge entry',()=>{
 beforeEach(async()=>{await clearStrapCapture(fixture().bridge);});afterEach(cleanup);
 it('shows fresh chosen source only and clears lost contact',async()=>{
 const f=fixture();render(<StrapHeartRatePanel {...f} mode="morning"/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
 await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');act(()=>f.packet({deviceId:'wrong',bytes:[0,220]}));expect(screen.queryByText(/220 bpm/)).toBeNull();act(()=>f.packet({}));expect(screen.getByText(/60 bpm/)).toBeTruthy();act(()=>f.packet({sequence:2,bytes:[20,180,0,4]}));expect(screen.queryByText(/180 bpm/)).toBeNull();expect(screen.queryByText(/60 bpm/)).toBeNull();});
 it('links started workout and saves before native acknowledgement',async()=>{
 const f=fixture();const {rerender}=render(<StrapHeartRatePanel {...f} workoutId="real-session-fixture" workoutPhase="unstarted"/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());expect(screen.queryByRole('button',{name:'SCAN FOR CHEST STRAPS'})).toBeNull();
 rerender(<StrapHeartRatePanel {...f} workoutId="real-session-fixture" workoutPhase="started"/>);await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');await click('START WORKOUT HR CAPTURE');expect(f.bridge.startWorkoutCapture).toHaveBeenCalledWith({workoutId:'real-session-fixture'});
 await stopStrapWorkoutForRecord('other',f.bridge);expect(f.bridge.endWorkoutCapture).not.toHaveBeenCalled();
 rerender(<StrapHeartRatePanel {...f} workoutId="real-session-fixture" workoutPhase="closed"/>);await waitFor(()=>expect(f.bridge.endWorkoutCapture).toHaveBeenCalledWith({workoutId:'real-session-fixture'}));await click('SAVE WORKOUT HR PRIVATELY');
 expect((await readSensorDiary(f.storage)).records[0]).toMatchObject({workoutId:'real-session-fixture',observedPeakBpm:135,meanSampledBpm:127.5});expect(f.bridge.acknowledgeWorkout).toHaveBeenCalledWith({sessionId:'test-capture'});
 });
 it('refuses replacement while pending without discarding data',async()=>{const f=fixture();await f.response({workoutProof:{...result,active:false}});await expect(prepareStrapProfileReplacement(f.bridge)).rejects.toThrow();expect(f.bridge.clearCapture).not.toHaveBeenCalled();});
 it('cross-source start guard blocks racing Watch',async()=>{const f=fixture();render(<StrapHeartRatePanel {...f} mode="workout" workoutId="real-session-fixture" workoutPhase="started" beforeStart={async()=>{throw Error('Finish Watch capture first.');}}/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');await click('START WORKOUT HR CAPTURE');expect(f.bridge.startWorkoutCapture).not.toHaveBeenCalled();expect(screen.getByRole('alert')).toHaveTextContent('Finish Watch capture first.');});
});
