import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgression,adaptiveProgressionAdvice} from './adaptive-ledger.js';

/* CANDIDATE B MEASURING BRANCH (Cycle 10, round 4, Claude). MEASURE ONLY: the app never gives this.
   One small step up on the gated low-rep lift after N clean exposures in a row. Invented athlete. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'gated',version:1,start,age:30,days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'some',equipment,combat:{}};
const base=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
const all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase,week:w.week})));
const gatedIn=s=>s.blocks.find(b=>b.loadingIntent==='primary-strength'&&b.progression==='hold');
const exposures=all.filter(s=>s.phase!=='recovery'&&gatedIn(s)),ID=gatedIn(exposures[0]).id;
const train=(l,date,{kg=()=>60,readiness='G',stop=null,set=(b,i,row)=>row}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(stop&&b.id===stop.at)return stopAdaptiveSession(out,id,stop.why);
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,set(b,i,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg(b),reps:b.reps?b.reps[0]:null,rir:b.effort?.method==='rir'?b.effort.min:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true}));}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:60,completed:true});
 }
 return completeAdaptiveSession(out,id);
};
/* train every scheduled session from the first exposure up to (not including) the day asked about. over[date] changes one day. */
const upTo=(date,over={})=>{let l=base;for(const s of all.filter(s=>s.date>=exposures[0].date&&s.date<date)){const o=over[s.date]??{};if(o.skip)continue;l=train(l,s.date,o);}return l;};
const ask=(l,date,opts={})=>{const blk=adaptiveDay(l,date).session.blocks.find(x=>x.id===ID);return {advice:adaptiveProgressionAdvice(l,ID,date,blk,{readiness:'G',increment:2.5,...opts}),number:adaptiveProgression(l,ID,date,blk,{readiness:'G',increment:2.5,...opts}),blk};};
const [e1,e2,e3,e4]=exposures;

describe('the gated low-rep lift: a careful step, measure only',()=>{
 it('the setup: a held lift of four to six reps with four or more in reserve, from the second phase',()=>{
  expect(exposures.length).toBeGreaterThanOrEqual(4);expect(gatedIn(e1)).toMatchObject({reps:[4,6],effort:{method:'rir',min:4,max:5},restSeconds:180,progression:'hold'});
  expect(e1.week).toBeGreaterThan(3);
 });
 it('the app never gives it: without the measuring switch the lift has no number, however many clean exposures',()=>{
  for(const day of [e2,e3,e4]){const {advice,number}=ask(upTo(day.date),day.date);expect(number).toBeNull();expect(advice.suggestion).toBeNull();}
 });
 it('after N clean exposures in a row at one weight: one plate step, never more than a twentieth',()=>{
  const two=ask(upTo(e3.date),e3.date,{measureGatedStep:2});
  expect(two.number).toEqual({kind:'gated-step',kg:62.5,from:60,exposures:2,benchmarkDate:e2.date,measureOnly:true});expect(two.advice.suggestion).toEqual(two.number);
  expect(ask(upTo(e3.date),e3.date,{measureGatedStep:3}).number).toBeNull();          // only two so far
  expect(ask(upTo(e4.date),e4.date,{measureGatedStep:3}).number).toMatchObject({kind:'gated-step',kg:62.5,from:60,exposures:3});   // three, with the recovery week between them done clean
  expect(ask(upTo(e2.date),e2.date,{measureGatedStep:2}).number).toBeNull();          // one exposure is not a run
  // a step that would be more than a twentieth is not given: 40 kg and a 2.5 kg plate
  expect(ask(upTo(e3.date,Object.fromEntries([e1,e2].map(e=>[e.date,{kg:b=>b.id===ID?40:60}]))),e3.date,{measureGatedStep:2}).number).toBeNull();
  expect(ask(upTo(e3.date),e3.date,{measureGatedStep:2,increment:5}).number).toBeNull();
  expect(ask(upTo(e3.date),e3.date,{measureGatedStep:2,increment:1}).number).toMatchObject({kg:61,from:60});
  // fixed loads, no plate step known, or a switch value that is not 2, 3 or 4: nothing
  for(const o of [{fixedLoad:true},{increment:null},{measureGatedStep:1},{measureGatedStep:5},{measureGatedStep:true}])expect(ask(upTo(e3.date),e3.date,{measureGatedStep:2,...o}).number).toBeNull();
 });
 it('after a step the count starts again',()=>{
  const l=upTo(e4.date,{[e3.date]:{kg:b=>b.id===ID?62.5:60}});
  expect(ask(l,e4.date,{measureGatedStep:2}).number).toBeNull();     // one exposure at the new weight
 });
 it('never after anything but clean exposures',()=>{
  const other=gatedIn(e2)&&e2.blocks.find(b=>b.id!==ID&&b.sets&&Array.isArray(b.reps)&&b.effort?.method==='rir'),last=e2.blocks[e2.blocks.length-1].id;
  expect(other).toBeTruthy();
  const between=all.filter(s=>s.date>e1.date&&s.date<e3.date&&s.date!==e2.date),elsewhere=between[0];expect(elsewhere).toBeTruthy();
  const cases={
   'this lift a rep short':{[e2.date]:{set:(b,i,row)=>b.id===ID&&i===0?{...row,reps:b.reps[0]-1}:row}},
   'this lift short of reserve':{[e2.date]:{set:(b,i,row)=>b.id===ID&&i===0?{...row,rir:b.effort.min-1}:row}},
   'this lift at uneven weights':{[e2.date]:{set:(b,i,row)=>b.id===ID&&i===0?{...row,kg:57.5}:row}},
   'the two exposures at different weights':{[e1.date]:{kg:b=>b.id===ID?57.5:60}},
   'another lift a rep short that day':{[e2.date]:{set:(b,i,row)=>b.id===other.id&&i===0?{...row,reps:b.reps[0]-1}:row}},
   'another lift short of reserve that day':{[e1.date]:{set:(b,i,row)=>b.id===other.id?{...row,rir:b.effort.min-1}:row}},
   'an amber day':{[e2.date]:{readiness:'Y'}},
   'a red day':{[e2.date]:{readiness:'R'}},
   'a session cut short':{[e2.date]:{stop:{at:last,why:'time'}}},
   'a missed exposure':{[e2.date]:{skip:true}},
   'pain on another day':{[elsewhere.date]:{stop:{at:elsewhere.blocks[elsewhere.blocks.length-1].id,why:'pain'}}},
   'a red day on another day':{[elsewhere.date]:{readiness:'R'}},
  };
  for(const [name,over] of Object.entries(cases))expect(ask(upTo(e3.date,over),e3.date,{measureGatedStep:2}).number,name).toBeNull();
  // today is not green
  const l=upTo(e3.date),blk=adaptiveDay(l,e3.date).session.blocks.find(x=>x.id===ID);
  for(const readiness of ['Y','R'])expect(adaptiveProgression(l,ID,e3.date,blk,{readiness,increment:2.5,measureGatedStep:2})).toBeNull();
 });
 it('only the gated lift: no other lift is given this step, and its own advice is unchanged by the switch',()=>{
  const l=upTo(e3.date);
  for(const b of adaptiveDay(l,e3.date).session.blocks.filter(x=>x.id!==ID&&x.sets&&!x.unloaded)){
   const off=adaptiveProgression(l,b.id,e3.date,b,{readiness:'G',increment:2.5}),on=adaptiveProgression(l,b.id,e3.date,b,{readiness:'G',increment:2.5,measureGatedStep:2});
   expect(on).toEqual(off);expect(on?.kind).not.toBe('gated-step');
  }
 });
});
