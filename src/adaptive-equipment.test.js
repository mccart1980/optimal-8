import {it,expect} from 'vitest';
import {createAdaptivePrescription,doseForReadiness} from './adaptive-prescription-core.js';
import {ADAPTIVE_CATALOG,exerciseAvailable} from './adaptive-catalog.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {PRIORITIES} from './adaptive-schedule.js';
import {emptyAdaptiveLedger,appendAdaptivePlan,beginAdaptiveSession,logAdaptiveSet} from './adaptive-ledger.js';
import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
import {verifiedCoachManifest} from './coach-manifest-contract.js';
import legacyBackup from '../accounts-dev/adaptive-backup-fixture.json';
import legacyCoach from '../accounts-dev/coach-full-manifests.json';
const start='2026-12-28';
const input=(over={})=>({id:'equipment-fixture',version:1,start,age:30,days:['mon','thu'],minutes:30,priority:'balanced',experience:'new',equipment:[],combat:{},...over});
const byId=id=>ADAPTIVE_CATALOG.find(e=>e.id===id);
it('delivers real unloaded squat, hinge, push and trunk on each novice no-equipment 1/2-day short plan; no invented pull, conditioning or power',()=>{
 for(const days of [['mon'],['mon','thu']])for(const priority of PRIORITIES){
  const p=createAdaptivePrescription(input({days,priority}));expect(p.equipmentSchema).toBe(2);expect(focusDelivery(p).limited).toBe(true);
  for(const w of p.weeks)for(const s of w.sessions){
   expect(s.plannedMinutes).toBeLessThanOrEqual(30);expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));
   for(const b of s.blocks){expect(exerciseAvailable(byId(b.id),[])).toBe(true);expect(['aerobic','interval','power']).not.toContain(b.kind);expect(b.pattern).not.toBe('pull');if(b.unloaded){expect(b.sets).toBeLessThanOrEqual(2);expect(b.restSeconds).toBeGreaterThanOrEqual(60);expect(b.reps).toEqual(w.phase==='recovery'||w.week<=3?[6,8]:w.week<=8?[8,10]:[10,12]);expect(b.effort.method).toBe('quality');expect(b.cue).toBeTruthy();expect(b.progression).toBe(w.phase==='recovery'?'hold':'quality-only');}}
   if(w.phase!=='recovery')expect(s.blocks.map(b=>b.pattern)).toEqual(expect.arrayContaining(['squat','hinge','push','trunk']));
  }
 }
});
it('only allows confirmed bench and rack capability, and does not infer incline from a legacy bench',()=>{
 for(const gear of [['bench'],['bench-flat'],['bench-adjustable']]){
  const equipment=['dumbbells','barbell','rack',...gear];const p=createAdaptivePrescription(input({equipment,minutes:60}));const b=p.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks));expect(b.every(x=>exerciseAvailable(byId(x.id),equipment))).toBe(true);
  if(!gear.includes('bench-adjustable'))expect(b.every(x=>!['incline-db','chest-row'].includes(x.id))).toBe(true);
  if(gear.includes('bench')){expect(b.every(x=>!['bench','one-arm-row'].includes(x.id))).toBe(true);expect(p.warnings.some(w=>w.includes('without confirming its type'))).toBe(true);}
  if(gear.includes('bench-flat'))expect(b.some(x=>x.id==='one-arm-row'&&x.unilateral&&x.cue.includes('Both sides'))).toBe(true);
  if(gear.includes('bench-adjustable'))expect(b.some(x=>x.id==='chest-row')).toBe(true);
 }
 expect(exerciseAvailable(byId('bench'),['barbell','bench-flat'])).toBe(false);expect(exerciseAvailable(byId('rdl'),['barbell'])).toBe(false);
});
it('distinguishes a confirmed safe walking route and recovery from unknown conditioning equipment',()=>{
 const bare=createAdaptivePrescription(input({priority:'engine'})),route=createAdaptivePrescription(input({priority:'engine',equipment:['outdoor-route']}));
 expect(bare.weeks[0].sessions.every(s=>s.blocks.every(b=>!b.conditioningMode))).toBe(true);
 expect(route.weeks[0].sessions.every(s=>s.blocks.some(b=>b.conditioningMode==='outdoor-route'&&['aerobic','interval'].includes(b.kind)))).toBe(true);
 expect(doseForReadiness(bare.weeks[0].sessions[0],'R',{equipment:[]}).blocks.every(b=>b.kind==='mobility')).toBe(true);
 expect(doseForReadiness(route.weeks[0].sessions[0],'R',{equipment:route.equipment}).blocks.some(b=>b.conditioningMode==='outdoor-route')).toBe(true);
});
it('validates new snapshots and unloaded logs but preserves immutable earlier fixture identities',()=>{
 const prior=JSON.stringify(legacyBackup),coachPrior=JSON.stringify(legacyCoach);expect(validateAdaptiveBackup(legacyBackup)).toEqual(legacyBackup);for(const p of legacyCoach.plans)expect(verifiedCoachManifest(p).manifest).toEqual(p.manifest);expect(JSON.stringify(legacyBackup)).toBe(prior);expect(JSON.stringify(legacyCoach)).toBe(coachPrior);
 const l=appendAdaptivePlan(emptyAdaptiveLedger(),input({equipment:['dumbbells','bench-adjustable']}),{today:start,confirmed:true});
 const wrapper={schema:1,revision:1,ledger:l};expect(validateAdaptiveBackup(wrapper)).toEqual(wrapper);
 const tampered=structuredClone(wrapper);tampered.ledger.plans[0].equipment=['dumbbells','bench-flat'];expect(()=>validateAdaptiveBackup(tampered)).toThrow();
 const local=beginAdaptiveSession(appendAdaptivePlan(emptyAdaptiveLedger(),input(),{today:start,confirmed:true}),start,{today:start,readiness:'G',cleared:true}),s=Object.values(local.sessions)[0],b=s.dose.blocks.find(b=>b.unloaded);
 expect(()=>logAdaptiveSet(local,s.id,{exerciseId:b.id,index:0,reps:6,kg:5,completed:true})).toThrow();
 const logged=logAdaptiveSet(local,s.id,{exerciseId:b.id,index:0,reps:6,kg:null,completed:true});expect(validateAdaptiveBackup({schema:1,revision:1,ledger:logged})).toBeTruthy();
});

