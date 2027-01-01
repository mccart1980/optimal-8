import React from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {BarSpeedValidation,selectedBarTestFiles} from './bar-speed-validation.jsx';
const available={supported:true,activated:true,paired:true,watchInstalled:true,reachable:true};
const storage={get:async()=>({value:null}),compareAndSet:async()=>{}};
const rep=(meanMps,endS)=>({meanMps,peakMps:meanMps+.15,travelM:.3,endS});
const set=(id,lift,reps,lost=0)=>({id,lift,startedAt:1000,endedAt:20000,reps,complete:true,lost,verified:false,type:'wrist-bar-speed'});
const rawFor=(s,over={})=>({set:s,version:1,rate:100,data:'AAAAAAAAAAAAAA==',...over});
const traceFor=(over={})=>({version:1,sampleCount:2,invalidCount:0,truncated:false,data:'A'.repeat(64),...over});
const capture=(sets,extra={})=>({sessionId:'test-1',mode:'wrist-motion',active:true,watchState:'motion-ready',barSets:sets,...extra});
function fake(s=available){return {status:vi.fn(async()=>s),barSetFiles:vi.fn(async()=>({count:0,json:'{"sets":[]}'})),beginSession:vi.fn(async args=>{s={...available,capture:capture([])};return s;}),stopSession:vi.fn(async()=>({...available,capture:{...s.capture,active:false}}))};}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('standalone bar-speed validation',()=>{
 it('shows three lift cards and starts standalone wrist motion without a workout id',async()=>{const bridge=fake();render(<BarSpeedValidation bridge={bridge} storage={storage}/>);expect(screen.getByText('Bench press')).toBeTruthy();expect(screen.getByText('Squat')).toBeTruthy();expect(screen.getByText('Trap-bar deadlift')).toBeTruthy();fireEvent.click(await screen.findByText('START TEST'));await waitFor(()=>expect(bridge.beginSession).toHaveBeenCalledWith({mode:'wrist-motion'}));expect(await screen.findByText(/Ready · choose a lift/)).toBeTruthy();});
 it('does not start a second capture while a workout is active',async()=>{const bridge=fake({...available,capture:capture([],{workoutId:'existing',mode:'heart-rate'})});render(<BarSpeedValidation bridge={bridge} storage={storage}/>);await screen.findByText('Previous capture needs finishing');expect(screen.queryByText('START TEST')).toBeNull();expect(screen.queryByText('STOP PREVIOUS CAPTURE')).toBeNull();expect(bridge.beginSession).not.toHaveBeenCalled();});
 it('reports exactly first two only after count/quality passes, no mean for missing or lost reps',async()=>{const good=set('s','bench',[rep(.5,4),rep(.3,8),rep(.8,12)]),miss=set('m','squat',[rep(.5,4),rep(.6,8)]),lost=set('l','tbdl',[rep(.5,4),rep(.6,8),rep(.7,12)],1);render(<BarSpeedValidation bridge={fake({...available,capture:capture([good,miss,lost])})} storage={storage}/>);expect(await screen.findByText('First two: 0.40 m/s · estimate')).toBeTruthy();expect(screen.getByText('2 / 3 reps detected')).toBeTruthy();expect(screen.getByText(/Signal interrupted. No usable mean/)).toBeTruthy();expect(screen.getAllByText(/First two:/)).toHaveLength(1);});
 it('filters raw data by captured set IDs without exposing older records',()=>{const match=set('match','bench',[]),raw={sets:[rawFor(set('OLD','bench',[])),rawFor({...match,id:'MATCH'})]};expect(selectedBarTestFiles(raw,[match]).sets).toEqual([raw.sets[1]]);});
 it('does not offer export until matching raw data has arrived',async()=>{const bridge=fake({...available,capture:capture([set('s','bench',[rep(.5,4),rep(.4,8),rep(.6,12)])])});bridge.barSetFiles.mockResolvedValue({count:1,json:JSON.stringify({sets:[rawFor(set('OLD','bench',[]))]})});render(<BarSpeedValidation bridge={bridge} storage={storage}/>);await screen.findByText('First two: 0.45 m/s · estimate');expect(screen.queryByText(/EXPORT TEST FILE/)).toBeNull();});
});

