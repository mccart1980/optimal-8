import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {dayWhy,hardCombatNear} from './adaptive-day-why.js';

/* WHY TODAY LOOKS LIKE THIS (1 January 2027; Claude). Invented athletes. The acceptance test is a consultant's: a
   fighter with three hard combat days, and no gym day the builder held back without a line saying why. */
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],home=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const plan=over=>createAdaptivePrescription({id:'why',version:1,start:'2026-12-28',age:30,days:['mon','wed','sat'],minutes:60,priority:'strength',experience:'some',equipment:full,combat:{thu:'hard'},combatMinutes:{thu:90},...over});
const three=[[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],[{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]],others=[[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const explosive=b=>b.kind==='power'&&!b.techniqueOnly,days=p=>p.weeks.flatMap(w=>w.sessions.map(s=>({w,s})));

describe('Why today looks like this',()=>{
 it('three hard combat days: every gym day of every week says why, in every layout, length, kit and goal that has jumps or throws',()=>{
  let n=0;
  for(const [combat,combatMinutes] of three)for(const equipment of [full,home])for(const d of [['mon','wed','sat'],['tue','thu','sat'],['mon','wed','fri','sat'],['wed','fri','sun']])for(const priority of ['strength','balanced','power'])for(const minutes of [45,60,90]){
   const p=plan({combat,combatMinutes,equipment,days:d,priority,minutes});
   for(const {s} of days(p)){n++;expect(dayWhy(p,s).length,`${d.join('+')} ${priority} ${minutes} ${s.date}`).toBeGreaterThan(0);}}
  expect(n).toBeGreaterThan(3000);
 },120000);
 it('any fighter: an easy day, a day next to hard combat, or a lifting week with no jumps or throws is never left unexplained',()=>{
  for(const [combat,combatMinutes] of others)for(const equipment of [full,home])for(const d of [['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat']])for(const priority of ['strength','balanced','power','engine'])for(const minutes of [45,90]){
   const p=plan({combat,combatMinutes,equipment,days:d,priority,minutes});
   for(const {w,s} of days(p)){const held=w.phase==='recovery'||!s.blocks.some(b=>['strength','accessory','power','interval'].includes(b.kind))||s.blocks.some(b=>b.kind==='strength')&&(hardCombatNear(p,s.day)||!w.sessions.some(x=>x.blocks.some(explosive)));
    if(held)expect(dayWhy(p,s).length,`${d.join('+')} ${priority} ${minutes} ${s.date}`).toBeGreaterThan(0);}}
 },120000);
 it('says it plainly: two lines at most, whole sentences, no codes',()=>{
  const seen=new Set();for(const [combat,combatMinutes] of [...three,...others])for(const priority of ['strength','balanced','engine']){const p=plan({combat,combatMinutes,priority,days:['mon','wed','fri','sat']});for(const {s} of days(p)){const t=dayWhy(p,s);expect(t.length).toBeLessThanOrEqual(2);t.forEach(x=>seen.add(x));}}
  for(const t of seen){expect(t).toMatch(/^[A-Z].*\.$/);expect(t).not.toMatch(/undefined|null|Rule B|RIR|stress|\.\./);expect(t.split(' ').length).toBeLessThan(50);}
  expect([...seen].some(t=>/^No jumps or throws this week: every gym day is a hard combat day/.test(t))).toBe(true);expect([...seen].some(t=>/^Today is easy on purpose: you have hard combat training (today|tomorrow)\.$/.test(t))).toBe(true);
 });
 it('names what a full visit left out to make room for jumps or throws, and stops saying it on an eased day',()=>{
  const p=plan(),{s}=days(p).find(({s})=>s.warnings.some(t=>/this visit gives up/.test(t)));
  expect(dayWhy(p,s)[0]).toMatch(/^Jumps or throws go first today, while you are fresh\. To make room, today leaves out .+\.$/);
  expect(dayWhy(p,s,{eased:true}).some(t=>/Jumps or throws|No jumps/.test(t))).toBe(false);
 });
 it('nothing to explain, nothing said: no hard combat; a coach\u2019s plan; a day not in the plan; a plan saved with no such lines',()=>{
  const p=plan({combat:{},combatMinutes:{}});for(const {w,s} of days(p))if(w.phase!=='recovery')expect(dayWhy(p,s)).toEqual([]);
  const q=plan(),{s}=days(q)[0];expect(dayWhy({...q,coachSource:{ref:'x'}},s)).toEqual([]);expect(dayWhy(q,{...s,id:'other'})).toEqual([]);expect(dayWhy(null,s)).toEqual([]);
  expect(()=>dayWhy({...q,warnings:undefined},{...s,warnings:undefined})).not.toThrow();
 });
});
