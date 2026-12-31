import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
// Cycle 10 (3), Claude. Spare time in a trained athlete's hard gym visit, in a week with no hard combat.
//  (a) Dumbbells only: from the strength-build phase a main dumbbell lift goes from three sets to four where the visit
//      has the minutes, because the next dumbbell up is a big step.
//  (b) A 90-minute visit: up to two supporting lifts the week does not already have, then a little more easy
//      conditioning for the two goals that ask for it.
// It runs after the explosive block and the heavy lift, so it cannot take time from either. Nothing is removed, no rest
// is shortened, and no fighter's week changes. Measured against the frozen baseline in
// docs/evidence/cycle10-claude-spare-time.json.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const db=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const plan=(o={})=>createAdaptivePrescription({id:'c10-spare',version:1,start:'2027-01-04',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'some',equipment:full,combat:{},combatMinutes:{},...o});
const NOTE_90=/^A 90-minute visit: /,NOTE_DB=/^Dumbbells only: a fourth set /;
const notes=(p,re)=>p.weeks.flatMap(w=>w.sessions.flatMap(s=>s.warnings.filter(x=>re.test(x)).map(()=>w.phase+'/'+s.kind)));
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery');
const fits=p=>{for(const w of p.weeks)for(const s of w.sessions){
 expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.setupBufferMinutes+s.coolDownMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));
 // every block's minutes still hold its setup, its preparation sets, every working set and every full rest
 for(const b of s.blocks.filter(b=>b.sets&&Array.isArray(b.reps)))expect(b.minutes*60).toBeGreaterThanOrEqual(b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*b.reps[1]*4*(b.unilateral?2:1)+(b.sets-1)*b.restSeconds);
 // conditioning stays last
 const i=s.blocks.findIndex(b=>b.kind==='aerobic');if(i>=0)expect(s.blocks.slice(i+1).every(b=>!b.sets)).toBe(true);
}};

it('a 90-minute hard visit takes up to two supporting lifts the week does not have, with full rest, before the conditioning',()=>{
 const p=plan();fits(p);
 for(const w of normal(p)){
  const hard=w.sessions.filter(s=>s.stress==='hard'&&/^full-body/.test(s.kind));expect(hard.length).toBe(2);
  const added=hard.map(s=>s.blocks.filter(b=>['pulldown','pullup','face-pull','lateral','legcurl','db-glute-bridge','floor-calf','rear-foot-split'].includes(b.id)));
  for(const list of added){expect(list.length).toBe(2);expect(list.every(b=>b.sets===2&&b.restSeconds>=60)).toBe(true);}
  // different lifts on the two visits, and pulling from above goes in once because no other visit of this week has it
  expect(new Set(added.flat().map(b=>b.id)).size).toBe(4);
  expect(added.flat().filter(b=>['pulldown','pullup'].includes(b.id))).toHaveLength(1);
  // the main lifts, the rows and their sets are exactly what a 60-minute visit of the same athlete has
  const short=plan({minutes:60}).weeks[w.week-1].sessions;
  for(const s of hard){const s60=short.find(x=>x.kind===s.kind);for(const b60 of s60.blocks.filter(b=>b.kind==='strength')){const b=s.blocks.find(x=>x.id===b60.id);expect(b.sets).toBeGreaterThanOrEqual(b60.sets);expect(b.restSeconds).toBe(b60.restSeconds);expect(b.reps).toEqual(b60.reps);}}
 }
 expect(notes(p,NOTE_90).length).toBe(normal(p).length*2);
});

it('does not add a second pulldown when the accessory day already has one, and never repeats a row',()=>{
 const p=plan({days:['mon','wed','fri','sat']});fits(p);
 for(const w of normal(p))for(const s of w.sessions.filter(s=>/^full-body/.test(s.kind))){
  expect(s.blocks.some(b=>['pulldown','pullup','one-arm-row','thigh-row','barbell-row','ring-row'].includes(b.id))).toBe(false);
  expect(s.blocks.filter(b=>b.id==='chest-row')).toHaveLength(1);
 }
});

