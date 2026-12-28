import {expect,it} from 'vitest';
import {createAdaptivePrescription as make} from './adaptive-prescription-core.js';
const raw={id:'home-cycle5',version:1,age:30,start:'2027-01-04',days:['mon','wed','fri'],minutes:30,priority:'balanced',experience:'new',equipment:['dumbbells','space'],combat:{},combatMinutes:{}};
it('offers the home novice an appropriately rested loaded press without a bench in ordinary weeks',()=>{
 const p=make(raw);
 for(const w of p.weeks.filter(w=>w.phase!=='recovery')){
   const presses=w.sessions.flatMap(s=>s.blocks).filter(b=>b.id==='db-floor-press');
   expect(presses.length).toBeGreaterThan(0);
   expect(presses.every(b=>b.kind==='strength'&&!b.unloaded&&b.restSeconds>=120&&b.rampPrep.length&&b.cue.includes('floor'))).toBe(true);
   expect(w.sessions.every(s=>s.plannedMinutes<=s.minutes)).toBe(true);
 }
});
it('does not invent space, load, bench, readiness or recovery work',()=>{
 for(const x of [{...raw,equipment:['dumbbells']},{...raw,equipment:['dumbbells','space','bench-flat']},{...raw,combat:{thu:'hard'},combatMinutes:{thu:60}},{...raw,age:65}]){
  expect(make(x).weeks.every(w=>w.sessions.every(s=>!s.blocks.some(b=>b.id==='db-floor-press')))).toBe(true);
 }
 expect(make(raw).weeks.filter(w=>w.phase==='recovery').every(w=>w.sessions.every(s=>!s.blocks.some(b=>b.id==='db-floor-press')))).toBe(true);
});
