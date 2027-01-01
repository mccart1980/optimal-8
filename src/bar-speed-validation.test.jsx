import React from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {BarSpeedValidation,selectedBarTestFiles} from './bar-speed-validation.jsx';
const available={supported:true,activated:true,paired:true,watchInstalled:true,reachable:true};
const storage={get:async()=>({value:null}),compareAndSet:async()=>{}};
const rep=(meanMps,endS)=>({meanMps,peakMps:meanMps+.15,travelM:.3,endS});
const set=(id,lift,reps,lost=0)=>({id,lift,startedAt:1000,endedAt:20000,reps,complete:true,lost,verified:false,type:'wrist-bar-speed'});
const capture=(sets,extra={})=>({sessionId:'test-1',mode:'wrist-motion',active:true,watchState:'motion-ready',barSets:sets,...extra});
function fake(s=available){return {status:vi.fn(async()=>s),barSetFiles:vi.fn(async()=>({count:0,json:'{"sets":[]}'})),beginSession:vi.fn(async args=>{s={...available,capture:capture([])};return s;}),stopSession:vi.fn(async()=>({...available,capture:{...s.capture,active:false}}))};}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('standalone bar-speed validation',()=>{
 it('shows three lift cards and starts standalone wrist motion without a workout id',async()=>{const bridge=fake();render(<BarSpeedValidation bridge={bridge} storage={storage}/>);expect(screen.getByText('Bench press')).toBeTruthy();expect(screen.getByText('Squat')).toBeTruthy();expect(screen.getByText('Trap-bar deadlift')).toBeTruthy();fireEvent.click(await screen.findByText('START TEST'));await waitFor(()=>expect(bridge.beginSession).toHaveBeenCalledWith({mode:'wrist-motion'}));expect(await screen.findByText(/Ready · choose a lift/)).toBeTruthy();});
 it('does not start a second capture while a workout is active',async()=>{const bridge=fake({...available,capture:capture([],{workoutId:'existing',mode:'heart-rate'})});render(<BarSpeedValidation bridge={bridge} storage={storage}/>);await screen.findByText('Previous capture needs finishing');expect(screen.queryByText('START TEST')).toBeNull();expect(screen.queryByText('STOP PREVIOUS CAPTURE')).toBeNull();expect(bridge.beginSession).not.toHaveBeenCalled();});
 it('reports exactly first two only after count/quality passes, no mean for missing or lost reps',async()=>{const good=set('s','bench',[rep(.5,4),rep(.3,8),rep(.8,12)]),miss=set('m','squat',[rep(.5,4),rep(.6,8)]),lost=set('l','tbdl',[rep(.5,4),rep(.6,8),rep(.7,12)],1);render(<BarSpeedValidation bridge={fake({...available,capture:capture([good,miss,lost])})} storage={storage}/>);expect(await screen.findByText('First two: 0.40 m/s · estimate')).toBeTruthy();expect(screen.getByText('2 / 3 reps detected')).toBeTruthy();expect(screen.getByText(/Signal interrupted. No usable mean/)).toBeTruthy();expect(screen.getAllByText(/First two:/)).toHaveLength(1);});
 it('filters raw data by captured set IDs without exposing older records',()=>{const raw={sets:[{set:{id:'OLD'}},{set:{id:'MATCH'},data:'AQID'}]};expect(selectedBarTestFiles(raw,[{id:'match'}]).sets).toEqual([raw.sets[1]]);});
 it('does not offer export until matching raw data has arrived',async()=>{const bridge=fake({...available,capture:capture([set('s','bench',[rep(.5,4),rep(.4,8),rep(.6,12)])])});bridge.barSetFiles.mockResolvedValue({count:1,json:JSON.stringify({sets:[{set:{id:'OLD'}}]})});render(<BarSpeedValidation bridge={bridge} storage={storage}/>);await screen.findByText('First two: 0.45 m/s · estimate');expect(screen.queryByText(/EXPORT TEST FILE/)).toBeNull();});
});

