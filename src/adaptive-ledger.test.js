import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgression} from './adaptive-ledger.js';
const input=(extra={})=>({id:'synthetic',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:45,priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','space','bike','rings'],combat:{},...extra});
const init=(raw=input())=>appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:'2026-12-26',confirmed:true});
const begin=(ledger,date='2026-12-28',extra={})=>beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true,...extra});
describe('date/version ledger, synthetic only',()=>{
 it('requires explicit confirmation, valid first version and future effective date',()=>{
  expect(()=>appendAdaptivePlan(emptyAdaptiveLedger(),input(),{today:'2026-12-26'})).toThrow(/Confirm/);
  expect(()=>init(input({version:2}))).toThrow(/version one/);
  expect(()=>appendAdaptivePlan(emptyAdaptiveLedger(),input(),{today:'2026-12-29',confirmed:true})).toThrow(/past/);
 });
 it('changes future days without reassigning an earlier date or workout',()=>{
  const v1=begin(init()),original=JSON.stringify(v1.sessions['synthetic-v1-2026-12-28']);
  const v2=appendAdaptivePlan(v1,input({version:2,start:'2027-01-04',days:['tue','fri'],priority:'power'}),{today:'2026-12-29',confirmed:true});
  expect(adaptiveDay(v2,'2026-12-28').plan.version).toBe(1);
  expect(adaptiveDay(v2,'2027-01-04').type).toBe('non-gym');
  expect(adaptiveDay(v2,'2027-01-05').session.id).toBe('synthetic-v2-2027-01-05');
  expect(JSON.stringify(v2.sessions['synthetic-v1-2026-12-28'])).toBe(original);
  expect(adaptiveDay(v1,'2027-03-21').type).toBe('non-gym');
  expect(adaptiveDay(v1,'2027-03-22').type).toBe('programme-ended');
 });
 it('never overwrites a record already started or alters a resumed dose',()=>{
  const v1=begin(init(),'2027-01-04',{readiness:'Y'}),r=v1.sessions['synthetic-v1-2027-01-04'];
  expect(r.dose.actualDose).toBe('reduced');
  expect(begin(v1,'2027-01-04')).toBe(v1);
  expect(()=>begin(v1,'2027-01-04',{readiness:'R'})).toThrow(/worsened/);
  expect(()=>begin(v1,'2027-01-04',{medicalHold:true})).toThrow(/cleared/);
  expect(()=>appendAdaptivePlan(v1,input({version:2,start:'2027-01-04'}),{today:'2026-12-29',confirmed:true})).toThrow(/record/);
 });
 it('rejects uncleared/ill/held/non-gym sessions without creating phantom records',()=>{
  const v1=init();
  for(const x of [{cleared:false},{medicalHold:true},{readiness:'ill'}])expect(()=>begin(v1,'2026-12-28',x)).toThrow(/cleared/);
  expect(()=>begin(v1,'2026-12-29')).toThrow(/No gym/);
  expect(()=>begin(v1,'2026-12-28',{today:'2026-12-27'})).toThrow(/today/);
  expect(Object.keys(v1.sessions)).toHaveLength(0);
 });
 it('closes a partial workout without discarding its logs or promising progression',()=>{const l=begin(init()),id='synthetic-v1-2026-12-28',b=l.sessions[id].dose.blocks.find(b=>b.sets);const logged=logAdaptiveSet(l,id,{exerciseId:b.id,index:0,reps:6,kg:40,rir:2,completed:true});const stopped=stopAdaptiveSession(logged,id,'fatigue');expect(stopped.sessions[id].sets[b.id+':0'].weight).toBe(40);expect(stopped.sessions[id].status).toBe('stopped');expect(()=>begin(stopped)).toThrow(/closed/);expect(adaptiveProgression(stopped,b.id,'2027-01-04',b)).toBeNull();});
 it('logs only actual prescribed dose and refuses partial completion',()=>{
  let l=begin(init());const id='synthetic-v1-2026-12-28',r=l.sessions[id];
  const b=r.dose.blocks.find(b=>b.sets);
  expect(()=>logAdaptiveSet(l,id,{exerciseId:'wrong',index:0,reps:10,completed:true})).toThrow();
  expect(()=>logAdaptiveSet(l,id,{exerciseId:b.id,index:0,completed:true})).toThrow();
  expect(()=>completeAdaptiveSession(l,id)).toThrow();
  for(const b of r.dose.blocks){
   if(b.sets)for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:80,reps:b.reps?.[1]??null,rir:3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});
   else l=logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:60,completed:true});
  }
  l=completeAdaptiveSession(l,id);expect(l.sessions[id].status).toBe('completed');
  expect(adaptiveProgression(l,b.id,'2027-01-04',b,{increment:2.5})).toEqual({kind:'increase',kg:82.5});
  expect(adaptiveProgression(l,b.id,'2027-01-04',b,{readiness:'Y'})).toBeNull();
  expect(()=>logAdaptiveSet(l,id,{exerciseId:b.id,index:0,reps:10})).toThrow();
 });
});