it('shows motion evidence even with no accepted reps and never promotes experimental estimates',async()=>{
 const failed={...set('s','bench',[]),motionEvidence:{sampleCount:1000,movingSamples:250,peakAcceleration:3},filteredCandidates:[rep(.4,3),rep(.5,6),rep(.6,9)]};
 render(<BarSpeedValidation bridge={fake({...available,capture:capture([failed])})} storage={storage}/>);
 expect(await screen.findByText(/Movement detected · 1000 samples/)).toBeTruthy();expect(screen.getByText('0 / 3 reps detected')).toBeTruthy();expect(screen.getByText('Experimental count: 3 · not confirmed')).toBeTruthy();expect(screen.queryByText(/First two:/)).toBeNull();
});
it('shares cached current-session data directly without asynchronous native calls on the tap',async()=>{
 const s=set('s','bench',[]);const bridge=fake({...available,capture:capture([s],{active:false})});bridge.barSetFiles.mockResolvedValue({count:1,json:JSON.stringify({sets:[rawFor(s)]})});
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

it('keeps duplicate bench attempts distinct and reports the missing squat raw file and uncaptured trap-bar',()=>{
 const b1=set('b1','bench',[]),b2=set('b2','bench',[]),sq=set('sq','squat',[]);
 const rawFirst=rawFor({...b1,motionEvidence:{sourceComplete:true}},{sourceTrace:traceFor()});
 const rawSecond=rawFor(b2);
 const picked=selectedBarTestFiles({sets:[rawFirst,rawSecond]},[b1,b2,sq]);
 expect(picked.sets).toEqual([rawFirst,rawSecond]);
 expect(picked.captureSummary).toMatchObject({observedSets:3,rawFilesReceived:2,missingRawFiles:1,missingCompletedLifts:['squat','tbdl'],setStatus:[
  {lift:'bench',sourceTrace:'source-callbacks-captured',rawReceived:true},{lift:'bench',sourceTrace:'legacy-grid-only',rawReceived:true},{lift:'squat',sourceTrace:'not-received',rawReceived:false}
 ]});
});
it('does not count mismatched lift, duplicate raw ID, malformed or zero-row data as full raw completion',()=>{
 const b=set('b','bench',[]),sq=set('sq','squat',[]),d=set('d','tbdl',[]);
 const malformed=rawFor(sq,{data:'AQID'}),wrong=rawFor({...b,lift:'tbdl'}),duplicate=rawFor(b),empty=rawFor(d,{data:''});
 expect(selectedBarTestFiles({sets:[wrong,duplicate,duplicate,malformed,empty]},[b,sq,d]).captureSummary).toMatchObject({rawFilesReceived:1,missingRawFiles:2,missingCompletedLifts:['bench','squat','tbdl']});
 expect(selectedBarTestFiles({sets:[empty]},[d]).sets).toEqual([empty]); // retain failed-start evidence
});
it('distinguishes the original callback trace from an incomplete or unconfirmed trace without discarding raw readings',()=>{
 const a=set('a','bench',[]),b=set('b','squat',[]),d=set('d','tbdl',[]);
 const r=[rawFor(a,{sourceTrace:traceFor()}),rawFor(b,{sourceTrace:traceFor({invalidCount:1})}),rawFor(d,{sourceTrace:traceFor({sampleCount:3})})];
 const x=selectedBarTestFiles({sets:r},[a,b,d]);
 expect(x.sets).toEqual(r);
 expect(x.captureSummary.setStatus.map(s=>s.sourceTrace)).toEqual(['source-timing-not-confirmed','incomplete-source-trace','invalid-source-trace']);
});
it('labels partial export and warns before clearing a test with queued files',async()=>{
 const b1=set('b1','bench',[]),b2=set('b2','bench',[]),sq=set('sq','squat',[]);
 const bridge=fake({...available,capture:capture([b1,b2,sq],{active:false})});
 bridge.barSetFiles.mockResolvedValue({count:2,json:JSON.stringify({sets:[rawFor(b1),rawFor(b2)]})});
 bridge.discardSession=vi.fn();
 const confirm=vi.fn(()=>false);vi.stubGlobal('confirm',confirm);
 render(<BarSpeedValidation bridge={bridge} storage={storage}/>);
 expect(await screen.findByText('EXPORT TEST FILE · 2 (PARTIAL)')).toBeTruthy();
 expect(screen.getByText('Raw set files: 2 of 3 received.')).toBeTruthy();
 expect(screen.getByText(/Complete raw test missing: Squat, Trap-bar deadlift/)).toBeTruthy();
 fireEvent.click(screen.getByText('CLEAR TEST…'));
 expect(confirm).toHaveBeenCalledWith(expect.stringContaining('files still queued may be lost'));
 expect(bridge.discardSession).not.toHaveBeenCalled();
});
it('marks all three completed raw sets precisely without claiming rep speed accuracy',async()=>{
 const b=set('b','bench',[]),sq=set('sq','squat',[]),d=set('d','tbdl',[]);
 const bridge=fake({...available,capture:capture([b,sq,d],{active:false})});
 bridge.barSetFiles.mockResolvedValue({count:3,json:JSON.stringify({sets:[rawFor(b),rawFor(sq),rawFor(d)]})});
 render(<BarSpeedValidation bridge={bridge} storage={storage}/>);
 expect(await screen.findByText('EXPORT TEST FILE · 3')).toBeTruthy();
 expect(screen.getByText(/All three lifts have a completed raw capture. Rep count and speed remain unverified./)).toBeTruthy();
 expect(screen.queryByText(/First two:/)).toBeNull();
});