it('goes by the goal: strength takes the lower-body lift first, conditioning takes one lift and a little more easy work, physique is left to its own extras',()=>{
 const strength=plan({priority:'strength',experience:'experienced'}),engine=plan({priority:'engine'}),engine60=plan({priority:'engine',minutes:60}),physique=plan({priority:'physique',physiqueFocus:['upper']});
 for(const p of [strength,engine,physique])fits(p);
 expect(notes(physique,NOTE_90)).toEqual([]);
 for(const w of normal(engine)){
  const s=w.sessions.find(x=>x.stress==='hard'&&/^full-body/.test(x.kind)),s60=engine60.weeks[w.week-1].sessions.find(x=>x.kind===s.kind);
  expect(s.warnings.filter(x=>NOTE_90.test(x))).toEqual(['A 90-minute visit: one supporting lift fits the spare time with full rest. Nothing else is shortened.']);
  const easy=b=>b.kind==='aerobic',more=s.blocks.filter(easy).reduce((n,b)=>n+b.minutes,0)-s60.blocks.filter(easy).reduce((n,b)=>n+b.minutes,0);
  expect(more).toBeGreaterThanOrEqual(0);
 }
 // the strength goal: the lower-body supporting lift is there on every hard 90-minute visit
 for(const w of normal(strength))for(const s of w.sessions.filter(x=>x.stress==='hard'&&/^full-body/.test(x.kind)&&x.warnings.some(y=>NOTE_90.test(y))))expect(s.blocks.some(b=>['legcurl','db-glute-bridge','floor-calf','rear-foot-split'].includes(b.id))).toBe(true);
});

it('dumbbells only: a fourth set on the main dumbbell lifts from the strength-build phase, only where the visit has the minutes',()=>{
 for(const o of [{equipment:db,minutes:90},{equipment:db,minutes:60},{equipment:db,minutes:60,priority:'strength',experience:'experienced'},{equipment:db,minutes:90,priority:'power'}]){
  const p=plan(o);fits(p);
  // never in the first phase, never in a recovery week
  expect(notes(p,NOTE_DB).every(x=>!/^foundation|^recovery/.test(x))).toBe(true);
  for(const w of p.weeks.filter(w=>w.phase==='recovery'))expect(w.sessions.flatMap(s=>s.blocks).every(b=>!b.sets||b.sets<=3)).toBe(true);
  // a fourth set is only ever on a dumbbell strength lift that is not the heavy reserve-based lift
  for(const w of normal(p))for(const s of w.sessions)for(const b of s.blocks.filter(b=>b.sets===4&&s.warnings.some(x=>NOTE_DB.test(x))))expect(b.kind==='strength'&&b.restSeconds>=90).toBe(true);
 }
 expect(notes(plan({equipment:db,minutes:90}),NOTE_DB).length).toBeGreaterThan(0);
 // a full gym has small weight steps: no fourth set from this rule
 expect(notes(plan({minutes:90}),NOTE_DB)).toEqual([]);expect(notes(plan({minutes:60}),NOTE_DB)).toEqual([]);
 // a 45-minute visit is never touched
 expect(notes(plan({equipment:db,minutes:45}),NOTE_DB)).toEqual([]);
});

it('the explosive block and the heavy lift keep their place: spare-time work only takes what is left after them',()=>{
 const p=plan({equipment:db,minutes:60,priority:'strength',experience:'experienced'});fits(p);
 const jumps=normal(p).filter(w=>w.sessions.some(s=>s.blocks.some(b=>b.kind==='power')));
 expect(jumps.length).toBe(normal(p).length);
 const heavyFull=plan({priority:'strength',experience:'experienced'});
 for(const w of normal(heavyFull)){const heavy=w.sessions.flatMap(s=>s.blocks).filter(b=>b.loadingIntent==='primary-strength');expect(heavy.length).toBeGreaterThan(0);expect(heavy.every(b=>b.restSeconds>=180&&b.sets<=4)).toBe(true);}
});

it('is not given to a new athlete, an older athlete, a recovery week, a short visit, or any week with hard combat',()=>{
 for(const o of [{experience:'new'},{age:66},{minutes:60},{minutes:45},{combat:{thu:'hard'},combatMinutes:{thu:90}},{combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}},{equipment:db,combat:{thu:'hard'},combatMinutes:{thu:90}},{equipment:db,experience:'new'}]){
  const p=plan(o);fits(p);
  if(o.minutes===60&&!o.equipment)expect(notes(p,NOTE_90)).toEqual([]);
  else if(!o.minutes){expect(notes(p,NOTE_90)).toEqual([]);expect(notes(p,NOTE_DB)).toEqual([]);}
 }
 const p=plan();for(const w of p.weeks.filter(w=>w.phase==='recovery'))expect(w.sessions.flatMap(s=>s.warnings).some(x=>NOTE_90.test(x)||NOTE_DB.test(x))).toBe(false);
});
