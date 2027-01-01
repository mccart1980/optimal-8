import {describe,it,expect,vi,beforeEach} from 'vitest';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY,readWorkoutAutoPreference,setWorkoutAutoPreference,selectNativeSensorSource,readWorkoutFitnessPreference,setWorkoutFitnessPreference} from './native-sensor-source-preference.js';
import {SENSOR_DIARY_KEY,normalizeWorkoutReading,readSensorDiary} from './performance-lab/sensor-diary.js';
import {ensureAutoWorkoutHR,endAutoWorkoutStart,saveAutomaticWorkoutHR,clearAutoWorkoutMemory,metricsForWindow,hrTracePaths,openHRBlock,finishHRBlock,hrWindowsFor,liveWorkoutBlockReadout,returnHRBlock,STRAP_RETRY_MS,saveLinkedBarSpeed,saveReceivedWatchWorkout,validSuspendedHRClock} from './native-workout-heart-rate.js';
function storage(source='chest-strap',auto=true){const disk={[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({workout:source,morning:'none',autoWorkout:auto})};return createNativeStorage({async write({values}){Object.assign(disk,values)}},disk);}
const record={active:false,sourceKind:'chest-strap',sessionId:'reading',workoutId:'session',profileGeneration:null,startedAt:100000,elapsedMs:20000,reason:'ended-by-athlete',invalidCount:0,interruptions:1,observedCount:4,trace:[{offsetMs:1000,bpm:100,segment:0},{offsetMs:2000,bpm:120,segment:0},{offsetMs:12000,bpm:200,segment:1},{offsetMs:13000,bpm:180,segment:1}]};
beforeEach(clearAutoWorkoutMemory);
describe('linked automatic HR',()=>{
 it('is explicitly opt-in and retains that flag when source changes',async()=>{const s=storage('chest-strap',false);await setWorkoutAutoPreference(s,true);await selectNativeSensorSource({storage:s,kind:'workout',source:'apple-watch',prepare:async()=>{}});expect(readWorkoutAutoPreference((await s.get(SENSOR_SOURCE_PREFERENCE_KEY)).value)).toBe(true);});
 it('starts one linked strap capture only after connection, never an Apple Fitness workout',async()=>{const s=storage();let proof=null;const strapBridge={status:vi.fn(async()=>({phase:'connected',workoutProof:proof})),startWorkoutCapture:vi.fn(async args=>{proof={workoutId:args.workoutId,active:true};})};const watchBridge={status:vi.fn(async()=>({capture:null}))};await Promise.all([ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge}),ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge})]);expect(strapBridge.startWorkoutCapture).toHaveBeenCalledTimes(1);expect(strapBridge.startWorkoutCapture.mock.calls[0][0]).toMatchObject({workoutId:'session',rememberWorkoutDevice:true});await endAutoWorkoutStart('session');await ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge});expect(strapBridge.startWorkoutCapture).toHaveBeenCalledTimes(1);});
 it('never substitutes another source when remembered strap unavailable',async()=>{const s=storage();const strapBridge={status:vi.fn(async()=>({phase:'idle',rememberedWorkoutDevice:true})),scan:vi.fn(async()=>{}),startWorkoutCapture:vi.fn()};const watchBridge={status:vi.fn()};await ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge});await ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge});expect(strapBridge.scan).toHaveBeenCalledExactlyOnceWith({rememberedWorkoutDevice:true});expect(strapBridge.startWorkoutCapture).not.toHaveBeenCalled();expect(watchBridge.status).not.toHaveBeenCalled();});
 it('saves actual completed timer window without copying whole workout average, preserves missing samples',async()=>{const s=storage();const strapBridge={status:vi.fn(async()=>({workoutProof:{...record,observedCount:4}})),workoutResult:vi.fn(async()=>record),acknowledgeWorkout:vi.fn(async()=>{})};finishHRBlock(openHRBlock({workoutId:'session',blockId:'bike',label:'Bike'},100000),105000);await saveAutomaticWorkoutHR('session',{storage:s,strapBridge,watchBridge:{},startMs:99000,endMs:125000});const {records}=await readSensorDiary(s);expect(records).toHaveLength(1);expect(records[0].blockWindows).toHaveLength(1);expect(metricsForWindow(records[0],100000,105000)).toEqual({mean:110,peak:120,coverage:.2});expect(metricsForWindow(records[0],104000,109000)).toEqual({mean:null,peak:null,coverage:0});expect(hrTracePaths(records[0])).toHaveLength(2);expect(strapBridge.acknowledgeWorkout).toHaveBeenCalledOnce();});
 it('shows automatic block measurements from the matching active source only',async()=>{const s=storage();finishHRBlock(openHRBlock({workoutId:'session',blockId:'bike',label:'Bike'},100000),105000);const strapBridge={status:vi.fn(async()=>({phase:'connected',workoutProof:record})),workoutTimerWindow:vi.fn(async()=>({...record,trace:record.trace.slice(0,2)}))};const result=await liveWorkoutBlockReadout('session','bike',{storage:s,strapBridge,watchBridge:{status:async()=>({capture:null})}});expect(result[0].metrics).toEqual({mean:110,peak:120,coverage:.2});expect(strapBridge.workoutTimerWindow).toHaveBeenCalledExactlyOnceWith({workoutId:'session',startMs:100000,endMs:105000});expect(await liveWorkoutBlockReadout('session','other',{storage:s,strapBridge,watchBridge:{}})).toEqual([]);});
 it('does not invent block windows or readings without a stopped linked capture',async()=>{const s=storage();finishHRBlock(openHRBlock({workoutId:'session',blockId:'bike'},100000),99999);expect(hrWindowsFor('session')).toEqual([]);const strapBridge={status:vi.fn(async()=>({workoutProof:{...record,workoutId:'other'}})),workoutResult:vi.fn()};await saveAutomaticWorkoutHR('session',{storage:s,strapBridge,watchBridge:{}});expect(strapBridge.workoutResult).not.toHaveBeenCalled();});
 it('accepts a native continuous clock through sleep and rejects a shifted or missing wall clock anchor',()=>{
  const start={wallMs:100000,continuousMs:10000};
  expect(validSuspendedHRClock(start,{wallMs:700000,continuousMs:610000},100000,500000)).toBe(true);
  expect(validSuspendedHRClock(start,{wallMs:760000,continuousMs:610000},100000,500000)).toBe(false);
  expect(validSuspendedHRClock(null,{wallMs:700000,continuousMs:610000},100000,500000)).toBe(false);
 });
 it('keeps a timer window when the phone was locked or another app was open, and drops a paused one',()=>{
  const now=Date.now(),open=()=>({workoutId:'session',blockId:'bike',label:'Bike',startMs:now-600000,monotonicStart:0});
  // still running on return: finishes later as normal, even though the page's own clock slept
  const back=returnHRBlock(open(),{run:true},now+60000);expect(back).toMatchObject({startMs:now-600000,away:true});
  finishHRBlock(back,now);expect(hrWindowsFor('session')).toEqual([{blockId:'bike',label:'Bike',startMs:now-600000,endMs:now}]);
  // ran out while away: it ends when the timer did, not when the athlete looked
  expect(returnHRBlock(open(),{run:false,done:true},now-120000)).toBeNull();expect(hrWindowsFor('session')[1]).toMatchObject({endMs:now-120000});
  expect(returnHRBlock(open(),{run:false,done:false},null)).toBeNull();expect(returnHRBlock(null,{run:true},now)).toBeNull();expect(hrWindowsFor('session')).toHaveLength(2);
 });
 const watchCap=(trace,x={})=>({sessionId:'w',mode:'heart-rate',workoutId:'session',sourceKind:'apple-watch',profileGeneration:null,startedAt:100000,elapsedMs:60000,active:false,sealed:true,reason:'ended-by-athlete',timingBasis:'watch-measured',invalidCount:0,interruptions:0,observedCount:trace.length,trace:[...trace],...x});
 it('waits for explicit final sequence acknowledgement after queued Watch readings arrive',async()=>{
  const s=storage('apple-watch'),trace=[1000,6000,11000].map(o=>({offsetMs:o,bpm:120,segment:1}));let sealed=false,t=0;
  const watchBridge={status:vi.fn(async()=>({capture:watchCap(trace,{transferComplete:t>=8})})),sealSession:vi.fn(async()=>{sealed=true;return {capture:watchCap(trace,{transferComplete:true})};}),discardSession:vi.fn(async()=>({capture:null}))};
  const pause=async()=>{t++;if(t===2||t===5)for(const o of [5000,10000])if(!sealed)trace.push({offsetMs:trace.at(-1).offsetMs+o,bpm:160,segment:1});};
  await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:{},watchBridge,pause});
  expect((await readSensorDiary(s)).records[0]).toMatchObject({observedCount:7,observedPeakBpm:160});expect(t).toBe(8);expect(watchBridge.sealSession).toHaveBeenCalledWith({sessionId:'w',requireTransferComplete:true});
 });
 it('preserves unacknowledged empty or partial Watch capture even after prolonged silence',async()=>{
  for(const trace of [[],[{offsetMs:1000,bpm:120,segment:0}]]){const s=storage('apple-watch');let capture=watchCap(trace,{transferComplete:false,fitnessFinishRequested:true});const watchBridge={status:vi.fn(async()=>({reachable:false,capture})),sealSession:vi.fn(),discardSession:vi.fn(),beginSession:vi.fn()};
   await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:{},watchBridge,pause:async()=>{}});
   expect(watchBridge.discardSession).not.toHaveBeenCalled();expect(watchBridge.sealSession).not.toHaveBeenCalled();expect((await readSensorDiary(s)).records).toEqual([]);}
 });
 it('clears only an acknowledged complete empty Watch capture so the next workout can record',async()=>{
  const s=storage('apple-watch');let capture=watchCap([],{transferComplete:true});const watchBridge={status:vi.fn(async()=>({reachable:true,capture})),sealSession:vi.fn(),discardSession:vi.fn(async()=>{capture=null;return {capture:null};}),beginSession:vi.fn(async a=>({capture:{...a,active:true}}))};
  await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:{},watchBridge,pause:async()=>{}});expect(watchBridge.discardSession).toHaveBeenCalledWith({sessionId:'w',requireTransferComplete:true});expect(watchBridge.sealSession).not.toHaveBeenCalled();
  await ensureAutoWorkoutHR('tomorrow',{storage:s,strapBridge:{status:async()=>({workoutProof:null})},watchBridge});expect(watchBridge.beginSession).toHaveBeenCalledOnce();
 });
 it('Watch auto HR remains automatic; Fitness only after a separate explicit preference and personal native capability',async()=>{
  for(const [workoutId,enabled,fitnessAvailable,expected] of [['default',false,true,false],['allowed',true,true,true],['beta',true,false,false],['deferred',true,true,false]]) {
   const s=storage('apple-watch');if(enabled)await setWorkoutFitnessPreference(s,true);
   const watchBridge={status:vi.fn(async()=>({reachable:true,fitnessAvailable,capture:null})),beginSession:vi.fn(async a=>({capture:{...a,active:true}}))};
   await ensureAutoWorkoutHR(workoutId,{storage:s,strapBridge:{status:async()=>({workoutProof:null})},watchBridge,allowFitness:workoutId!=='deferred'});
   expect(watchBridge.beginSession).toHaveBeenCalledOnce();expect(watchBridge.beginSession.mock.calls[0][0].fitnessOptIn===true).toBe(expected);
   await setWorkoutAutoPreference(s,false);expect(readWorkoutFitnessPreference((await s.get(SENSOR_SOURCE_PREFERENCE_KEY)).value)).toBe(false);
  }
 });
 it('looks again for a strap put on after the start, and reads the diary only when about to act',async()=>{
  const s=storage(),get=vi.spyOn(s,'get'),clock=vi.spyOn(Date,'now');let t=1e12;clock.mockImplementation(()=>t);
  const strapBridge={status:vi.fn(async()=>({phase:'connection-timeout',rememberedWorkoutDevice:true})),scan:vi.fn(async()=>{})};
  const look=()=>ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge:{}});
  await look();t+=1500;await look();expect(strapBridge.scan).toHaveBeenCalledTimes(1);t+=STRAP_RETRY_MS;await look();expect(strapBridge.scan).toHaveBeenCalledTimes(2);
  get.mockClear();strapBridge.status.mockResolvedValue({phase:'connected',workoutProof:{active:true}});for(let i=0;i<20;i++){t+=1500;await look();}
  expect(get.mock.calls.filter(([k])=>k===SENSOR_DIARY_KEY)).toHaveLength(0);clock.mockRestore();
 });
 it('records the strap beside bar speed, and keeps the sets when the workout ends',async()=>{
  const s=storage(),set={id:'s1',lift:'bench',startedAt:120000,endedAt:140000,lost:0,verified:false,type:'wrist-bar-speed',reps:[{meanMps:.4,peakMps:.6,travelM:.3,endS:5}]};
  let capture=watchCap([],{mode:'wrist-motion',active:true,barSets:[]});
  const watchBridge={status:vi.fn(async()=>({capture})),sealSession:vi.fn(async()=>({capture})),discardSession:vi.fn(async()=>{capture=null;return {capture:null};})};
  const strapBridge={status:vi.fn(async()=>({phase:'connected',workoutProof:null})),startWorkoutCapture:vi.fn(async()=>{})};
  await ensureAutoWorkoutHR('session',{storage:s,strapBridge,watchBridge});expect(strapBridge.startWorkoutCapture).toHaveBeenCalledOnce();
  capture={...capture,active:false,transferComplete:false};let t=0;await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{if(++t===8)capture={...capture,barSets:[set],transferComplete:true};}});
  expect(t).toBe(8);expect(watchBridge.sealSession).toHaveBeenCalledWith({sessionId:'w',requireTransferComplete:true});
  expect((await readSensorDiary(s)).records[0]).toMatchObject({kind:'bar-speed',workoutId:'session',barSets:[{id:'s1',lift:'bench'}]});expect(capture).toBeNull();
  capture=watchCap([],{mode:'wrist-motion',barSets:[],workoutId:'other'});await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{}});expect(capture).not.toBeNull();
 });

 it('never auto seals or discards a quiet linked wrist capture until the exact final sequence receipt',async()=>{
  const s=storage(),raw=watchCap([],{mode:'wrist-motion',active:false,barSets:[],transferComplete:false});
  const watchBridge={status:vi.fn(async()=>({capture:raw,reachable:true})),retryTransfer:vi.fn(async()=>({capture:raw})),sealSession:vi.fn(),discardSession:vi.fn()};
  let polls=0;await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{polls++;}});
  expect(polls).toBe(12);expect(watchBridge.retryTransfer).toHaveBeenCalledWith({sessionId:'w'});
  expect(watchBridge.sealSession).not.toHaveBeenCalled();expect(watchBridge.discardSession).not.toHaveBeenCalled();
  expect((await readSensorDiary(s)).records).toEqual([]);
 });
 it('only clears an exactly acknowledged empty wrist capture with no unfinished set request',async()=>{
  const s=storage();let capture=watchCap([],{mode:'wrist-motion',active:false,barSets:[],transferComplete:true,unresolvedBarAttempts:0});
  const watchBridge={status:vi.fn(async()=>({capture})),sealSession:vi.fn(),discardSession:vi.fn(async()=>({capture:null}))};
  for(const pending of [{unresolvedBarAttempts:1},{barProgress:[{id:'unfinished',complete:false}]}]){
   const original=capture;capture={...original,...pending};
   await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{}});
   expect(watchBridge.discardSession).not.toHaveBeenCalled();expect(watchBridge.sealSession).not.toHaveBeenCalled();capture=original;
  }
  // A final request that never started is simply not done, not indefinitely pending.
  capture={...capture,barRequest:{id:'never-started'},unresolvedBarAttempts:0};
  await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{}});
  expect(watchBridge.discardSession).toHaveBeenCalledWith({sessionId:'w',requireTransferComplete:true});
  expect((await readSensorDiary(s)).records).toEqual([]);
 });
 it('saves an explicitly ended zero-rep motion attempt as a diagnostic, not an absent set or mean',async()=>{
  const s=storage(),set={id:'z',lift:'bench',startedAt:120000,endedAt:140000,lost:0,verified:false,type:'wrist-bar-speed',complete:true,reps:[],motionEvidence:{sampleCount:600,movingSamples:150,peakAcceleration:5,sourceComplete:true,sourceGapCount:0,anchorLossCount:0}};
  let capture=watchCap([],{mode:'wrist-motion',active:false,barSets:[set],transferComplete:true,unresolvedBarAttempts:0});
  const watchBridge={status:vi.fn(async()=>({capture})),sealSession:vi.fn(async()=>({capture})),discardSession:vi.fn(async()=>{capture=null;return {capture:null};})};
  await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{}});
  expect((await readSensorDiary(s)).records[0]).toMatchObject({kind:'bar-speed',quality:'unverified',displayOnly:true,barSets:[{id:'z',reps:[],motionEvidence:{sampleCount:600,movingSamples:150}}]});
 });

 it('does not treat a different capture of the same workout as the requested wrist receipt',async()=>{
  const s=storage();let capture=watchCap([],{mode:'wrist-motion',active:false,barSets:[],transferComplete:false});
  const watchBridge={status:vi.fn(async()=>({capture})),sealSession:vi.fn(),discardSession:vi.fn()};
  await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{capture={...capture,sessionId:'new',transferComplete:true};}});
  expect(watchBridge.sealSession).not.toHaveBeenCalled();expect(watchBridge.discardSession).not.toHaveBeenCalled();
 });
 it('allows the next real H10 workout beside a previous wrist capture awaiting receipt',async()=>{
  const s=storage(),watchBridge={status:vi.fn(async()=>({capture:watchCap([],{mode:'wrist-motion',workoutId:'previous-wrist',active:false,transferComplete:false})}))};
  const strapBridge={status:vi.fn(async()=>({phase:'connected',workoutProof:null})),startWorkoutCapture:vi.fn(async()=>{})};
  await ensureAutoWorkoutHR('new-h10',{storage:s,strapBridge,watchBridge});
  expect(strapBridge.startWorkoutCapture).toHaveBeenCalledWith(expect.objectContaining({workoutId:'new-h10'}));
 });

 it('saves exact Watch HR without closing ambiguous bar data, then preserves completed sets on explicit recovery',async()=>{
  const s=storage('apple-watch'),trace=[1000,6000,11000].map(o=>({offsetMs:o,bpm:120,segment:0}));
  const set={id:'known-A',lift:'bench',startedAt:120000,endedAt:140000,lost:0,verified:false,type:'wrist-bar-speed',complete:true,reps:[]};
  let capture=watchCap(trace,{transferComplete:true,unresolvedBarAttempts:1,barSets:[set]});
  const strapBridge={status:vi.fn(async()=>({workoutProof:null}))};
  const watchBridge={status:vi.fn(async()=>({capture,reachable:true})),sealSession:vi.fn(async()=>({capture:{...capture,sealed:true}})),discardSession:vi.fn(async()=>{capture=null;return {capture:null};})};
  expect(await saveAutomaticWorkoutHR('session',{storage:s,strapBridge,watchBridge,pause:async()=>{}})).toEqual({pendingBar:true});
  const before=(await readSensorDiary(s)).records;
  expect(before).toHaveLength(1);expect(before[0]).toMatchObject({kind:'workout-heart-rate',workoutId:'session',observedCount:3});
  expect(watchBridge.sealSession).not.toHaveBeenCalled();expect(watchBridge.discardSession).not.toHaveBeenCalled();
  await saveReceivedWatchWorkout('session',{storage:s,strapBridge,watchBridge,sessionId:'w',confirmed:true,pause:async()=>{}});
  const after=(await readSensorDiary(s)).records;
  expect(after.find(r=>r.kind==='workout-heart-rate')).toEqual(before[0]);
  expect(after.find(r=>r.kind==='bar-speed')).toMatchObject({barSets:[{id:'known-A',complete:true}]});
  expect(after).toHaveLength(2);expect(capture).toBeNull();
 });
 it('keeps a wrist capture with a completed A and ambiguous B pending rather than silently sealing either',async()=>{
  const s=storage(),capture=watchCap([],{mode:'wrist-motion',active:false,transferComplete:true,unresolvedBarAttempts:1,barSets:[{id:'A',lift:'bench',startedAt:120000,endedAt:140000,lost:0,verified:false,type:'wrist-bar-speed',complete:true,reps:[]}]});
  const watchBridge={status:vi.fn(async()=>({capture})),sealSession:vi.fn(),discardSession:vi.fn()};
  expect(await saveLinkedBarSpeed('session',{storage:s,watchBridge,pause:async()=>{}})).toEqual({pendingBar:true});
  expect(watchBridge.sealSession).not.toHaveBeenCalled();expect(watchBridge.discardSession).not.toHaveBeenCalled();
  expect((await readSensorDiary(s)).records).toEqual([]);
 });
});
