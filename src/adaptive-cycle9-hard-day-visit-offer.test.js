// Cycle 9. A gym visit that falls ON a hard sparring day holds no strength work (no lifting is planned on a hard
// sparring day). The athlete is now offered another day for it, told plainly what the move gives up, and nothing moves
// unless they accept. The offer never lowers a main lift, trunk work or explosive work, never adds leg work the day
// before sparring, never adds a hard gym visit and never removes the week's low-stress day.
import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {hardDayVisitOffer,hardDayVisitTargets,alternativeGymDay} from './adaptive-availability-option.js';
import {WEEKDAYS} from './adaptive-schedule.js';

const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const dumbbells=['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'];
const threeHard={id:'c9',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','fri'],minutes:90,priority:'balanced',experience:'some',equipment:full,combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}};
const twoHard={...threeHard,days:['mon','thu'],minutes:30,priority:'strength',equipment:dumbbells,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const loaded=b=>b.kind==='strength'&&!b.unloaded&&!['pushup','knee-pushup','lunge','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const loadedSets=p=>p.weeks.filter(w=>w.phase!=='recovery').reduce((n,w)=>n+w.sessions.flatMap(s=>s.blocks).filter(loaded).reduce((a,b)=>a+b.sets,0),0);
const ALLOWED_DOWN=['aerobic','mobility','easy'];

it('three gym visits on three sparring days: no loaded lifting in the plan, and one visit is offered the day after sparring',()=>{
 const own=createAdaptivePrescription(threeHard);
 expect(loadedSets(own)).toBe(0);
 expect(alternativeGymDay(threeHard,own)).toBeNull();
 expect(hardDayVisitTargets(threeHard,own)).toEqual(['sat']);
 const o=hardDayVisitOffer(threeHard,own);
 expect(o).toMatchObject({from:'mon',to:'sat',fromSlot:'same',toSlot:'after',onAHardDay:true,days:['sat','wed','fri']});
 expect(o.gains.map(g=>g.key)).toEqual(expect.arrayContaining(['squat','hinge','press','pull']));
 expect(o.losses.every(l=>ALLOWED_DOWN.includes(l.key))).toBe(true);expect(o.losses.length).toBeGreaterThan(0);
 expect(o.placement.after).toBeLessThanOrEqual(o.placement.before);
 const moved=createAdaptivePrescription({...threeHard,days:o.days,minutes:o.minutes});
 expect(loadedSets(moved)).toBeGreaterThan(0);
 // the moved week still obeys every placement rule
 for(const w of moved.weeks)for(const s of w.sessions){
  expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
  if(threeHard.combat[s.day]==='hard')expect(s.blocks.some(loaded)).toBe(false);
  if(Object.keys(threeHard.combat).some(d=>near(d,s.day)))expect(s.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)).toBe(false);
  expect(s.blocks.every(b=>b.loadingIntent!=='primary-strength')).toBe(true);
 }
});
it('with a day clear of hard sparring free, that is the day offered, and the athlete can refuse it',()=>{
 const own=createAdaptivePrescription(twoHard),o=hardDayVisitOffer(twoHard,own);
 expect(o).toMatchObject({from:'thu',to:'sat',toSlot:'clear'});
 expect(o.losses.every(l=>ALLOWED_DOWN.includes(l.key))).toBe(true);
 expect(loadedSets(createAdaptivePrescription({...twoHard,days:o.days,minutes:o.minutes}))).toBeGreaterThan(loadedSets(own));
 const second=hardDayVisitOffer(twoHard,own,{exclude:['sat']});
 expect(second?.to).toBe('sun');
 expect(hardDayVisitOffer(twoHard,own,{exclude:['sat','sun']})).toBeNull();
 expect(hardDayVisitOffer(threeHard,createAdaptivePrescription(threeHard),{exclude:['sat']})).toBeNull();
});
it('is not made without a visit on a hard sparring day, for a new or older athlete, or in a near-daily combat week',()=>{
 const none=[{...twoHard,days:['mon','sat']},{...twoHard,combat:{},combatMinutes:{}},{...twoHard,experience:'new'},{...twoHard,age:65},
  {...twoHard,combat:{mon:'hard',tue:'hard',wed:'moderate',thu:'hard',fri:'moderate',sat:'hard'},combatMinutes:{mon:90,tue:90,wed:60,thu:90,fri:60,sat:90}}];
 for(const raw of none){const own=createAdaptivePrescription(raw);expect(hardDayVisitTargets(raw,own)).toEqual([]);expect(hardDayVisitOffer(raw,own)).toBeNull();}
});
it('never lowers a main lift, trunk work or explosive work, across every pair of gym days',()=>{
 let offers=0;
 for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(const combat of [{tue:'hard',thu:'hard'},{mon:'hard',wed:'hard',fri:'hard'},{tue:'hard',thu:'hard',sat:'hard'}])for(const equipment of [full,dumbbells]){
  const raw={...twoHard,days:[WEEKDAYS[a],WEEKDAYS[b]],equipment,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,90]))};
  const own=createAdaptivePrescription(raw),o=hardDayVisitOffer(raw,own);if(!o)continue;offers++;
  expect(raw.combat[o.from]).toBe('hard');expect(raw.combat[o.to]).toBeUndefined();expect(raw.days.includes(o.to)).toBe(false);
  expect(o.losses.every(l=>ALLOWED_DOWN.includes(l.key))).toBe(true);expect(o.swaps.down).toEqual([]);
  expect(o.placement.after).toBeLessThanOrEqual(o.placement.before);
  const gained=o.gains.filter(g=>['squat','hinge','press','pull'].includes(g.key)).reduce((n,g)=>n+g.after-g.before,0);expect(gained).toBeGreaterThanOrEqual(o.normalWeeks);
  // never the day before hard sparring; a hard visit only on a clear day, and then the offer says so
  const there=createAdaptivePrescription({...raw,days:o.days,minutes:o.minutes}).weeks.some(w=>w.sessions.some(s=>s.day===o.to&&s.stress==='hard'));expect(o.becomesHard).toBe(there);if(there)expect(o.toSlot).toBe('clear');
  expect(Object.keys(combat).some(h=>(WEEKDAYS.indexOf(h)-WEEKDAYS.indexOf(o.to)+7)%7===1)).toBe(false);
 }
 expect(offers).toBeGreaterThan(20);
});
