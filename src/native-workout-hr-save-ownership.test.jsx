import {describe,it,expect,vi,beforeEach} from 'vitest';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY,setWorkoutAutoPreference} from './native-sensor-source-preference.js';
import {readSensorDiary,saveWorkoutReading} from './performance-lab/sensor-diary.js';
import {prepareStrapProfileReplacement} from './performance-lab/strap-heart-rate-panel.jsx';
import {saveAutomaticWorkoutHR,clearAutoWorkoutMemory,ensureAutoWorkoutHR} from './native-workout-heart-rate.js';
const storage=(source='chest-strap',auto=true)=>{const disk={[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({workout:source,morning:'none',autoWorkout:auto})};return createNativeStorage({async write({values}){Object.assign(disk,values)}},disk);};
const strapRecord={active:false,sourceKind:'chest-strap',sessionId:'record-s',workoutId:'session',profileGeneration:null,startedAt:100000,elapsedMs:20000,reason:'ended-by-athlete',invalidCount:0,interruptions:1,observedCount:4,trace:[{offsetMs:1000,bpm:100,segment:0},{offsetMs:2000,bpm:120,segment:0},{offsetMs:12000,bpm:200,segment:1},{offsetMs:13000,bpm:180,segment:1}]};
const watchRecord={...strapRecord,sourceKind:'apple-watch',sessionId:'record-w',mode:'heart-rate',timingBasis:'watch-measured',sealed:true,transferComplete:true};
const strap=(record=strapRecord)=>({status:vi.fn(async()=>({phase:'connected',workoutProof:record})),workoutResult:vi.fn(async()=>record),acknowledgeWorkout:vi.fn(async()=>{}),close:vi.fn(async()=>{}),startWorkoutCapture:vi.fn()});
const watch=(record=watchRecord)=>({status:vi.fn(async()=>({reachable:true,capture:record})),sealSession:vi.fn(async()=>({capture:record})),discardSession:vi.fn(async()=>({capture:null})),beginSession:vi.fn()});
const noStrap=()=>({status:vi.fn(async()=>({phase:'idle',workoutProof:null}))});
const noWatch=()=>({status:vi.fn(async()=>({reachable:true,capture:null}))});
beforeEach(clearAutoWorkoutMemory);
describe('save actual stopped linked HR, independent of future preferences',()=>{
 it('keeps exact H10 recording after switching future automatic capture off',async()=>{
  const s=storage(),sb=strap(),wb=noWatch();
  await setWorkoutAutoPreference(s,false);
  await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb,startMs:99000,endMs:125000});
  expect((await readSensorDiary(s)).records).toMatchObject([{workoutId:'session',sourceKind:'chest-strap',workoutStartMs:99000,workoutEndMs:125000}]);
  expect(sb.acknowledgeWorkout).toHaveBeenCalledWith({sessionId:'record-s'});
  await ensureAutoWorkoutHR('next',{storage:s,strapBridge:sb,watchBridge:wb});
  expect(sb.startWorkoutCapture).not.toHaveBeenCalled();
 });
 it('keeps exact Watch HR after future automatic capture off, with same transfer proof',async()=>{
  const s=storage('apple-watch'),wb=watch();
  await setWorkoutAutoPreference(s,false);
  await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:noStrap(),watchBridge:wb,pause:async()=>{}});
  expect((await readSensorDiary(s)).records).toMatchObject([{workoutId:'session',sourceKind:'apple-watch'}]);
  expect(wb.sealSession).toHaveBeenCalledWith({sessionId:'record-w',requireTransferComplete:true});
  expect(wb.discardSession).toHaveBeenCalledWith({sessionId:'record-w'});
 });
 it('keeps an already-linked stopped source even if future preference now names none or another source',async()=>{
  for(const pref of ['none','apple-watch']){
   clearAutoWorkoutMemory();const s=storage(pref,true),sb=strap(),wb=noWatch();
   await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb});
   expect((await readSensorDiary(s)).records).toMatchObject([{sourceKind:'chest-strap',workoutId:'session'}]);
   expect(sb.acknowledgeWorkout).toHaveBeenCalledOnce();
  }
 });
 it('does not save or clear another workout or standalone capture',async()=>{
  const s=storage('none',false),sb=strap({...strapRecord,workoutId:'other'}),wb=watch({...watchRecord,workoutId:null});
  await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb,pause:async()=>{}});
  expect((await readSensorDiary(s)).records).toEqual([]);
  expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();expect(wb.discardSession).not.toHaveBeenCalled();
 });
 it('never chooses one of two conflicting linked HR sources without a clear owner',async()=>{
  const s=storage('chest-strap'),sb=strap(),wb=watch();
  await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb,pause:async()=>{}})).rejects.toThrow(/source|capture/i);
  expect((await readSensorDiary(s)).records).toEqual([]);
  expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();expect(wb.sealSession).not.toHaveBeenCalled();
 });
 it('does not acknowledge a swapped strap result',async()=>{
  const s=storage(),sb=strap(),wb=noWatch();sb.workoutResult.mockResolvedValue({...strapRecord,sessionId:'replacement'});
  await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb})).rejects.toThrow(/changed/);
  expect((await readSensorDiary(s)).records).toEqual([]);expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();
 });
 it('never saves a second conflicting source for a workout that already has a record',async()=>{
  const s=storage('apple-watch'),wb=watch();await saveWorkoutReading(strapRecord,s);
  await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:noStrap(),watchBridge:wb,pause:async()=>{}})).rejects.toThrow(/source|capture/i);
  expect((await readSensorDiary(s)).records).toHaveLength(1);
  expect(wb.sealSession).not.toHaveBeenCalled();expect(wb.discardSession).not.toHaveBeenCalled();
 });
});

