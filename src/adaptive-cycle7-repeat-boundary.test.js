import {it,expect} from 'vitest';
import {adaptiveProgressionAdvice,adaptiveProgression} from './adaptive-ledger.js';
const block=(o={})=>({id:'back-squat',variant:null,kind:'strength',sets:2,reps:[6,8],restSeconds:120,effort:{method:'rir',min:3,max:4},unilateral:false,unloaded:false,loadingIntent:'foundation-strength',progression:'double-progression',...o});
const target=block(),recovery=block({sets:1,effort:{method:'rir',min:4,max:5},progression:'hold'});
const current='2027-02-15',previous='2027-02-01',deload='2027-02-08';
const identity={id:'repeat',version:1,effective:'2026-12-28'},newIdentity={...identity,version:2,effective:current};
const sess=(date,phase='build',b=target,kind='full-body-a')=>({id:date,date,phase,kind,blocks:[b]});
const prior=sess(previous,'foundation'),light=sess(deload,'recovery',recovery),today=sess(current);
const record=(s,plan=identity,over={})=>({id:s.id,date:s.date,plan,status:'completed',readiness:'G',dose:{...s,actualDose:'normal'},sets:Object.fromEntries(Array.from({length:s.blocks[0].sets},(_,index)=>[target.id+':'+index,{exerciseId:target.id,index,completed:true,reps:7,weight:s.phase==='recovery'?40:60,rir:5}])),...over});
const old=record(prior),rest=record(light);
const ledger=(sessions=[old,rest],{plans=[{...identity,weeks:[{sessions:[prior,light]},{sessions:[today]}]}]}={})=>({schema:1,plans,sessions:Object.fromEntries(sessions.map(r=>[r.id,r]))});
const advice=(l,options={})=>adaptiveProgressionAdvice(l,target.id,current,target,{increment:2.5,...options});
const edit=(r,data)=>({...r,sets:Object.fromEntries(Object.entries(r.sets).map(([k,v])=>[k,{...v,...data}]))});
it('repeats exact prior normal load and reps across a completed planned recovery week and phase; never uses the lighter recovery weight',()=>{
 const l=ledger([edit(old,{rir:3}),rest]),before=JSON.stringify(l);
 expect(advice(l)).toEqual({suggestion:{kind:'repeat-boundary',kg:60,targetReps:7},benchmarkDate:previous,context:null});
 expect(adaptiveProgression(l,target.id,current,target,{increment:50})).toEqual({kind:'repeat-boundary',kg:60,targetReps:7});
 expect(JSON.stringify(l)).toBe(before);
});
it('supports a genuine next version or session-role change, without trusting obsolete future days',()=>{
 const plans=[{...identity,weeks:[{sessions:[prior,light,sess(current,'foundation')]}]},{...newIdentity,weeks:[{sessions:[today]}]}];
 expect(advice(ledger([old,rest],{plans})).suggestion).toEqual({kind:'repeat-boundary',kg:60,targetReps:7});
 const past=sess(previous,'build',target,'strength-support');
 expect(advice(ledger([record(past)],{plans:[{...identity,weeks:[{sessions:[past,today]}]}]})).suggestion?.kind).toBe('repeat-boundary');
 // A missed old-plan exposure is still a barrier.
 const missed=sess('2027-02-10','foundation');
 plans[0].weeks[0].sessions.push(missed);
 expect(advice(ledger([old,rest],{plans})).suggestion).toBeNull();
});
it('rejects incomplete, missed, red, amber, symptom-stopped or failed recovery; refuses older/mismatched/uneven history',()=>{
 const cases=[[old],[old,{...rest,status:'started'}],[old,{...rest,status:'stopped',stopReason:'pain'}],[old,{...rest,readiness:'Y'}],[old,{...rest,readiness:'R'}],[old,edit(rest,{rir:0})],[edit(old,{rir:0}),rest],[edit(old,{reps:9}),rest],[{...old,sets:{...old.sets,'back-squat:1':{...old.sets['back-squat:1'],reps:6}}},rest],[{...old,sets:{...old.sets,'back-squat:1':{...old.sets['back-squat:1'],weight:50}}},rest]];
 for(const records of cases)expect(advice(ledger(records)).suggestion,JSON.stringify(records)).toBeNull();
 expect(advice(ledger(),{readiness:'Y'}).suggestion).toBeNull();
});
it('does not call completed planned recovery missed work when the next dose is different',()=>{
 const priorDiff=sess(previous,'foundation',block({reps:[8,10]}));
 const l=ledger([record(priorDiff,identity,{sets:edit(old,{reps:9}).sets}),rest],{plans:[{...identity,weeks:[{sessions:[priorDiff,light,today]}]}]});
 expect(advice(l)).toEqual({suggestion:null,benchmarkDate:null,context:'planned-recovery'});
});

it('Cycle 8 T4 offers only one extra rep at unchanged load after the lift’s own completed recovery exposure',()=>{
 const l=ledger(),before=JSON.stringify(l);
 expect(advice(l)).toEqual({suggestion:{kind:'boundary-rep',kg:60,targetReps:8},benchmarkDate:previous,context:null});
 expect(adaptiveProgression(l,target.id,current,target,{increment:50,fixedLoad:true})).toEqual({kind:'boundary-rep',kg:60,targetReps:8});
 expect(JSON.stringify(l)).toBe(before);
 for(const r of [edit(old,{rir:3}),edit(old,{reps:8}),{...old,sets:{...old.sets,'back-squat:1':{...old.sets['back-squat:1'],rir:3}}}])expect(advice(ledger([r,rest])).suggestion.kind).toBe('repeat-boundary');
 expect(advice(ledger([edit(old,{rir:null}),rest])).suggestion).toBeNull();
});
it('T4 blocks extra reps on all intervening symptom dates, even when the lift was not scheduled',()=>{
 const off=sess('2027-02-10','recovery',{...recovery,id:'bench'});
 const plans=[{...identity,weeks:[{sessions:[prior,light,off,today]}]}];
 const unrelated=record(off,identity,{sets:{}});
 expect(advice(ledger([old,rest],{plans})).suggestion.kind).toBe('boundary-rep'); // no unrelated log is not a symptom
 expect(advice(ledger([old,rest,unrelated],{plans})).suggestion.kind).toBe('boundary-rep');
 for(const r of [{...unrelated,readiness:'R'},{...unrelated,readiness:'ill'},{...unrelated,dose:{...unrelated.dose,actualDose:'hold'}},{...unrelated,dose:{...unrelated.dose,returningAfterBreak:true}},...['pain','illness','other'].map(stopReason=>({...unrelated,status:'stopped',stopReason}))]){
   expect(advice(ledger([old,rest,r],{plans})).suggestion).toEqual({kind:'repeat-boundary',kg:60,targetReps:7});
 }
});
it('T4 does not escalate through a different role, version or a phase change without recovery',()=>{
 const past=sess(previous,'foundation',target,'strength-support');
 const plans=[{...identity,weeks:[{sessions:[past,light,today]}]}];
 expect(advice(ledger([record(past),rest],{plans})).suggestion.kind).toBe('repeat-boundary');
 const noRecovery=[{...identity,weeks:[{sessions:[prior,today]}]}];
 expect(advice(ledger([old],{plans:noRecovery})).suggestion.kind).toBe('repeat-boundary');
 const switched=[{...identity,weeks:[{sessions:[prior,light]}]},{...newIdentity,weeks:[{sessions:[today]}]}];
 expect(advice(ledger([old,rest],{plans:switched})).suggestion.kind).toBe('repeat-boundary');
});