it('shows motion evidence even with no accepted reps and never promotes experimental estimates',async()=>{
 const failed={...set('s','bench',[]),motionEvidence:{sampleCount:1000,movingSamples:250,peakAcceleration:3},filteredCandidates:[rep(.4,3),rep(.5,6),rep(.6,9)]};
 render(<BarSpeedValidation bridge={fake({...available,capture:capture([failed])})} storage={storage}/>);
 expect(await screen.findByText(/Movement detected · 1000 samples/)).toBeTruthy();expect(screen.getByText('0 / 3 reps detected')).toBeTruthy();expect(screen.getByText('Experimental count: 3 · not confirmed')).toBeTruthy();expect(screen.queryByText(/First two:/)).toBeNull();
});
it('shares cached current-session data directly without asynchronous native calls on the tap',async()=>{
 const s=set('s','bench',[]);const bridge=fake({...available,capture:capture([s],{active:false})});bridge.barSetFiles.mockResolvedValue({count:1,json:JSON.stringify({sets:[{set:{id:'s'},data:'AQID'}]})});
 const share=vi.fn(async()=>{});vi.stubGlobal('navigator',Object.assign(Object.create(navigator),{canShare:()=>true,share}));render(<BarSpeedValidation bridge={bridge} storage={storage}/>);const button=await screen.findByText(/EXPORT TEST FILE/);const polls=bridge.status.mock.calls.length;fireEvent.click(button);expect(share).toHaveBeenCalledOnce();expect(bridge.status.mock.calls.length).toBe(polls);expect(await screen.findByText('Test file shared.')).toBeTruthy();
});

it('distinguishes legacy reference loss from actual source loss, withholding both means',async()=>{
 const evidence={sampleCount:1000,movingSamples:240,peakAcceleration:3,sourceComplete:true,sourceGapCount:0,anchorLossCount:1};
 const old={...set('anchor','bench',[rep(.4,3),rep(.5,6),rep(.6,9)],1),motionEvidence:evidence,filteredCandidates:[rep(.4,3),rep(.5,6),rep(.6,9)]};
 const gap={...set('gap','squat',[rep(.4,3),rep(.5,6),rep(.6,9)]),motionEvidence:{...evidence,sourceComplete:false,sourceGapCount:1,anchorLossCount:0}};
 render(<BarSpeedValidation bridge={fake({...available,capture:capture([old,gap])})} storage={storage}/>);
 expect(await screen.findByText(/legacy tracking lost its reference/)).toBeTruthy();
 expect(screen.getByText(/Motion data incomplete. No usable mean/)).toBeTruthy();
 expect(screen.getByText('Experimental count: 3 · not confirmed')).toBeTruthy();
 expect(screen.queryByText(/First two:/)).toBeNull();
});

it('withholds individual and first-two speeds for a known standalone source gap before and after completion',async()=>{
 const e={sampleCount:1000,movingSamples:240,peakAcceleration:3,sourceGapCount:1,anchorLossCount:0};
 const gap={...set('gap','bench',[rep(.4,3),rep(.5,6)]),complete:false,motionEvidence:e};
 const final={...set('final','squat',[rep(.4,3),rep(.5,6),rep(.6,9)]),motionEvidence:{...e,sourceComplete:false},filteredCandidates:[rep(.5,3)]};
 const control={...set('control','tbdl',[rep(.7,3)]),complete:false,motionEvidence:{...e,sourceGapCount:0}};
 render(<BarSpeedValidation bridge={fake({...available,capture:capture([final],{barProgress:[gap,control]})})} storage={storage}/>);
 expect((await screen.findAllByText(/Motion data incomplete. No usable mean/))).toHaveLength(2);
 expect(screen.queryByText(/0\.40 m\/s|0\.50 m\/s|0\.60 m\/s|First two:|Experimental count:/)).toBeNull();
 expect(screen.getByText(/0\.70 m\/s · provisional/)).toBeTruthy();
});

it('keeps motion evidence but withholds any number for malformed raw capture timing or reps',async()=>{
 const e={sampleCount:1000,movingSamples:200,sourceComplete:true,sourceGapCount:0};
 const bad={...set('bad','bench',[rep(.4,3),rep(.5,6),rep(.6,9)]),endedAt:undefined,motionEvidence:e};
 const negative={...set('negative','squat',[rep(.5,-.5),rep(.5,6),rep(.5,9)]),motionEvidence:e};
 const invalid={...set('invalid','tbdl',[rep(.7,3),{...rep(.8,6),meanMps:'0.80'}]),complete:false,motionEvidence:e};
 render(<BarSpeedValidation bridge={fake({...available,capture:capture([bad,negative],{barProgress:[invalid]})})} storage={storage}/>);
 expect(await screen.findAllByText(/Invalid motion timing or rep data/)).toHaveLength(3);
 expect(screen.getAllByText(/Movement detected · 1000 samples/)).toHaveLength(3);
 expect(screen.queryByText(/First two:|m\/s/)).toBeNull();
});