it('does not start a new automatic HR session while a private pending checkpoint is unreadable',async()=>{
 const s=storage(),sb={status:vi.fn(async()=>({phase:'idle',checkpointFault:true,rememberedWorkoutDevice:true})),scan:vi.fn(),startWorkoutCapture:vi.fn()};
 await ensureAutoWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()});
 expect(sb.scan).not.toHaveBeenCalled();expect(sb.startWorkoutCapture).not.toHaveBeenCalled();
 await expect(prepareStrapProfileReplacement(sb)).rejects.toThrow(/finish and save|discard/i);
});

describe('exact linked receipt retry after private save or application restart',()=>{
 it('acknowledges already saved exact stopped receipt after volatile timer metadata is lost, retaining its original diary entry',async()=>{
  const s=storage(),sb=strap(),wb=noWatch();
  await saveWorkoutReading({...strapRecord,workoutStartMs:99000,workoutEndMs:125000,blockWindows:[{blockId:'bike',label:'Bike',startMs:100000,endMs:105000}]},s);
  const before=(await readSensorDiary(s)).records;
  clearAutoWorkoutMemory();
  await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb});
  expect((await readSensorDiary(s)).records).toEqual(before);
  expect(sb.acknowledgeWorkout).toHaveBeenCalledExactlyOnceWith({sessionId:'record-s'});
 });
 it('retains a changed receipt with identical session identity rather than acknowledging different observations',async()=>{
  const s=storage(),sb=strap({...strapRecord,trace:strapRecord.trace.map((p,i)=>i===2?{...p,bpm:p.bpm-5}:p)});
  await saveWorkoutReading(strapRecord,s);
  await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()})).rejects.toThrow(/different|changed/i);
  expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();
  expect((await readSensorDiary(s)).records[0].trace).toEqual(strapRecord.trace);
 });
 it('never clears a zero-observation pending receipt when a nonempty same-id diary record already exists',async()=>{
  const s=storage(),sb=strap({...strapRecord,observedCount:0,trace:[]});
  await saveWorkoutReading(strapRecord,s);
  await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()})).rejects.toThrow(/different|changed|capture/i);
  expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();
  expect((await readSensorDiary(s)).records).toHaveLength(1);
 });
 it('rejects a second linked source at the durable diary boundary even without automatic-save preflight',async()=>{
  const s=storage();await saveWorkoutReading(strapRecord,s);
  await expect(saveWorkoutReading(watchRecord,s)).rejects.toThrow(/different|already|capture/i);
  expect((await readSensorDiary(s)).records).toHaveLength(1);
 });
 it('atomic competing saves cannot both become linked heart-rate owners',async()=>{
  const s=storage();
  const results=await Promise.allSettled([saveWorkoutReading(strapRecord,s),saveWorkoutReading(watchRecord,s)]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect((await readSensorDiary(s)).records).toHaveLength(1);
 });
 it('does not conflate deliberately separate linked workouts or standalone records',async()=>{
  const s=storage();
  await saveWorkoutReading(strapRecord,s);
  await saveWorkoutReading({...watchRecord,workoutId:'later'},s);
  await saveWorkoutReading({...strapRecord,sessionId:'standalone-1',workoutId:null},s);
  await saveWorkoutReading({...strapRecord,sessionId:'standalone-2',workoutId:null},s);
  expect((await readSensorDiary(s)).records).toHaveLength(4);
 });
});

