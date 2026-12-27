import {it,expect} from 'vitest';
import {createAdaptivePrescription,doseForReadiness} from './adaptive-prescription-core.js';
import {PRIORITIES,WEEKDAYS} from './adaptive-schedule.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
import legacy from '../accounts-dev/adaptive-backup-fixture.json';
const gear=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','bike','medball','wall','space'];
const input=(over={})=>({id:'prep-fixture',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:30,priority:'engine',experience:'experienced',equipment:gear,combat:{},...over});
const check=s=>{
 expect(s.warmUpSteps.reduce((n,x)=>n+x.minutes,0)).toBe(s.warmUpMinutes);expect(s.warmUpSteps.every(x=>x.cue)).toBe(true);
 expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 for(const b of s.blocks.filter(x=>x.sets)){
  const reps=b.holdSeconds?b.holdSeconds*2:b.distanceM?60:b.reps[1]*4*(b.unilateral?2:1);
  expect(b.rampPrep.every(r=>r.cue&&r.reps>0)).toBe(true);expect(b.minutes*60).toBeGreaterThanOrEqual(b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*reps+(b.sets-1)*b.restSeconds);
 }
 const aero=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind));if(aero!==-1)expect(s.blocks.slice(aero+1).every(b=>!b.sets)).toBe(true);
};
it('accounts for warm-up, specific ramp, full rested work and direct trunk in actual short plans across priorities and gear',()=>{
 for(const priority of PRIORITIES)for(const experience of ['new','experienced'])for(const equipment of [gear,[],['dumbbells','bench-adjustable','outdoor-route']]){
  const p=createAdaptivePrescription(input({priority,experience,equipment}));
  for(const w of p.weeks){for(const s of w.sessions){check(s);if(s.kind!=='engine-priority-mixed')expect(s.blocks.some(b=>b.pattern==='trunk'&&b.sets>=1)).toBe(true);}expect(w.sessions.some(s=>s.blocks.some(b=>b.pattern==='trunk'&&b.sets>=1))).toBe(true);}
  if(priority==='engine'&&equipment.length)for(const w of p.weeks.filter(w=>w.phase!=='recovery')){const condition=w.sessions.flatMap(s=>s.blocks.filter(b=>['aerobic','interval'].includes(b.kind)));expect(condition.filter(b=>b.kind==='aerobic').reduce((n,b)=>n+b.minutes,0)).toBe(6);const interval=condition.filter(b=>b.kind==='interval');expect(interval).toHaveLength(1);expect(interval[0].intervals.workSeconds).toBe(120);expect(interval[0].intervals.restSeconds).toBe(120);expect(interval[0].intervals.count).toBeGreaterThanOrEqual(experience==='new'?2:3);expect(interval[0].intervals.count).toBeLessThanOrEqual(experience==='new'?2:4);expect(interval[0].minutes).toBe(interval[0].intervals.count*4-2);expect(interval[0].effort.ceiling).toBeLessThanOrEqual(experience==='new'?6:8);expect(focusDelivery(p).limited).toBe(true);}
  if(!equipment.length)expect(p.weeks.every(w=>w.sessions.every(s=>s.blocks.every(b=>!b.conditioningMode)))).toBe(true);
 }
});
it('prescribes greater specific preparation for heavier lifting, including actual time and safe light-load instructions',()=>{
 const p=createAdaptivePrescription(input({minutes:60,priority:'strength'}));const s=p.weeks[4].sessions[0];check(s);
 const heavy=s.blocks.find(b=>b.id==='back-squat');expect(heavy.reps).toEqual([4,6]);expect(heavy.rampPrep.map(r=>r.reps)).toEqual([6,3,2]);expect(heavy.rampPrep.reduce((n,r)=>n+r.seconds,0)).toBe(300);expect(heavy.restSeconds).toBe(180);
 const novice=createAdaptivePrescription(input({experience:'new',minutes:60,priority:'strength'})).weeks[0].sessions[0];expect(novice.blocks.find(b=>b.id==='goblet').rampPrep).toHaveLength(1);check(novice);
});
it('keeps recovery mobility-only on congested sport, shows no invented direct trunk when all selected days are hard combat',()=>{
 const p=createAdaptivePrescription(input({days:WEEKDAYS.slice(0,6),combat:Object.fromEntries(WEEKDAYS.map(d=>[d,'moderate']))}));
 for(const w of p.weeks)for(const s of w.sessions){check(s);if(s.kind==='mobility-recovery')expect(s.blocks.every(b=>b.kind==='mobility')).toBe(true);else expect(s.blocks.some(b=>b.pattern==='trunk'&&b.sets===1)).toBe(true);}
 const held=createAdaptivePrescription(input({combat:{mon:'hard',thu:'hard'}}));expect(focusDelivery(held).text).toMatch(/Direct trunk work could not be scheduled/);expect(held.weeks.every(w=>w.sessions.every(s=>s.blocks.every(b=>!b.sets)))).toBe(true);
});
it('preserves old immutable backup and validates new preparation marker, including reduced and recovery variants',()=>{
 const p=createAdaptivePrescription(input({minutes:60,priority:'strength'})),wrap={schema:1,revision:1,ledger:{schema:1,plans:[p],sessions:{}}};expect(validateAdaptiveBackup(legacy)).toEqual(legacy);expect(validateAdaptiveBackup(wrap)).toEqual(wrap);
 for(const tamper of [
  v=>v.ledger.plans[0].weeks[0].sessions[0].warmUpSteps[0].minutes++,
  v=>delete v.ledger.plans[0].weeks[0].sessions[0].blocks.find(b=>b.sets).rampPrep,
  v=>v.ledger.plans[0].weeks[0].sessions[0].blocks.find(b=>b.sets).rampPrep[0].seconds=1,
 ]){const bad=structuredClone(wrap);tamper(bad);expect(()=>validateAdaptiveBackup(bad)).toThrow();}
 for(const status of ['Y','R'])check(doseForReadiness(p.weeks[0].sessions[0],status,{equipment:p.equipment}));
});
