import {it,expect} from 'vitest';
import {createAdaptivePrescription,doseForReadiness} from './adaptive-prescription-core.js';
import {heavySportWindow,WEEKDAYS} from './adaptive-schedule.js';
const equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'cycle6-fighter',version:1,start:'2026-12-28',age:30,days:['mon','tue','wed','thu','fri','sat'],minutes:90,priority:'strength',experience:'experienced',equipment,combat:{tue:'hard',thu:'hard',sat:'moderate'},combatMinutes:{tue:90,thu:90,sat:60}};
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const bs=w=>w.sessions.flatMap(s=>s.blocks);
const sat=w=>w.sessions.find(s=>s.day==='sat');
it('adds a bounded moderate support dose to a congested strength-focused week without adding a hard day, heavy or near-hard power or deleting recovery',()=>{
 const plan=createAdaptivePrescription(raw);
 for(const w of plan.weeks){
  for(const s of w.sessions){
   expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
   if(s.blocks.some(b=>b.kind==='power'))expect(Object.keys(raw.combat).some(d=>raw.combat[d]==='hard'&&near(d,s.day))).toBe(false);
   expect(s.blocks.some(b=>b.loadingIntent==='primary-strength'&&!heavySportWindow(plan.profile,s.day))).toBe(false);
   if(raw.combat[s.day]==='hard')expect(s.blocks.some(b=>['strength','power','accessory','interval'].includes(b.kind))).toBe(false);
  }
  if(w.phase==='recovery'){expect(sat(w).blocks.some(b=>b.kind==='strength')).toBe(false);continue;}
  const s=sat(w);expect(s.stress).toBe('moderate');
  expect(s.blocks.some(b=>b.id==='rear-foot-split')).toBe(true);
  expect(s.blocks.some(b=>b.id==='legcurl')).toBe(true);
  expect(s.blocks.filter(b=>b.effort.method==='rir').every(b=>b.effort.min>=4)).toBe(true);
  expect(s.blocks.some(b=>b.id==='broad-jump'||b.kind==='interval')).toBe(false);
  const amber=doseForReadiness(s,'Y',{equipment});expect(amber.blocks.every(b=>b.kind!=='power'&&b.kind!=='interval'&&(b.effort.method!=='rir'||b.effort.min>=4))).toBe(true);
  expect(doseForReadiness(s,'ill',{equipment}).blocks).toHaveLength(0);
 }
 expect([0,4,8].map(i=>sat(plan.weeks[i]).blocks.find(b=>b.id==='rear-foot-split').reps)).toEqual([[6,8],[7,9],[8,10]]);
});
it('does not use the added same-moderate-day support path with unknown duration, longer moderate load or an older caution profile',()=>{
 for(const over of [{combatMinutes:{tue:90,thu:90}},{combatMinutes:{tue:90,thu:90,sat:90}},{age:65}]){
  const p=createAdaptivePrescription({...raw,...over});expect(p.weeks.every(w=>!sat(w).warnings.some(v=>v.includes('small reserve-based support dose')))).toBe(true);
 }
});
