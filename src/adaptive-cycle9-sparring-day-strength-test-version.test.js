// Cycle 9, TEST VERSION. A small strength dose on a hard sparring day, for a fighter with no other day. The owner said
// yes to a test build on 29 December 2026. No screen sets strengthOnSparringDay. These tests hold the limits.
import {expect,it} from 'vitest';
import {createAdaptivePrescription,doseForReadiness,SPARRING_DAY_NOTE} from './adaptive-prescription-core.js';
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fighter={id:'c9',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','thu'],minutes:45,priority:'strength',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const on=raw=>createAdaptivePrescription({...raw,strengthOnSparringDay:true}),strength=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0);
it('turns the sparring-day visit into one leg lift, one press and one pull, two sets each at most, and changes no other visit',()=>{
 const own=createAdaptivePrescription(fighter),p=on(fighter);expect(p.strengthOnSparringDay).toBe(true);expect(p.profile).toEqual(own.profile);
 p.weeks.forEach((w,i)=>{expect(w.sessions.find(s=>s.day==='mon')).toEqual(own.weeks[i].sessions.find(s=>s.day==='mon'));if(w.phase==='recovery'){expect(w).toEqual(own.weeks[i]);return;}
  const s=w.sessions.find(x=>x.day==='thu'),lifts=s.blocks.filter(b=>b.kind==='strength');
  expect(lifts.map(b=>b.pattern).sort()).toEqual(['hinge','pull','push']);expect(lifts.every(b=>b.sets<=2&&b.effort.min>=3&&b.reps[1]>=8&&b.loadingIntent!=='primary-strength')).toBe(true);
  expect(s.blocks.some(b=>['power','interval'].includes(b.kind))).toBe(false);expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.warnings).toContain(SPARRING_DAY_NOTE);
  expect(doseForReadiness(s,'R',{equipment:full}).blocks.every(b=>!b.sets)).toBe(true);
 });
});
it('never lets the week hold more strength than the same athlete with no sparring',()=>{
 for(const minutes of [30,45,60])for(const equipment of [full,['dumbbells','space','outdoor-route'],['space','outdoor-route']])for(const days of [['mon','thu'],['tue','thu'],['tue','sat']]){
  const raw={...fighter,minutes,equipment,days},p=on(raw),free=createAdaptivePrescription({...raw,combat:{},combatMinutes:{}});
  p.weeks.forEach((w,i)=>{if(w.phase!=='recovery'&&free.weeks[i].phase===w.phase)expect(strength(w)).toBeLessThanOrEqual(strength(free.weeks[i]));});
 }
});
it('does nothing for a new or older athlete, two hard days running, a near-daily combat week, unknown combat length, or when it is not asked for',()=>{
 for(const change of [{experience:'new'},{age:66},{combat:{wed:'hard',thu:'hard'},combatMinutes:{wed:90,thu:90}},{combat:{mon:'hard',tue:'hard',wed:'moderate',thu:'hard',fri:'moderate',sat:'hard'},combatMinutes:{mon:90,tue:90,wed:60,thu:90,fri:60,sat:90}},{combatMinutes:{}},{days:['mon','sat']}])
  expect(on({...fighter,...change})).toEqual(createAdaptivePrescription({...fighter,...change}));
 expect(createAdaptivePrescription(fighter).strengthOnSparringDay).toBeUndefined();
});