it('does not clear a terminal zero-packet Watch receipt when the same capture ID already has nonempty HR',async()=>{
 const s=storage('apple-watch'),wb=watch({...watchRecord,observedCount:0,trace:[]});
 await saveWorkoutReading(watchRecord,s);
 await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:noStrap(),watchBridge:wb,pause:async()=>{}})).rejects.toThrow(/capture|changed/i);
 expect(wb.discardSession).not.toHaveBeenCalled();
 expect((await readSensorDiary(s)).records).toHaveLength(1);
});
it('exact Watch receipt retry keeps already saved timer metadata and clears only its own session',async()=>{
 const s=storage('apple-watch'),wb=watch();
 await saveWorkoutReading({...watchRecord,workoutStartMs:99000,workoutEndMs:125000,blockWindows:[{blockId:'bike',label:'Bike',startMs:100000,endMs:105000}]},s);
 const before=(await readSensorDiary(s)).records;
 await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:noStrap(),watchBridge:wb,pause:async()=>{}});
 expect((await readSensorDiary(s)).records).toEqual(before);
 expect(wb.discardSession).toHaveBeenCalledExactlyOnceWith({sessionId:'record-w'});
});

it('historical summary reconciliation never closes an in-progress remembered strap scan',async()=>{
 const s=storage(),sb={status:vi.fn(async()=>({phase:'idle',workoutProof:null,rememberedWorkoutDevice:true})),scan:vi.fn(async()=>{}),close:vi.fn(async()=>{})};
 await ensureAutoWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()});
 expect(sb.scan).toHaveBeenCalledOnce();
 await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch(),cleanupAbandonedScan:false});
 expect(sb.close).not.toHaveBeenCalled();
 await saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()});
 expect(sb.close).toHaveBeenCalledOnce();
});

it('does not acknowledge an apparently empty strap result that now contains received observations',async()=>{
 const s=storage(),sb=strap({...strapRecord,observedCount:0,trace:[]});
 sb.workoutResult.mockResolvedValue(strapRecord);
 await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()})).rejects.toThrow(/changed/i);
 expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();
 expect((await readSensorDiary(s)).records).toEqual([]);
});
it('never acknowledges an empty stopped linked capture from another profile generation',async()=>{
 const s=storage(),sb=strap({...strapRecord,profileGeneration:'old-profile',observedCount:0,trace:[]}),wb=watch({...watchRecord,profileGeneration:'old-profile',observedCount:0,trace:[]});
 await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:noWatch()})).rejects.toThrow(/Profile changed/);
 await expect(saveAutomaticWorkoutHR('session',{storage:s,strapBridge:noStrap(),watchBridge:wb,pause:async()=>{}})).rejects.toThrow(/Profile changed/);
 expect(sb.acknowledgeWorkout).not.toHaveBeenCalled();expect(wb.discardSession).not.toHaveBeenCalled();
});

it('authoritative end rechecks a newly stopped capture after overlapping summary saw it active',async()=>{
 const s=storage(),sb=strap(),wb=noWatch();
 let release;
 const gate=new Promise(resolve=>{release=resolve;});
 sb.status.mockImplementationOnce(()=>gate);
 const preview=saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb,cleanupAbandonedScan:false});
 for(let i=0;i<20&&!sb.status.mock.calls.length;i++)await Promise.resolve();
 expect(sb.status).toHaveBeenCalledOnce();
 const end=saveAutomaticWorkoutHR('session',{storage:s,strapBridge:sb,watchBridge:wb,startMs:99000,endMs:125000});
 release({phase:'connected',workoutProof:{...strapRecord,active:true}});
 await Promise.all([preview,end]);
 expect((await readSensorDiary(s)).records).toMatchObject([{sourceKind:'chest-strap',workoutStartMs:99000,workoutEndMs:125000}]);
 expect(sb.acknowledgeWorkout).toHaveBeenCalledExactlyOnceWith({sessionId:'record-s'});
 expect(sb.status).toHaveBeenCalledTimes(2);
});
