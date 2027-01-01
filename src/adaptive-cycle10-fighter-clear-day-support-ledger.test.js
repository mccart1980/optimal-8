// CYCLE 10 (7), CANDIDATE, owner's decision D (1 January 2027): the clear-day switch and the athlete's saved record.
// Invented athlete only. Turning the switch on, or off again, makes a NEW version of the plan from a later Monday.
// It never reaches back: saved sessions, the plan they were trained under and their trust are untouched. On an eased
// day the added lifts ease like any other supporting lift, and on a red day, when ill or on a medical hold they are
// not there at all.
import {describe,expect,it} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,savedDoseIsThePrescribedOne,sessionMetInFull,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {doseForReadiness,createAdaptivePrescription} from './adaptive-prescription-core.js';
import {nextPlanChoices} from './adaptive-catalog.js';

const ON='clear-day-support',start='2026-12-28';   // a Monday
const kit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'clear-ledger',version:1,start,age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'experienced',equipment:kit,combat:{thu:'hard'},combatMinutes:{thu:90}};
const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const NOTE=/^A clear day with time to spare: (one supporting lift fits|two supporting lifts fit) with full rest, because you chose this option\./;
const SUPPORT=['pulldown','face-pull','one-arm-row','floor-calf'];
// do one day exactly as prescribed, at 40 kg
const train=(l,date,readiness='G')=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:40,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
 }
 return completeAdaptiveSession(out,id);
};
const sessionsOf=(l,from,to)=>{const out=[];for(let d=from;d<to;d=plus(d,1)){const s=adaptiveDay(l,d).session;if(s)out.push(s);}return out;};
const extras=s=>s.warnings.some(t=>NOTE.test(t))?s.blocks.filter(b=>SUPPORT.includes(b.id)&&b.sets===2):[];
const week=(l,monday)=>sessionsOf(l,monday,plus(monday,7));