it('selects an actual flat dumbbell press for a confirmed flat bench, including an older beginner, without labelling it incline or inventing a video',()=>{
 const movement=byId('flat-db');
 expect(exerciseAvailable(movement,['dumbbells','bench-flat'])).toBe(true);
 expect(exerciseAvailable(movement,['dumbbells','bench-adjustable'])).toBe(true);
 expect(exerciseAvailable(movement,['dumbbells','bench'])).toBe(false);
 expect(exerciseAvailable(movement,['bench-flat'])).toBe(false);
 for(const [age,experience] of [[30,'new'],[30,'experienced'],[70,'new']]){
  const p=createAdaptivePrescription(input({age,experience,minutes:45,equipment:['dumbbells','bench-flat']}));
  const work=p.weeks[0].sessions.flatMap(s=>s.blocks),press=work.find(b=>b.id==='flat-db');
  expect(press).toBeTruthy();expect(press.library).toBe('FLAT DUMBBELL BENCH PRESS');expect(press.clip).toBeNull();
  expect(press.effort.method).toBe('rir');expect(press.cue).toContain('Log the weight of one dumbbell.');
  expect(work.every(b=>b.id!=='incline-db'&&b.id!=='bench')).toBe(true);
  if(age>=65)expect(press.effort.min).toBeGreaterThanOrEqual(3);
 }
});
