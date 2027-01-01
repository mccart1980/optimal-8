import {it,expect} from 'vitest';
import {adaptiveProgression,adaptiveProgressionAdvice,adaptivePreviousContext} from './adaptive-ledger.js';
import {doseForReadiness} from './adaptive-prescription.js';
const date='2027-02-15',identity={id:'interruption',version:1,effective:'2026-12-28'};
const block={id:'bench',variant:'Barbell bench',kind:'strength',sets:2,reps:[6,10],restSeconds:120,effort:{method:'rir',min:3,max:4},unilateral:false,unloaded:false,progression:'double-progression'};
const session=(date,b=block,kind='full-body-a',phase='build')=>({id:date,date,kind,phase,blocks:[b]});
const origin=session('2027-02-01'),gap=session('2027-02-08'),target=session(date);
const rec=(p,{sets,weight=50,reps=8,rir=5,...extra}={})=>({id:p.id,date:p.date,plan:identity,status:'completed',readiness:'G',dose:{...p,actualDose:'normal'},sets:sets??Object.fromEntries(Array.from({length:p.blocks[0].sets},(_,index)=>['bench:'+index,{exerciseId:'bench',index,completed:true,reps,weight,rir}])),...extra});
const old=rec(origin),reduced={...block,sets:1,effort:{method:'rir',min:4,max:5},progression:'hold'},rd={...gap,blocks:[reduced]};
// Cycle 10 round 6: a repeat is only built on a record whose saved dose is the one the plan prescribes for that day and
// readiness, so the amber day's dose here is the app's own eased dose of that session (it holds the same one block).
const amber=rec(rd,{readiness:'Y',dose:JSON.parse(JSON.stringify(doseForReadiness(gap,'Y'))),weight:45,rir:5});
const early=rec(gap,{status:'stopped',stopReason:'time',sets:{}});
const l=(records=[old],schedule=[origin,gap,target])=>({schema:1,plans:[{...identity,weeks:[{sessions:schedule}]}],sessions:Object.fromEntries(records.map(r=>[r.id,r]))});
const advice=(ledger,options={})=>adaptiveProgressionAdvice(ledger,block.id,date,block,{increment:2.5,...options});
const expected={suggestion:{kind:'repeat-interruption',kg:50,targetReps:8},benchmarkDate:origin.date,context:null};
it('offers one exact-load conservative repeat after a single missed, reduced or time/fatigue truncated session; does not mutate the ledger',()=>{
 for(const records of [[old],[old,amber],[old,early],[old,{...early,stopReason:'fatigue'}]]){
  const ledger=l(records),before=JSON.stringify(ledger);
  expect(advice(ledger)).toEqual(expected);expect(adaptiveProgression(ledger,block.id,date,block,{increment:25})).toEqual(expected.suggestion);expect(JSON.stringify(ledger)).toBe(before);
 }
});
it('blocks more than one interruption, stale benchmark, red, pain, illness, unknown stop or returning after a break',()=>{
 const second=session('2027-02-10');
 for(const ledger of [l([old],[origin,gap,second,target]),l([rec(session('2027-01-31'))],[session('2027-01-31'),gap,target]),...['pain','illness','other'].map(stopReason=>l([old,{...early,stopReason}])),l([old,{...amber,readiness:'R'}]),l([old,{...amber,dose:{...amber.dose,returningAfterBreak:true}}]),l([old,{...early,status:'started'}])])expect(advice(ledger).suggestion).toBeNull();
 for(const readiness of ['Y','R','ill'])expect(advice(l(),{readiness}).suggestion).toBeNull();
});
it('blocks failed or unknown effort, uneven benchmark sets, dose/role or variant changes, and a lower stopped-session load',()=>{
 const edit=(r,key,v)=>({...r,sets:{...r.sets,[key]:{...r.sets[key],...v}}});
 for(const ledger of [l([edit(old,'bench:0',{rir:0})]),l([edit(old,'bench:1',{weight:40})]),l([edit(old,'bench:0',{rir:null})]),l([old,edit(amber,'bench:0',{rir:0})]),l([old,edit(amber,'bench:0',{reps:4})]),l([old,rec(gap,{status:'stopped',stopReason:'fatigue',weight:40})]),l([old],[origin,session(gap.date,{...block,reps:[8,12]}),target]),l([old],[origin,session(gap.date,{...block,variant:'Dumbbell bench'}),target])])expect(advice(ledger).suggestion).toBeNull();
});
it('does not cross an unrelated recorded red or symptom stop between last matching normal day and today',()=>{
 const off=session('2027-02-10',{...block,id:'squat'}),r=rec(off,{readiness:'R',dose:{...off,actualDose:'recovery'},sets:{}});
 expect(advice(l([old,r],[origin,gap,off,target])).suggestion).toBeNull();
});
it('caps repeat reps at the lower prior set and the scheduled range rather than adding reps',()=>{
 const lower={...old,sets:{...old.sets,'bench:1':{...old.sets['bench:1'],reps:6}}};
 expect(advice(l([lower])).suggestion).toEqual({kind:'repeat-interruption',kg:50,targetReps:6});
});

