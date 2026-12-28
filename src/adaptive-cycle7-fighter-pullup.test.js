import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {WEEKDAYS,heavySportWindow} from './adaptive-schedule.js';
const gear=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'fighter-pullup',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:90,priority:'power',experience:'some',equipment:gear,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
it('adds only confirmed clear-day reserve pullups, retains all other blocks, no shortened rest or changed recovery',()=>{
 const p=createAdaptivePrescription(raw),q=createAdaptivePrescription({...raw,equipment:gear.filter(x=>x!=='pullup-ready')});
 let added=0;
 for(let i=0;i<p.weeks.length;i++)for(let j=0;j<p.weeks[i].sessions.length;j++){
  const w=p.weeks[i],a=w.sessions[j],b=q.weeks[i].sessions[j];expect(a.plannedMinutes).toBeLessThanOrEqual(a.minutes);
  const supplemental=a.blocks.filter(x=>x.id==='pullup');if(!supplemental.length)continue;added+=supplemental.length;
  expect(w.phase).not.toBe('recovery');expect(raw.combat[a.day]).toBeUndefined();expect(Object.keys(raw.combat).some(h=>near(a.day,h))).toBe(false);
  expect(supplemental[0]).toMatchObject({sets:2,reps:[2,4],effort:{method:'rir',min:4,max:5},progression:'hold'});
  expect(supplemental[0].cue).toMatch(/Never add weight/);
  for(const x of b.blocks)expect(a.blocks).toContainEqual(x);
  for(const x of a.blocks.filter(x=>x.loadingIntent==='primary-strength'))expect(heavySportWindow(p.profile,a.day)).toBe(true);
 }
 expect(added).toBeGreaterThan(0);expect(q.weeks.flatMap(w=>w.sessions).flatMap(s=>s.blocks).filter(x=>x.id==='pullup')).toHaveLength(0);
});
