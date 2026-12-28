import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
import {focusDelivery} from './adaptive-focus-delivery.js';

const raw={id:'compact-engine',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:30,priority:'engine',experience:'experienced',equipment:['bike'],combat:{}};
const loading=p=>p.weeks.filter(w=>w.phase!=='recovery');
const work=s=>s.blocks.find(b=>b.intervals);
it('bike-only two short visits spend meaningful time on intervals, preserve weekly foundation, and never invent pulling equipment',()=>{
 const plan=createAdaptivePrescription(raw);
 for(const w of loading(plan)){
  const s=w.sessions.find(s=>s.kind==='engine-priority-mixed');
  expect(s).toBeTruthy();expect(s.blocks.filter(b=>b.sets)).toHaveLength(2);
  expect(work(s).intervals).toEqual({count:3,workSeconds:120,restSeconds:120});
  const all=w.sessions.flatMap(s=>s.blocks);
  expect(all.map(b=>b.pattern)).toEqual(expect.arrayContaining(['squat','hinge','push','trunk']));
  expect(all.some(b=>b.pattern==='pull')).toBe(false);
  expect(w.sessions.every(s=>s.plannedMinutes<=30)).toBe(true);
 }
 expect(focusDelivery(plan)).toMatchObject({limited:true,doseTier:'foundation'});
 expect(focusDelivery(plan).text).toMatch(/missing.*pull/);
 expect(validateAdaptiveBackup({schema:1,revision:1,ledger:{schema:1,plans:[plan],sessions:{}}})).toBeTruthy();
});
it('progresses repeatable efforts when actual spare time permits, not by shortening recovery or adding sets',()=>{
 const p=createAdaptivePrescription({...raw,equipment:['bike','dumbbells','bench-flat']});
 expect(work(p.weeks[0].sessions[0]).intervals.count).toBe(3);
 expect(work(p.weeks[4].sessions[0]).intervals.count).toBe(4);
 for(const w of loading(p)){
  const b=work(w.sessions[0]);expect(b.intervals.restSeconds).toBe(120);
  const all=w.sessions.flatMap(s=>s.blocks);expect(all.map(b=>b.pattern)).toEqual(expect.arrayContaining(['squat','hinge','push','pull','trunk']));
  expect(all.some(b=>b.id==='one-arm-row')).toBe(true);
  expect(w.sessions.every(s=>s.plannedMinutes<=s.minutes)).toBe(true);
 }
});
it('retains novice, older, unknown, moderate, hard and recovery restrictions without expanding hard days',()=>{
 for(const override of [{age:70},{experience:'new'},{combat:{mon:'light'}},{combat:{mon:'moderate'},combatMinutes:{mon:30}},{combat:{tue:'hard'},combatMinutes:{tue:60}},{equipment:['space']}]) {
  const p=createAdaptivePrescription({...raw,...override});
  expect(p.weeks.every(w=>w.sessions.every(s=>s.kind!=='engine-priority-mixed'))).toBe(true);
 }
 const mixed=createAdaptivePrescription({...raw,minutes:{mon:30,thu:60}});
 expect(mixed.weeks[0].sessions.filter(s=>work(s)).map(s=>s.day)).toEqual(['thu']);
 expect(mixed.weeks[0].sessions.find(s=>s.day==='thu').blocks.find(b=>b.intervals).intervals).toEqual({count:2,workSeconds:180,restSeconds:120});
 for(const w of createAdaptivePrescription(raw).weeks.filter(w=>w.phase==='recovery'))expect(w.sessions.every(s=>!work(s))).toBe(true);
});
it('extends the same time-preserving approach to eligible 45-minute and unequal visits, without adding a third hard exposure',()=>{
 for(const minutes of [45,{mon:30,thu:45},{mon:45,thu:30}]){
  const p=createAdaptivePrescription({...raw,minutes}),w=p.weeks[4],s=w.sessions.find(s=>s.kind==='engine-priority-mixed');
  expect(s.minutes).toBe(45);expect(work(s).intervals).toEqual({count:4,workSeconds:180,restSeconds:120});
  expect(w.sessions.flatMap(s=>s.blocks).map(b=>b.pattern)).toEqual(expect.arrayContaining(['squat','hinge','push','trunk']));
  expect(w.sessions.every(s=>s.plannedMinutes<=s.minutes)).toBe(true);
  expect(w.sessions.filter(s=>s.stress==='hard').length).toBeLessThanOrEqual(2);
  expect(w.sessions.find(x=>x!==s).blocks.some(b=>b.kind==='aerobic')).toBe(true);
 }
});
