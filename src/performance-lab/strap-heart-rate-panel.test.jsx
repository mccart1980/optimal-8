import React from 'react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,act,waitFor,cleanup} from '@testing-library/react';
import {StrapHeartRatePanel,prepareStrapProfileReplacement,clearStrapCapture,stopStrapWorkoutForRecord} from './strap-heart-rate-panel.jsx';
import {readSensorDiary} from './sensor-diary.js';
import {holdScreen} from '../screen.js';
vi.mock('../screen.js',async real=>({...(await real()),holdScreen:vi.fn()}));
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
 await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');act(()=>f.packet({deviceId:'wrong',bytes:[0,220]}));expect(screen.queryByText(/220 bpm/)).toBeNull();act(()=>f.packet({}));expect(screen.getByText(/60 bpm/)).toBeTruthy();act(()=>f.packet({sequence:2,receiptMonotonicMs:2000,bytes:[20,180,0,4]}));expect(screen.queryByText(/180 bpm/)).toBeNull();expect(screen.queryByText(/60 bpm/)).toBeNull();});
 it('explains connected-without-BPM and classifies selected sensor rejects without exposing identifiers',async()=>{
  const f=fixture();render(<StrapHeartRatePanel {...f} mode="morning"/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
  await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');
  expect(screen.getByTestId('strap-rejection-details')).toHaveTextContent('no usable heart-rate reading yet');
  act(()=>{f.packet({sequence:1,receiptMonotonicMs:1000,bytes:[20,180,0,4]});f.packet({sequence:2,receiptMonotonicMs:2000,bytes:[0,0]});f.packet({sequence:3,receiptMonotonicMs:3000,bytes:[16,60,0,0]});});
  const details=screen.getByTestId('strap-rejection-details');
  expect(details).toHaveTextContent('Contact not detected: 1');expect(details).toHaveTextContent('Unusable BPM value: 1');expect(details).toHaveTextContent('Malformed packet or RR field: 1');
  expect(details).toHaveTextContent('Wet both chest-strap electrode pads');expect(details).toHaveTextContent('do not factory-reset');
  expect(details).not.toHaveTextContent('fixture');expect(screen.queryByText(/180 bpm observed/)).toBeNull();
  act(()=>f.packet({sequence:4,receiptMonotonicMs:4000}));expect(screen.getByText('60 bpm observed')).toBeTruthy();
  act(()=>f.packet({sequence:3,receiptMonotonicMs:3000,bytes:[0,220]}));expect(screen.getByText('60 bpm observed')).toBeTruthy();
  expect(details).toHaveTextContent('Stale or out-of-order packet: 1');expect(screen.queryByText('220 bpm observed')).toBeNull();
  await act(async()=>{await f.response({phase:'reconnecting',connectionId:'g2'});});expect(screen.queryByText('60 bpm observed')).toBeNull();
 });
 it('starts and keeps a morning reading at a low resting heart rate, with the screen held on',async()=>{
  const f=fixture();render(<StrapHeartRatePanel {...f} mode="morning"/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
  await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');
  const start=()=>screen.getByRole('button',{name:'START MORNING READING'});
  // one packet a second; a second with no finished beat carries no interval
  act(()=>f.packet({sequence:1,receiptMonotonicMs:1000,bytes:[0,48]}));expect(start()).toBeDisabled();
  act(()=>f.packet({sequence:2,receiptMonotonicMs:2000,bytes:[16,48,0,5]}));expect(start()).toBeEnabled();
  act(()=>f.packet({sequence:3,receiptMonotonicMs:3000,bytes:[0,48]}));expect(start()).toBeEnabled();
  await click('START MORNING READING');expect(screen.getByText(/Settle/)).toBeTruthy();expect(holdScreen).toHaveBeenLastCalledWith('strap-morning',true);
  act(()=>f.packet({sequence:4,receiptMonotonicMs:4000,bytes:[16,48,0,5]}));act(()=>f.packet({sequence:5,receiptMonotonicMs:5000,bytes:[0,48]}));expect(screen.getByText(/Settle/)).toBeTruthy();
  await click('CANCEL MORNING READING');expect(holdScreen).toHaveBeenLastCalledWith('strap-morning',false);
 });
 it('shows a reading from a strap that does not report skin contact, and says what to do when a scan finds nothing',async()=>{
  const f=fixture();f.bridge.scan.mockImplementationOnce(()=>f.response({phase:'scan-finished',devices:[]}));
  render(<StrapHeartRatePanel {...f} mode="morning"/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
  await click('SCAN FOR CHEST STRAPS');expect(screen.getByText(/No strap found\. Put it on, wet both pads/)).toBeTruthy();
  await click('SCAN FOR CHEST STRAPS');expect(screen.queryByText(/No strap found/)).toBeNull();await click('CONNECT Synthetic strap');
  act(()=>f.packet({sequence:1,receiptMonotonicMs:1000,bytes:[18,61,0,4]}));expect(screen.getByText('61 bpm observed')).toBeTruthy();
 });
 it('shows workout capture reason counters without accepting rejected values or offering save with zero observed BPM',async()=>{
  const f=fixture();render(<StrapHeartRatePanel {...f} mode="workout"/>);await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
  await click('SCAN FOR CHEST STRAPS');await click('CONNECT Synthetic strap');await click('START WORKOUT HR CAPTURE');
  await act(async()=>{await f.response({workoutProof:{...result,active:true,observedCount:0,currentBpm:null,invalidCount:33,elapsedMs:33000,sampledCoverageMs:0,rejectionCounts:{'contact-not-detected':33,'private-foreign-key':17}}});});
  expect(screen.getByTestId('strap-rejection-details')).toHaveTextContent('Contact not detected: 33');
  expect(screen.getByTestId('strap-rejection-details')).not.toHaveTextContent('private-foreign-key');
  expect(screen.getByText('No live reading')).toBeTruthy();
  await act(async()=>{await f.response({phase:'idle',workoutProof:{...result,active:false,observedCount:0,invalidCount:33,rejectionCounts:{'contact-not-detected':33}}});});
  expect(screen.getByRole('button',{name:'SAVE WORKOUT HR PRIVATELY'})).toBeDisabled();
 });
 it('opens a one-tap scan, pairs once, settles one minute and measures two minutes',async()=>{
  vi.useFakeTimers({toFake:['Date']});const start=new Date(2027,0,4,6).getTime();vi.setSystemTime(start);
  const f=fixture(),onMorningReading=vi.fn(async()=>{});const {unmount}=render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={onMorningReading} morningDate="2027-01-04"/>);
  try{
   await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
   await click('START SCAN');await click('CONNECT Synthetic strap');
   expect(f.bridge.connect).toHaveBeenCalledWith({deviceId:'fixture',rememberMorningDevice:true});
   await act(async()=>f.packet({sequence:1,receiptMonotonicMs:1000,bytes:[0,60]}));
   expect(screen.queryByTestId('strap-morning-countdown')).toBeNull();
   await act(async()=>f.packet({sequence:2,receiptMonotonicMs:2000}));
   await screen.findByTestId('strap-morning-countdown');expect(screen.getByTestId('strap-morning-countdown')).toHaveTextContent('01:00');
   expect(screen.getByRole('img',{name:'Received heartbeat intervals'})).toBeTruthy();
   act(()=>{for(let i=1;i<=60;i++){vi.setSystemTime(start+i*1000);f.packet({sequence:i+2,receiptMonotonicMs:(i+2)*1000});}});
   expect(screen.getByTestId('strap-morning-countdown')).toHaveTextContent('02:00');
   const plot=screen.getByTestId('live-hr-plot');expect(plot.querySelectorAll('circle').length).toBeLessThanOrEqual(121);expect(screen.getByTestId('live-hr-new-point')).toBeTruthy();expect(screen.getByText('Heart rate trace · Chest strap')).toBeTruthy();
   act(()=>{for(let i=61;i<=179;i++){vi.setSystemTime(start+i*1000);f.packet({sequence:i+2,receiptMonotonicMs:(i+2)*1000});}});
   expect(screen.queryByRole('button',{name:'USE THESE READINGS'})).toBeNull();expect(screen.getByTestId('strap-morning-countdown')).toHaveTextContent('00:01');
   act(()=>{vi.setSystemTime(start+180000);f.packet({sequence:182,receiptMonotonicMs:182000});});
   expect(onMorningReading).not.toHaveBeenCalled();expect(screen.queryByTestId('live-hr-plot')).toBeNull();
   await click('USE THESE READINGS');expect(onMorningReading).toHaveBeenCalledWith(expect.objectContaining({rhr:60,hrv:0,metadata:expect.objectContaining({hrv:expect.objectContaining({source:'chest-strap',metric:'uncorrected-RR-RMSSD',protocol:'resting-two-minute-uncorrected-rr-v1'})})}));
   unmount();expect(f.bridge.releaseDiagnostic).toHaveBeenCalled();
  }finally{vi.useRealTimers();}
 });
 it('starts a one-tap Beta validation scan; export is prominent and retryable without a new scan',async()=>{
  vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','beta');
  vi.useFakeTimers({toFake:['Date']});const start=new Date(2027,0,4,6).getTime();vi.setSystemTime(start);
  const f=fixture(),use=vi.fn();const share=vi.fn().mockRejectedValueOnce(new Error('cancelled')).mockResolvedValueOnce(undefined),copy=vi.fn(async()=>{});
  const descriptors=Object.fromEntries(['share','canShare','clipboard'].map(k=>[k,Object.getOwnPropertyDescriptor(navigator,k)]));
  Object.defineProperties(navigator,{share:{configurable:true,value:share},canShare:{configurable:true,value:vi.fn(()=>true)},clipboard:{configurable:true,value:{writeText:copy}}});
  try{
   const {unmount}=render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={use} morningDate="2027-01-04"/>);
   await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());
   await click('START VALIDATION SCAN');await click('CONNECT Synthetic strap');await act(async()=>f.packet({}));
   await screen.findByTestId('strap-morning-countdown');expect(screen.queryByRole('button',{name:'EXPORT COMPARISON FILE'})).toBeNull();
   act(()=>{for(let i=1;i<=180;i++){vi.setSystemTime(start+i*1000);f.packet({sequence:i+1,receiptMonotonicMs:(i+1)*1000});}});
   const exp=screen.getByRole('button',{name:'EXPORT COMPARISON FILE'}),save=screen.getByRole('button',{name:'USE THESE READINGS'});
   expect(exp).toBeEnabled();expect(exp.compareDocumentPosition(save)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
   await click('EXPORT COMPARISON FILE');expect(share).toHaveBeenCalledTimes(1);expect(screen.getByText(/Sharing cancelled/)).toBeTruthy();expect(exp).toBeEnabled();
   await click('EXPORT COMPARISON FILE');expect(share).toHaveBeenCalledTimes(2);expect(screen.getByText('Comparison file shared.')).toBeTruthy();
   const file=share.mock.calls[1][0].files[0];expect(file.name).toBe('fighter-morning-rr-comparison.json');expect(file.type).toBe('application/json');
   const contents=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsText(file);});
   expect(JSON.parse(contents)).toMatchObject({rrTicks:Array(120).fill(1024),intervalCount:120,recordElapsedMs:120000,observedMs:120000,reportedRmssdMs:0,reportedRestingBpm:60});
   await click('COPY COMPARISON DATA');expect(copy).toHaveBeenCalledWith(contents);expect(use).not.toHaveBeenCalled();
   await click('RETAKE');expect(screen.queryByRole('button',{name:'EXPORT COMPARISON FILE'})).toBeNull();
   unmount();vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','personal');
   render(<StrapHeartRatePanel {...fixture()} mode="morning" onMorningReading={vi.fn()} morningDate="2027-01-04"/>);
   expect(screen.queryByRole('button',{name:'START VALIDATION SCAN'})).toBeNull();
  }finally{for(const [key,d] of Object.entries(descriptors)){if(d)Object.defineProperty(navigator,key,d);else delete navigator[key];}vi.useRealTimers();vi.unstubAllEnvs();}
 });
 it('normal Beta scan does not retain or offer raw intervals',async()=>{
  vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','beta');
  vi.useFakeTimers({toFake:['Date']});const start=new Date(2027,0,4,6).getTime();vi.setSystemTime(start);
  const f=fixture();try{
   render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={vi.fn()} morningDate="2027-01-04"/>);
   await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());await click('START SCAN');await click('CONNECT Synthetic strap');await act(async()=>f.packet({}));
   await screen.findByTestId('strap-morning-countdown');
   act(()=>{for(let i=1;i<=180;i++){vi.setSystemTime(start+i*1000);f.packet({sequence:i+1,receiptMonotonicMs:(i+1)*1000});}});
   expect(screen.getByRole('button',{name:'USE THESE READINGS'})).toBeEnabled();expect(screen.queryByRole('button',{name:'EXPORT COMPARISON FILE'})).toBeNull();
  }finally{vi.useRealTimers();vi.unstubAllEnvs();}
 });
 it('reconnects remembered strap; leaving during a scan cancels without filling a later visit',async()=>{
  const f=fixture(),use=vi.fn();const date=new Date().toLocaleDateString('en-CA');
  await f.response({rememberedMorningDevice:true});
  const first=render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={use} morningDate={date}/>);
  await waitFor(()=>expect(f.bridge.status).toHaveBeenCalled());await click('START SCAN');
  expect(f.bridge.scan).toHaveBeenCalledWith({rememberedMorningDevice:true});
  expect(screen.queryByRole('button',{name:'CONNECT Synthetic strap'})).toBeNull();
  await act(async()=>f.response({phase:'connected',selectedId:'fixture',connectionId:'g1'}));await act(async()=>f.packet({}));await screen.findByTestId('strap-morning-countdown');
  first.unmount();expect(use).not.toHaveBeenCalled();expect(f.bridge.releaseDiagnostic).toHaveBeenCalled();
  render(<StrapHeartRatePanel {...fixture()} mode="morning" onMorningReading={use} morningDate={date}/>);
  expect(screen.queryByRole('button',{name:'USE THESE READINGS'})).toBeNull();expect(screen.queryByTestId('strap-morning-countdown')).toBeNull();
 });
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