it('withdraws numeric advice if this workout already has a failed or below-reserve set',()=>{
 const now=rec(target,{status:'started',rir:0});
 expect(advice(l([old,now])).suggestion).toBeNull();expect(advice(l([old,now])).context).toBe('current-set-below-target');
});
it('changed prescription may only receive a same-load calibration if the last clean exact exercise proves today is no harder',()=>{
 const newer={...block,sets:1,reps:[6,8],restSeconds:150,effort:{method:'rir',min:4,max:5}},next=session(date,newer);
 const ledger=l([old],[origin,next]);
 const query=(ledger,b=newer)=>adaptiveProgressionAdvice(ledger,b.id,date,b,{increment:2.5});
 expect(query(ledger).suggestion).toEqual({kind:'repeat-calibration',kg:50,targetReps:8});
 for(const b of [{...newer,sets:3},{...newer,reps:[9,12]},{...newer,restSeconds:60},{...newer,variant:'Different bench'},{...newer,effort:{method:'rir',min:2,max:3}}])expect(query(l([old],[origin,session(date,b)]),b).suggestion).toBeNull();
 expect(query(l([old],[origin,session(date,newer,'full-body-a','peak')])).suggestion).toBeNull();
});

it('withholds an older interrupted repeat when newer clean work on the same lift is already ahead, without borrowing that load',()=>{
 const newer=session('2027-02-04',{...block,sets:3,reps:[5,12]});
 const schedule=[origin,newer,gap,target];
 for(const [weight,reps] of [[50,9],[52.5,8],[52.5,6],[50,12]]){
  const ledger=l([old,rec(newer,{weight,reps})],schedule),before=JSON.stringify(ledger);
  expect(advice(ledger)).toEqual({suggestion:null,benchmarkDate:null,context:'newer-clean-other-dose'});
  expect(adaptiveProgression(ledger,block.id,date,block,{increment:2.5})).toBeNull();
  expect(JSON.stringify(ledger)).toBe(before);
 }
 for(const [weight,reps] of [[50,8],[50,7],[47.5,9],[52.5,5]]){
  expect(advice(l([old,rec(newer,{weight,reps})],schedule))).toEqual(expected);
 }
 expect(advice(l([old,rec(newer,{weight:55,reps:8,rir:0})],schedule)).suggestion).toBeNull();
});

// Claude, proposed with the second guard.
it('gives no older number when the session cut short for time or tiredness had already finished this lift ahead of the benchmark',()=>{
 const done=(extra)=>rec(gap,{status:'stopped',stopReason:'time',...extra});
 const silent={suggestion:null,benchmarkDate:null,context:'finished-before-stop'};
 // every set finished at the same weight for more reps, or at a heavier weight inside the range: no older number
 for(const r of [done({reps:9}),done({reps:9,stopReason:'fatigue'}),done({weight:52.5,reps:6})])expect(advice(l([old,r]))).toEqual(silent);
 // finished, but not ahead (the same reps or fewer): the conservative repeat stands
 for(const r of [done({reps:8}),done({reps:7})])expect(advice(l([old,r]))).toEqual(expected);
 // only one of the two sets was done before the stop: the conservative repeat stands
 expect(advice(l([old,done({sets:{'bench:0':{exerciseId:'bench',index:0,completed:true,reps:9,weight:50,rir:5}}})]))).toEqual(expected);
});

it('keeps the stopped-session record intact and retains symptom or unsuccessful-work barriers',()=>{
 const done=(extra)=>rec(gap,{status:'stopped',stopReason:'time',reps:9,...extra});
 for(const r of [done({}),done({stopReason:'fatigue'}),done({stopReason:'pain'}),done({rir:null}),done({rir:0}),done({weight:52.5,reps:5})]){
  const ledger=l([old,r]),before=JSON.stringify(ledger),previous=adaptivePreviousContext(ledger,block.id,date);
  expect(advice(ledger).suggestion).toBeNull();
  expect(previous.status).toBe('stopped');
  expect(previous.sets).toEqual(Object.values(r.sets));
  expect(JSON.stringify(ledger)).toBe(before);
 }
});
