import {expect,it} from 'vitest';
import {createAdaptivePrescription as make} from './adaptive-prescription.js';
const raw={id:'trained-cycle5',version:1,start:'2027-01-04',age:30,experience:'experienced',priority:'strength',equipment:['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space','legcurl','pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready'],days:['mon','tue','thu','sat'],minutes:{mon:60,tue:90,thu:60,sat:90},combat:{},combatMinutes:{}};
it('uses a trained long moderate day for complementary strength rather than added hard work or filler',()=>{
 const p=make(raw),w=p.weeks[0],s=w.sessions.find(s=>s.kind==='full-body-c');expect(s.stress).toBe('moderate');
 expect(s.blocks.filter(b=>['rear-foot-split','face-pull'].includes(b.id))).toHaveLength(2);
 expect(s.blocks.filter(b=>['rear-foot-split','face-pull'].includes(b.id)).every(b=>b.sets===2&&b.effort.min>=4&&b.progression==='hold')).toBe(true);
 expect(s.plannedMinutes).toBeGreaterThan(47);expect(s.plannedMinutes).toBeLessThanOrEqual(90);
 expect(w.sessions.filter(s=>s.stress==='hard')).toHaveLength(2);
 expect(w.sessions.find(s=>s.stress==='easy').warnings.some(x=>x.includes('intentionally shorter'))).toBe(true);
 for(const x of [{...raw,age:65},{...raw,combat:{tue:'hard'},combatMinutes:{tue:60}},{...raw,experience:'some'}])expect(make(x).weeks.every(w=>w.sessions.every(s=>!s.warnings.some(x=>x.includes('Long moderate support visit'))))).toBe(true);
});