it('blocks a new strap scan while an unreadable pending workout receipt is retained, discards only on explicit confirmation',async()=>{
 const f=fixture();await f.response({checkpointFault:true});f.bridge.discardInvalidCheckpoint=vi.fn(()=>f.response({checkpointFault:false}));
 const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
 try {
  render(<StrapHeartRatePanel {...f} mode="workout"/>);
  await screen.findByText(/Private workout checkpoint is unavailable/);
  expect(screen.queryByText('SCAN FOR CHEST STRAPS')).toBeNull();
  await click('DISCARD UNREADABLE PENDING READING…');expect(f.bridge.discardInvalidCheckpoint).not.toHaveBeenCalled();
  await click('DISCARD UNREADABLE PENDING READING…');expect(f.bridge.discardInvalidCheckpoint).toHaveBeenCalledWith({confirmed:true});
  expect(await screen.findByText('SCAN FOR CHEST STRAPS')).toBeTruthy();
 } finally {confirm.mockRestore();cleanup();}
});

describe('recovered workout clearing from the morning scan',()=>{
 afterEach(cleanup);
 it('offers previous workout save in place, retains its exact diary metadata, and enables normal scan without changing morning values',async()=>{
  const f=fixture(),use=vi.fn();
  const recovered={...result,reason:'phone-relaunched',interruptions:1};
  await f.response({workoutProof:{...recovered,trace:undefined}});
  f.bridge.workoutResult.mockResolvedValue(recovered);
  // Simulate a prior successful durable save with the ack lost.
  const {saveWorkoutReading}=await import('./sensor-diary.js');
  await saveWorkoutReading({...recovered,workoutStartMs:recovered.startedAt-1000,workoutEndMs:recovered.startedAt+9000},f.storage);
  const before=(await readSensorDiary(f.storage)).records;
  render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={use} morningDate="2027-01-04"/>);
  const pending=await screen.findByRole('button',{name:'SAVE PREVIOUS WORKOUT HR'});
  expect(screen.getByRole('button',{name:'START SCAN'})).toBeDisabled();
  expect(screen.getByText(/Partial workout reading recovered/)).toBeTruthy();
  await act(async()=>fireEvent.click(pending));
  expect((await readSensorDiary(f.storage)).records).toEqual(before);
  expect(f.bridge.acknowledgeWorkout).toHaveBeenCalledExactlyOnceWith({sessionId:result.sessionId});
  expect(screen.getByRole('button',{name:'START SCAN'})).toBeEnabled();
  expect(use).not.toHaveBeenCalled();
 });
 it('does not save or acknowledge a different underlying receipt after the previous workout action is tapped',async()=>{
  const f=fixture();await f.response({workoutProof:{...result,trace:undefined}});
  f.bridge.workoutResult.mockResolvedValue({...result,sessionId:'unexpected'});
  render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={vi.fn()} morningDate="2027-01-04"/>);
  await screen.findByRole('button',{name:'SAVE PREVIOUS WORKOUT HR'});
  await click('SAVE PREVIOUS WORKOUT HR');
  expect(f.bridge.acknowledgeWorkout).not.toHaveBeenCalled();
  expect((await readSensorDiary(f.storage)).records).toEqual([]);
  expect(screen.getByRole('alert')).toHaveTextContent(/changed/i);
 });
 it('explicitly clears an empty recovered receipt only after confirmation and never writes a reading',async()=>{
  const f=fixture(),use=vi.fn(),empty={...result,observedCount:0,trace:[],reason:'phone-relaunched'};
  await f.response({workoutProof:{...empty,trace:undefined}});
  f.bridge.workoutResult.mockResolvedValue(empty);
  const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  try{
   render(<StrapHeartRatePanel {...f} mode="morning" onMorningReading={use} morningDate="2027-01-04"/>);
   await screen.findByRole('button',{name:'DISCARD EMPTY WORKOUT CAPTURE…'});
   await click('DISCARD EMPTY WORKOUT CAPTURE…');expect(f.bridge.acknowledgeWorkout).not.toHaveBeenCalled();
   await click('DISCARD EMPTY WORKOUT CAPTURE…');expect(f.bridge.acknowledgeWorkout).toHaveBeenCalledWith({sessionId:result.sessionId});
   expect((await readSensorDiary(f.storage)).records).toEqual([]);
   expect(screen.getByRole('button',{name:'START SCAN'})).toBeEnabled();expect(use).not.toHaveBeenCalled();
  }finally{confirm.mockRestore();}
 });
});
