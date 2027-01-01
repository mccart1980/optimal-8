import {describe,it,expect} from 'vitest';
import {fixedFirstTwoPoints,comparableFixedFirstTwoSeries} from './bar-speed-history-proof.js';
const fixture=(date='2027-01-04',dk='mSw1-mon',kg=100,vels=[.42,.52,.8])=>{
 const start=Date.parse(date+'T08:00:00Z'),workoutId='fixed:'+date+':'+dk,exerciseId='squat',setIndex=0;
 const set={id:'set-'+date,type:'wrist-bar-speed',verified:false,complete:true,lift:'squat',lost:0,startedAt:start+60_000,endedAt:start+80_000,
  link:{id:'link-'+date,workoutId,exerciseId,setIndex,loadKg:kg,lift:'squat',requestedAt:start+55_000},
  motionEvidence:{sampleCount:1900,movingSamples:1100,peakAcceleration:4,sourceComplete:true,sourceGapCount:0,anchorLossCount:0},
  reps:vels.map((meanMps,i)=>({meanMps,peakMps:meanMps+.25,travelM:.45,endS:4+i*3}))};
 const record={kind:'bar-speed',sourceKind:'apple-watch',quality:'unverified',displayOnly:true,profileGeneration:'profile-A',workoutId,barSets:[set]};
 const diary={version:1,generation:'profile-A',records:[record]};
 const log={[dk+'-actual-start']:{ts:start,d:date},[dk+'-wkend']:{ts:start+150_000},
  [dk+'-'+exerciseId]:{d:date,sets:[{w:String(kg),r:String(vels.length),ok:true,loggedAt:start+85_000,watchAttemptId:set.link.id}]}};
 return {diary,record,set,log,dk};
};
const from=f=>fixedFirstTwoPoints(f.diary,f.log);
describe('development-only fixed first-two diagnostic history join',()=>{
 it('uses chronological first two only and keeps exact workout/load/date',()=>{
  const f=fixture(),[p]=from(f);
  expect(p).toMatchObject({date:'2027-01-04',exerciseId:'squat',setIndex:0,loadKg:100,loggedReps:3,quality:'unverified',displayOnly:true});
  expect(p.meanMps).toBeCloseTo(.47);
 });
 it('refuses edited, different loads/reps, incomplete and nonmatching date logs',()=>{
  for(const patch of [{w:'105'},{r:'4'},{ok:false},{loggedAt:1},{loggedAt:undefined}]){
   const f=fixture();Object.assign(f.log[f.dk+'-squat'].sets[0],patch);expect(from(f)).toEqual([]);
  }
  const f=fixture();f.log[f.dk+'-squat'].d='2027-01-11';expect(from(f)).toEqual([]);
  for(const field of ['-actual-start','-wkend']){const x=fixture();delete x.log[x.dk+field];expect(from(x)).toEqual([]);}
 });
 it('refuses source-incomplete, unknown clock, legacy, invalid links and other profiles',()=>{
  for(const patch of [{sourceComplete:false},{sourceGapCount:1},{anchorLossCount:1}]){
   const f=fixture();Object.assign(f.set.motionEvidence,patch);expect(from(f)).toEqual([]);
  }
  for(const patch of [{edited:true},{complete:false},{lost:1},{motionEvidence:undefined},{verified:true}]){
   const f=fixture();Object.assign(f.set,patch);expect(from(f)).toEqual([]);
  }
  const f=fixture();f.record.profileGeneration='other';expect(from(f)).toEqual([]);
  const g=fixture();g.set.link.lift='bench';expect(from(g)).toEqual([]);
  const h=fixture();h.set.link.exerciseId='bench';expect(from(h)).toEqual([]);
 });
 it('refuses ambiguous duplicate attempts rather than selecting fastest',()=>{
  const f=fixture();f.record.barSets.push({...f.set,id:'other-attempt'});expect(from(f)).toEqual([]);
  const g=fixture();g.record.barSets.push({...g.set,id:'failed',lost:1});expect(from(g)).toEqual([]);
 });
 it('does not chart across different load, exact exercise or single date',()=>{
  const a=fixture(),b=fixture('2027-01-11','mSw2-mon',100,[.5,.6,.7]),c=fixture('2027-01-18','mSw3-mon',105);
  const diary={version:1,generation:'profile-A',records:[...a.diary.records,...b.diary.records,...c.diary.records]};
  const points=fixedFirstTwoPoints(diary,{...a.log,...b.log,...c.log}),series=comparableFixedFirstTwoSeries(points);
  expect(points).toHaveLength(3);expect(series).toHaveLength(1);expect(series[0]).toMatchObject({loadKg:100,exerciseId:'squat',quality:'unverified'});
  expect(series[0].points.map(x=>x[0])).toEqual(['2027-01-04','2027-01-11']);
  expect(series[0].points[1][1]).toBeCloseTo(.55);
 });
});

