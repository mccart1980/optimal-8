import {describe,it,expect,vi} from 'vitest';
import {normalizeWorkoutReading,normalizeMorningReading,saveWorkoutReading,readSensorDiary,emptySensorDiaryJSON,exportSensorDiaryJSON,normalizeWristTrialReading,SENSOR_DIARY_KEY} from './sensor-diary.js';
const workout={sessionId:'w',workoutId:'planned',sourceKind:'chest-strap',profileGeneration:null,startedAt:100000,elapsedMs:10000,active:false,reason:'ended-by-athlete',observedCount:4,invalidCount:0,interruptions:0,trace:[{offsetMs:0,bpm:100,segment:0},{offsetMs:1000,bpm:120,segment:0},{offsetMs:7000,bpm:140,segment:1},{offsetMs:8000,bpm:160,segment:1}]};
function store(){let raw=null;return {get:async()=>raw===null?null:{value:raw},compareAndSet:vi.fn(async(k,old,next)=>{if(raw!==old)throw Error('Changed');raw=next}),setRaw:v=>raw=v};}
describe('private sensors',()=>{
it('recomputes observed mean and peak across actual connected segments only',()=>{expect(normalizeWorkoutReading(workout)).toMatchObject({sampledCoverageMs:2000,missingCoverageMs:8000,meanSampledBpm:130,observedPeakBpm:160,interrupted:true});});
it('ordinary five-second Apple Watch readings are covered time; a real absence is still a gap',()=>{
 const at=[1000,6200,11300,16900,22400,27300],watch={...workout,sourceKind:'apple-watch',timingBasis:'watch-measured',elapsedMs:28000,confirmedMaxBpm:180,observedCount:at.length,trace:at.map((offsetMs,i)=>({offsetMs,bpm:165+i,segment:0}))};
 expect(normalizeWorkoutReading(watch)).toMatchObject({sampledCoverageMs:26300,atOrAbove90Ms:26300,interrupted:false});
 const gone={...watch,elapsedMs:60000,observedCount:3,trace:[{offsetMs:1000,bpm:165,segment:0},{offsetMs:6200,bpm:166,segment:0},{offsetMs:40000,bpm:170,segment:0}]};
 expect(normalizeWorkoutReading(gone)).toMatchObject({sampledCoverageMs:5200,missingCoverageMs:54800,interrupted:true});
 // the strap keeps its own tighter limit
 expect(normalizeWorkoutReading({...workout,observedCount:2,trace:[{offsetMs:0,bpm:100,segment:0},{offsetMs:6000,bpm:120,segment:0}]})).toMatchObject({sampledCoverageMs:0});
});
it('rejects wrong time basis, repeated timestamps and fabricated data',()=>{expect(()=>normalizeWorkoutReading({...workout,timingBasis:'watch-measured'})).toThrow();expect(()=>normalizeWorkoutReading({...workout,trace:[...workout.trace.slice(0,3),{...workout.trace[2]}]})).toThrow();});
it('save idempotent; generation change refuses old capture',async()=>{const s=store();await saveWorkoutReading(workout,s);await saveWorkoutReading(workout,s);expect((await readSensorDiary(s)).records).toHaveLength(1);expect(s.compareAndSet).toHaveBeenCalledTimes(1);expect(await exportSensorDiaryJSON(s)).not.toContain('profileGeneration');s.setRaw(emptySensorDiaryJSON());await expect(saveWorkoutReading(workout,s)).rejects.toThrow('Profile changed');});
it('rejects partial or impossible morning captures',()=>{const r={phase:'captured',quality:'unvalidated',sessionId:'m',profileGeneration:null,startedAt:1,recordElapsedMs:300000,observedMs:300000,intervalCount:300,rrRmssdMs:20,restingBpm:60,contactReported:true};expect(normalizeMorningReading(r)).toMatchObject({restingBpm:60});expect(()=>normalizeMorningReading({...r,observedMs:200000})).toThrow();});
it('wrist trial is always unverified and computes accepted estimates only',()=>{const t={id:'t',measuredAt:2,accepted:true,reason:'accepted',verified:false,type:'wrist-vertical-estimate',meanMps:0.5,peakMps:0.8,travelM:0.5,durationS:1};const raw={active:false,sourceKind:'apple-watch',profileGeneration:null,sessionId:'v',startedAt:1,reason:'ended-by-athlete',motionTrials:[t]};expect(normalizeWristTrialReading(raw)).toMatchObject({meanAcceptedWristMps:.5,quality:'unverified'});expect(()=>normalizeWristTrialReading({...raw,motionTrials:[{...t,verified:true}]})).toThrow();});
});