describe('Cycle 10 (7) candidate, decision D: the switch and the saved record',()=>{
 // week 1 with the switch off, trained clean; then the switch turned on from week 2; trained; then off again from week 3
 const v1=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
 let afterWeek1=v1;for(const s of week(v1,start))afterWeek1=train(afterWeek1,s.date);
 const w2=plus(start,7),w3=plus(start,14),lastOfWeek1=week(v1,start).at(-1).date;
 const v2=appendAdaptivePlan(afterWeek1,{...raw,version:2,start:w2,equipment:[...kit,ON]},{today:lastOfWeek1,confirmed:true});
 let afterWeek2=v2;for(const s of week(v2,w2))afterWeek2=train(afterWeek2,s.date);
 const v3=appendAdaptivePlan(afterWeek2,{...raw,version:3,start:w3,equipment:nextPlanChoices([...kit,ON]).filter(e=>e!==ON)},{today:week(v2,w2).at(-1).date,confirmed:true});

 it('off: nothing is added in week 1, and the plan is a plan without the switch',()=>{
  expect(week(v1,start).flatMap(extras)).toEqual([]);expect(week(v1,start).flatMap(s=>s.warnings).some(t=>NOTE.test(t))).toBe(false);
  expect(v1.plans[0].equipment).not.toContain(ON);
 });

 it('turning it on makes a new plan version from a later Monday and touches nothing already saved',()=>{
  // every saved record and the plan they were trained under are byte for byte what they were
  expect(JSON.stringify(v2.sessions)).toBe(JSON.stringify(afterWeek1.sessions));
  expect(JSON.stringify(v2.plans[0])).toBe(JSON.stringify(afterWeek1.plans[0]));
  expect(v2.plans.length).toBe(2);expect(v2.plans[1].equipment).toContain(ON);
  // week 1 is still read from the first plan: the same sessions, no added lift
  expect(JSON.stringify(week(v2,start))).toBe(JSON.stringify(week(v1,start)));
  // the saved records are still the scheduled sessions with the dose their plan prescribed, done in full
  const saved=Object.values(v2.sessions);expect(saved.length).toBe(3);
  for(const r of saved){expect(savedDoseIsThePrescribedOne(v2,r),r.date).toBe(true);expect(sessionMetInFull(r),r.date).toBe(true);expect(r.plan.version).toBe(1);}
  expect(()=>validateAdaptiveLedger(v2)).not.toThrow();
  // it cannot be dated into the past, and it cannot replace a day that already has a record
  expect(()=>appendAdaptivePlan(afterWeek1,{...raw,version:2,start,equipment:[...kit,ON]},{today:lastOfWeek1,confirmed:true})).toThrow();
 });

 it('on: from that Monday the clear day carries the lifts, with three to four in reserve, and the week trains and saves like any other',()=>{
  const added=week(v2,w2).flatMap(extras);
  expect(added.length).toBeGreaterThanOrEqual(1);expect(added.length).toBeLessThanOrEqual(2);
  for(const b of added){expect(b.sets).toBe(2);expect(b.effort).toMatchObject({method:'rir'});expect(b.effort.min).toBeGreaterThanOrEqual(3);expect(b.effort.max).toBeGreaterThanOrEqual(4);}
  const saved=Object.values(afterWeek2.sessions).filter(r=>r.date>=w2);expect(saved.length).toBe(3);
  for(const r of saved){expect(r.plan.version).toBe(2);expect(savedDoseIsThePrescribedOne(afterWeek2,r),r.date).toBe(true);expect(sessionMetInFull(r),r.date).toBe(true);}
  expect(()=>validateAdaptiveLedger(afterWeek2)).not.toThrow();
  // the first time an added lift comes round there is no weight to go on: the app gives the find-your-weight guide, never a number
  const day=week(v2,w2).find(s=>extras(s).length),lift=extras(day).find(b=>!b.unloaded);
  if(lift){const a=adaptiveProgressionAdvice(v2,lift.id,day.date,lift,{readiness:'G',increment:2.5});expect(a.suggestion).toBeNull();if(a.guide)expect(a.guide.kind).toBe('calibrate');}
 });

 it('off again: the next version has no added lifts, and the week trained with them stays saved and trusted',()=>{
  expect(v3.plans.length).toBe(3);expect(v3.plans[2].equipment).not.toContain(ON);
  expect(week(v3,w3).flatMap(extras)).toEqual([]);expect(week(v3,w3).flatMap(s=>s.warnings).some(t=>NOTE.test(t))).toBe(false);
  expect(JSON.stringify(v3.sessions)).toBe(JSON.stringify(afterWeek2.sessions));
  expect(JSON.stringify(v3.plans.slice(0,2))).toBe(JSON.stringify(afterWeek2.plans));
  for(const r of Object.values(v3.sessions))expect(savedDoseIsThePrescribedOne(v3,r),r.date).toBe(true);
  expect(()=>validateAdaptiveLedger(v3)).not.toThrow();
  // week 2 is still read from the version that had the switch on
  expect(JSON.stringify(week(v3,w2))).toBe(JSON.stringify(week(v2,w2)));
  // and the new version is exactly the plan this athlete gets with the switch never turned on
  expect(JSON.stringify(v3.plans[2])).toBe(JSON.stringify(createAdaptivePrescription({...raw,version:3,start:w3})));
 });

 it('an eased day: on amber and on a return the added lifts are one set with four or more in reserve and no progression; on a red day, when ill or on a medical hold they are absent',()=>{
  const day=week(v2,w2).find(s=>extras(s).length),ids=extras(day).map(b=>b.id);expect(ids.length).toBeGreaterThan(0);
  const opts={equipment:[...kit,ON]};
  for(const [label,dose] of [['amber',doseForReadiness(day,'Y',opts)],['a return after a break',doseForReadiness(day,'G',{...opts,returningAfterBreak:true})]]){
   for(const id of ids){const b=dose.blocks.find(x=>x.id===id);expect(b,label+': '+id).toBeTruthy();expect(b.sets,label).toBe(1);expect(b.effort.min,label).toBeGreaterThanOrEqual(4);expect(b.progression,label).toBe('hold');}
  }
  for(const [label,dose] of [['red',doseForReadiness(day,'R',opts)],['ill',doseForReadiness(day,'ill',opts)],['a medical hold',doseForReadiness(day,'G',{...opts,medicalHold:true})]])
   for(const id of ids)expect(dose.blocks.some(x=>x.id===id),label+': '+id).toBe(false);
  // an amber version of the day, trained and saved, is the prescribed dose and is done in full
  const amber=train(v2,day.date===week(v2,w2)[0].date?day.date:week(v2,w2)[0].date,day.date===week(v2,w2)[0].date?'Y':'G');
  for(const r of Object.values(amber.sessions).filter(r=>r.date>=w2))expect(savedDoseIsThePrescribedOne(amber,r)).toBe(true);
 });
});