it('does not chart overlapping same-date comparable captures from different fixed sessions',()=>{
 const a=fixture(),alt=fixture('2027-01-04','mCw1-mon',100,[.3,.4,.6]),b=fixture('2027-01-11','mSw2-mon',100,[.5,.6,.7]),c=fixture('2027-01-18','mSw3-mon',100,[.6,.7,.8]);
 alt.set.id='different-same-day';alt.set.link.id='other-day-link';alt.log[alt.dk+'-squat'].sets[0].watchAttemptId=alt.set.link.id;
 const merge=(xs)=>fixedFirstTwoPoints({version:1,generation:'profile-A',records:xs.flatMap(x=>x.diary.records)},Object.assign({},...xs.map(x=>x.log)));
 const points=merge([a,alt,b,c]);expect(points).toHaveLength(4);
 const series=comparableFixedFirstTwoSeries(points);expect(series).toHaveLength(1);expect(series[0].points.map(x=>x[0])).toEqual(['2027-01-11','2027-01-18']);
 expect(comparableFixedFirstTwoSeries(merge([a,alt,b]))).toEqual([]);
});

describe('attempt identity and observed display-clock correction (future log schema only)',()=>{
 it('does not let a matching slot, load and count silently inherit a previous attempt',()=>{
  const f=fixture(),row=f.log[f.dk+'-squat'].sets[0];
  f.log[f.dk+'-wkend'].ts=f.set.startedAt+70*60000;row.loggedAt=f.set.startedAt+50*60000;delete row.watchAttemptId;
  expect(from(f)).toEqual([]);
  row.watchAttemptId='replacement-attempt';expect(from(f)).toEqual([]);
  row.watchAttemptId=f.set.link.id;expect(from(f)).toHaveLength(1); // late first confirmation, explicit same attempt
 });
 it('retains the genuine observed date when the display start is corrected',()=>{
  const f=fixture(),stamp=f.log[f.dk+'-actual-start'];
  f.log[f.dk+'-squat'].sets[0].watchAttemptId=f.set.link.id;
  f.log[f.dk+'-actual-start']={at:'08:10',manual:true,d:stamp.d,observedTs:stamp.ts};
  expect(from(f)).toHaveLength(1);
  f.log[f.dk+'-actual-start']={at:'08:10',manual:true,d:stamp.d};expect(from(f)).toEqual([]);
 });
 it('refuses wrong recorded day or wrong epoch day even when other fields match',()=>{
  const f=fixture();f.log[f.dk+'-squat'].sets[0].watchAttemptId=f.set.link.id;
  f.log[f.dk+'-actual-start'].d='2027-01-03';expect(from(f)).toEqual([]);
  f.log[f.dk+'-actual-start']={d:'2027-01-04',ts:Date.parse('2027-01-03T23:59:00Z')};expect(from(f)).toEqual([]);
 });
 it('explicitly linked receipt is not displaced by a different old attempt, but duplicate same request remains ambiguous',()=>{
  const f=fixture();f.log[f.dk+'-squat'].sets[0].watchAttemptId=f.set.link.id;
  f.record.barSets.push({...f.set,id:'different-old-attempt',link:{...f.set.link,id:'old-link'},lost:1});
  expect(from(f)).toHaveLength(1);
  f.record.barSets.push({...f.set,id:'duplicate-same-request'});expect(from(f)).toEqual([]);
 });
});