it('keeps actual prior exercise context separate from progression and undoes only the selected set',async()=>{
 const {undoAdaptiveSet,adaptivePreviousContext}=await import('./adaptive-ledger.js');
 let ledger=begin(init()),id='synthetic-v1-2026-12-28',b=ledger.sessions[id].dose.blocks.find(b=>b.sets);
 for(let i=0;i<2;i++)ledger=logAdaptiveSet(ledger,id,{exerciseId:b.id,index:i,reps:8,kg:20+i,rir:2,completed:true});
 const second=ledger.sessions[id].sets[b.id+':1'];ledger=undoAdaptiveSet(ledger,id,{exerciseId:b.id,index:0});
 expect(ledger.sessions[id].sets[b.id+':0']).toBeUndefined();expect(ledger.sessions[id].sets[b.id+':1']).toEqual(second);
 const stopped=stopAdaptiveSession(ledger,id,'time');expect(()=>undoAdaptiveSet(stopped,id,{exerciseId:b.id,index:1})).toThrow();
 const context=adaptivePreviousContext(stopped,b.id,'2027-01-04');expect(context).toMatchObject({date:'2026-12-28',status:'stopped',dose:'normal',sets:[second]});expect(adaptiveProgression(stopped,b.id,'2027-01-04',b)).toBeNull();
});


it('never suggests a load increase on an older immutable recovery week or from a recovery/reduced/non-comparable prior dose',()=>{
 const raw=input({priority:'strength',experience:'experienced',minutes:60,equipment:['barbell','rack','bench-adjustable','dumbbells','trapbar','rings','space']});
 let ledger=init(raw);
 const fullLog=(l,date)=>{let out=begin(l,date);const s=adaptiveDay(out,date).session,r=out.sessions[s.id];
  for(const b of r.dose.blocks)if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:80,reps:b.reps?.[1]??null,rir:5,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:60,completed:true});
  return completeAdaptiveSession(out,s.id);
 };
 ledger=fullLog(ledger,'2027-01-11');const prior=adaptiveDay(ledger,'2027-01-11').session.blocks.find(b=>b.id==='back-squat');
 const recoveryDate='2027-01-18';
 const recovery=ledger.plans[0].weeks[3].sessions.find(s=>s.date===recoveryDate).blocks.find(b=>b.id===prior.id);
 // Historical schema allowed double-progression on a planned recovery set.
 recovery.progression='double-progression';
 expect(adaptiveProgression(ledger,prior.id,recoveryDate,recovery)).toBeNull();
 ledger=fullLog(ledger,recoveryDate);
 const next='2027-01-25',nextBlock=adaptiveDay(ledger,next).session.blocks.find(b=>b.id===prior.id);
 expect(adaptiveProgression(ledger,prior.id,next,nextBlock)).toBeNull();
 // An exact ordinary dose after recovery restores conservative progression.
 ledger=fullLog(ledger,next);const following='2027-02-01',same=adaptiveDay(ledger,following).session.blocks.find(b=>b.id===prior.id);
 expect(adaptiveProgression(ledger,prior.id,following,same,{increment:2.5})).toEqual({kind:'increase',kg:82.5});
 expect(adaptiveProgression(ledger,prior.id,following,{...same,sets:1})).toBeNull();
});
it('reviews repeated misses only from two consecutive comparable completed normal exposures and preserves exact logged loads',()=>{
 const raw=input({priority:'strength',experience:'experienced',minutes:60,days:['mon'],equipment:['barbell','rack','bench-adjustable','dumbbells','trapbar','rings','space']});
 let l=init(raw);
 const logMiss=(ledger,date)=>{let out=begin(ledger,date);const s=adaptiveDay(out,date).session;
  for(const b of s.blocks){if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:20,reps:b.reps?(b.id==='back-squat'?b.reps[0]-1:b.reps[1]):null,rir:3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:60,completed:true});}
  return completeAdaptiveSession(out,s.id);
 };
 l=logMiss(l,'2026-12-28');const b=adaptiveDay(l,'2027-01-04').session.blocks.find(b=>b.id==='back-squat');expect(adaptiveProgression(l,b.id,'2027-01-04',b,{increment:1})).toEqual({kind:'hold',kg:20});
 l=logMiss(l,'2027-01-04');const before=JSON.stringify(l);expect(adaptiveProgression(l,b.id,'2027-01-11',b,{increment:1})).toEqual({kind:'reduce',kg:19});expect(adaptiveProgression(l,b.id,'2027-01-11',b)).toEqual({kind:'review-easier',kg:null});expect(JSON.stringify(l)).toBe(before);
 const stopped=stopAdaptiveSession(begin(l,'2027-01-11'),'synthetic-v1-2027-01-11','fatigue');expect(adaptiveProgression(stopped,b.id,'2027-01-18',b)).toBeNull();
});

it('return-to-training dose is reduced, at most half rounded up, without changing the immutable plan',()=>{
 const start='2026-12-28',plan=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'comeback',version:1,start,age:30,days:['mon','thu'],minutes:60,priority:'strength',experience:'experienced',equipment:['barbell','rack','bench-adjustable','dumbbells','space','bike'],combat:{}},{today:start,confirmed:true});
 const original=plan.plans[0].weeks[0].sessions[0];
 const next=beginAdaptiveSession(plan,start,{today:start,readiness:'G',cleared:true,returningAfterBreak:true}),r=next.sessions[original.id];
 expect(r.readiness).toBe('Y');expect(r.dose.returningAfterBreak).toBe(true);
 for(const b of r.dose.blocks){if(b.sets)expect(b.sets).toBeLessThanOrEqual(Math.ceil(original.blocks.find(x=>x.id===b.id).sets/2));expect(['power','interval']).not.toContain(b.kind);}
 expect(next.plans).toEqual(plan.plans);
});
