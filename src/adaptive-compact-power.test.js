import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
const raw={id:'compact-barbell',version:1,start:'2027-01-04',age:30,days:['mon','wed','fri'],minutes:30,priority:'power',experience:'experienced',equipment:['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready'],combat:{}};
const reps=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='power'&&!b.techniqueOnly).reduce((a,b)=>a+b.sets*b.reps[1],0);
it('a confirmed push-press-only short week gets a separate moderate exposure, real barbell squat, hinge and bench, with no new hard visit',()=>{
 const p=createAdaptivePrescription(raw);
 expect(reps(p.weeks[0])).toBe(9);expect(reps(p.weeks[4])).toBe(12);
 for(const w of p.weeks.filter(w=>w.phase!=='recovery')){
  const q=w.sessions.find(s=>s.barbellPowerSplit);
  expect(q.stress).toBe('moderate');
  expect(q.blocks.map(b=>b.id)).toEqual(expect.arrayContaining(['light-push-press','back-squat','bench']));
  expect(w.sessions.flatMap(s=>s.blocks.map(b=>b.id))).toContain('rdl');
  expect(w.sessions.filter(s=>s.stress==='hard')).toHaveLength(2);
  expect(w.sessions.every(s=>s.plannedMinutes<=30)).toBe(true);
  expect(q.blocks.filter(b=>b.sets).every(b=>b.restSeconds>=60&&b.rampPrep.length>0)).toBe(true);
 }
 expect(p.weeks.filter(w=>w.phase==='recovery').every(w=>reps(w)===0)).toBe(true);
 expect(focusDelivery(p)).toMatchObject({doseTier:'foundation',limited:true});
 expect(validateAdaptiveBackup({schema:1,revision:1,ledger:{schema:1,plans:[p],sessions:{}}})).toBeTruthy();
});
it('does not use the dedicated split for novice, older, unconfirmed, hard or uncertain combat schedules',()=>{
 for(const override of [{age:70},{experience:'new'},{equipment:raw.equipment.filter(g=>g!=='push-press-ready')},{combat:{tue:'hard'},combatMinutes:{tue:60}},{combat:{sat:'light'}}]){
  const p=createAdaptivePrescription({...raw,...override});
  expect(p.weeks.every(w=>w.sessions.every(s=>!s.barbellPowerSplit))).toBe(true);
 }
});
it('keeps a loaded press when it fits the same quality power dose and full rests in a short mixed-kit visit',()=>{
 const equipment=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','medball','wall','space','landing-ready','barbell-technique-ready','push-press-ready'];
 const p=createAdaptivePrescription({...raw,days:['mon','thu'],equipment});
 for(const w of p.weeks.filter(w=>w.phase!=='recovery'))for(const s of w.sessions){
  expect(s.blocks.some(b=>['bench','flat-db','incline-db'].includes(b.id))).toBe(true);
  expect(s.blocks.some(b=>b.id==='ball-rotation'&&b.sets===2&&b.restSeconds===120)).toBe(true);
  expect(s.plannedMinutes).toBeLessThanOrEqual(30);
 }
});
it('uses a real spare-time third light coached push-press set only with sufficient foundation and recovery',()=>{
 const gear=['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready','overhead-press-ready'];
 const base={id:'barbell-long',version:1,start:'2027-01-04',age:30,priority:'power',experience:'experienced',days:['mon','thu'],minutes:90,equipment:gear,combat:{}};
 const p=createAdaptivePrescription(base);
 expect(focusDelivery(p)).toMatchObject({doseTier:'working'});
 for(const s of p.weeks[0].sessions){const press=s.blocks.find(b=>b.id==='light-push-press');expect(press.sets).toBe(3);expect(press.reps).toEqual([3,3]);expect(press.restSeconds).toBe(150);expect(s.blocks.filter(b=>b.kind==='strength'&&!b.unloaded).length).toBeGreaterThanOrEqual(2);expect(s.blocks.some(b=>b.pattern==='trunk')).toBe(true);expect(s.plannedMinutes).toBeLessThanOrEqual(90);}
 for(const over of [{minutes:45},{combat:{tue:'hard'},combatMinutes:{tue:60}},{age:70},{equipment:gear.filter(x=>x!=='push-press-ready')}]){const q=createAdaptivePrescription({...base,...over});expect(q.weeks[0].sessions.flatMap(s=>s.blocks).filter(b=>b.id==='light-push-press').every(b=>b.sets<=2)).toBe(true);}
});
