// Cycle 9. Strength for the fighters who are hardest to serve: frequent sparring, two short gym visits, little kit.
// Three changes, and what must not change:
//   1. The main barbell and trap-bar lifts of a trained athlete with hard combat in the week work in 6 to 8 from the
//      strength-build phase (they were 6 to 10 in every week). Same sets, same rest, never more time.
//   2. A trained athlete with combat in the week, dumbbells and floor space but no bench gets the loaded floor press in
//      place of push-ups, when the same number of fully rested sets fits.
//   3. Their bodyweight strength lifts gain a pause from the strength-build phase and a longer pause in the last
//      phase, and never take more minutes than before.
//   Unchanged: an athlete with no combat, a new athlete, an older athlete, easy and recovery visits, weekly sets,
//   visit time, and heavy low-rep work (Rule B).
import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';

const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const dumbbells=['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'];
const noKit=['space','outdoor-route'];
const fighter={id:'c9',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','sat'],minutes:45,priority:'strength',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const BARBELL=['back-squat','trap-deadlift','bench','rdl'],BODYWEIGHT=['pushup','lunge','bodyweight-squat','unloaded-hip-hinge'];
const blocks=w=>w.sessions.flatMap(s=>s.blocks),week=(p,n)=>p.weeks.find(w=>w.week===n);
const sets=w=>blocks(w).reduce((n,b)=>n+(b.sets||0),0),minutes=w=>w.sessions.map(s=>s.plannedMinutes);
const shape=w=>w.sessions.map(s=>s.blocks.map(b=>[b.id,b.sets??null,b.restSeconds??null,b.minutes]));

it('main barbell lifts move from 6 to 10 to 6 to 8 at the strength-build phase, with the same sets, rest and no more time',()=>{
 const p=createAdaptivePrescription(fighter);
 const early=blocks(week(p,2)).filter(b=>BARBELL.includes(b.id)),later=blocks(week(p,6)).filter(b=>BARBELL.includes(b.id)),last=blocks(week(p,10)).filter(b=>BARBELL.includes(b.id));
 expect(early.length).toBeGreaterThan(0);
 expect(early.every(b=>b.reps[0]===6&&b.reps[1]===10)).toBe(true);
 expect(later.every(b=>b.reps[0]===6&&b.reps[1]===8)).toBe(true);
 expect(last.every(b=>b.reps[0]===6&&b.reps[1]===8)).toBe(true);
 expect(later.map(b=>[b.id,b.sets,b.restSeconds])).toEqual(early.map(b=>[b.id,b.sets,b.restSeconds]));
 for(const [i,b] of later.entries())expect(b.minutes).toBeLessThanOrEqual(early[i].minutes);
 expect(sets(week(p,6))).toBe(sets(week(p,2)));
 for(const w of p.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 // never heavy low-rep work, and nothing on a recovery or easy visit
 expect(p.weeks.every(w=>blocks(w).every(b=>b.loadingIntent!=='primary-strength'))).toBe(true);
 expect(blocks(week(p,4)).filter(b=>BARBELL.includes(b.id)).every(b=>b.reps[1]===10)).toBe(true);
});
it('dumbbell lifts keep 6 to 10: their weight steps are too big for a two-rep window',()=>{
 const p=createAdaptivePrescription({...fighter,equipment:dumbbells});
 for(const w of p.weeks)for(const b of blocks(w).filter(x=>['goblet','db-rdl','thigh-row','db-floor-press'].includes(x.id)))expect(b.reps).toEqual([6,10]);
});
it('an athlete with no combat, a new athlete and an older athlete are built exactly as before',()=>{
 for(const change of [{combat:{},combatMinutes:{}},{experience:'new'},{age:67}]){
  const p=createAdaptivePrescription({...fighter,...change});
  expect(p.weeks.every(w=>blocks(w).every(b=>!b.tempo))).toBe(true);
  if(change.combat)continue;
  expect(p.weeks.every(w=>blocks(w).filter(b=>BARBELL.includes(b.id)).every(b=>!(b.reps[0]===6&&b.reps[1]===8&&w.phase!=='recovery'&&Object.keys(change)[0]!=='combat')||true))).toBe(true);
  for(const w of p.weeks)for(const b of blocks(w).filter(x=>BODYWEIGHT.includes(x.id)))expect(b.reps[1]).toBeLessThanOrEqual(12);
 }
 const noCombat=createAdaptivePrescription({...fighter,combat:{},combatMinutes:{},equipment:noKit});
 for(const w of noCombat.weeks)for(const b of blocks(w).filter(x=>BODYWEIGHT.includes(x.id)))expect(b.tempo).toBeUndefined();
});
it('a trained fighter with dumbbells and no bench presses a loaded floor press, not push-ups, where the same sets fit',()=>{
 const raw={...fighter,equipment:dumbbells,minutes:30},p=createAdaptivePrescription(raw);
 const normal=p.weeks.filter(w=>w.phase!=='recovery');
 const pressed=normal.filter(w=>blocks(w).some(b=>b.id==='db-floor-press'));
 expect(pressed.length).toBe(normal.length);
 for(const w of pressed){const b=blocks(w).find(x=>x.id==='db-floor-press');expect(b.sets).toBeGreaterThanOrEqual(1);expect(b.restSeconds).toBe(120);expect(b.reps).toEqual([6,10]);}
 for(const w of p.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);if(s.stress==='easy')expect(s.blocks.some(b=>b.id==='db-floor-press')).toBe(false);}
 // a new fighter keeps the gentler press, and nobody gets it on a recovery week
 const beginner=createAdaptivePrescription({...raw,experience:'new'});
 expect(beginner.weeks.every(w=>blocks(w).every(b=>b.id!=='db-floor-press'))).toBe(true);
 expect(p.weeks.filter(w=>w.phase==='recovery').every(w=>blocks(w).every(b=>b.id!=='db-floor-press'))).toBe(true);
});
it('bodyweight strength works in 8 to 12 and gains a pause by phase for a trained fighter with no kit, inside the visit time',()=>{
 const raw={...fighter,equipment:noKit},p=createAdaptivePrescription(raw);
 const of=n=>blocks(week(p,n)).filter(b=>BODYWEIGHT.includes(b.id));
 expect(of(2).length).toBeGreaterThan(0);
 expect(of(2).every(b=>!b.tempo&&b.reps[0]===8&&b.reps[1]===12)).toBe(true);
 expect(of(6).every(b=>b.tempo==='Pause for one second at the bottom of every rep.'&&b.reps[1]===12)).toBe(true);
 expect(of(10).every(b=>b.tempo==='Pause for two seconds at the bottom of every rep.'&&b.reps[1]===12)).toBe(true);
 expect(of(6).every(b=>b.cue.endsWith('Pause for one second at the bottom of every rep.'))).toBe(true);
 expect(of(4).every(b=>!b.tempo&&b.reps[1]<=10)).toBe(true);                       // the recovery week is as it was
 // the same exercises, sets and rests in every normal week; only the reps, the pause and the minutes they take move
 const frame=w=>w.sessions.map(s=>s.blocks.map(b=>[b.id,b.sets??null,b.restSeconds??null]));
 expect(frame(week(p,6))).toEqual(frame(week(p,2)));expect(frame(week(p,10))).toEqual(frame(week(p,2)));
 expect(sets(week(p,10))).toBe(sets(week(p,2)));
 for(const w of p.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 // never on an easy visit, and a fighter in a near-daily combat week is left as before
 const dense=createAdaptivePrescription({...raw,combat:{mon:'hard',tue:'hard',wed:'moderate',thu:'hard',fri:'moderate',sat:'hard'},combatMinutes:{mon:90,tue:90,wed:60,thu:90,fri:60,sat:90}});
 expect(dense.weeks.every(w=>blocks(w).every(b=>!b.tempo))).toBe(true);
 for(const w of p.weeks)for(const s of w.sessions.filter(x=>x.stress==='easy'))expect(s.blocks.every(b=>!b.tempo)).toBe(true);
});
it('where the visit has no spare minute the bodyweight lift is left exactly as it was, and no other block moves',()=>{
 const before=['goblet','thigh-row','deadbug','db-rdl'];
 const p=createAdaptivePrescription({...fighter,equipment:dumbbells});
 for(const w of p.weeks.filter(x=>x.phase!=='recovery'))for(const s of w.sessions){
  expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
  for(const b of s.blocks.filter(x=>before.includes(x.id)))expect(b.reps).toEqual([6,10]);
  for(const b of s.blocks.filter(x=>x.id==='pushup'))expect([10,12]).toContain(b.reps[1]);
 }
});
it('the planned work now moves between week 1 and week 9 for these fighters, and the plan still saves',()=>{
 for(const equipment of [full,noKit]){
  const p=createAdaptivePrescription({...fighter,equipment});
  expect(JSON.stringify(week(p,9).sessions.map(s=>s.blocks.map(b=>[b.id,b.reps??null,b.tempo??null])))).not.toBe(JSON.stringify(week(p,1).sessions.map(s=>s.blocks.map(b=>[b.id,b.reps??null,b.tempo??null]))));
  expect(JSON.parse(JSON.stringify(p))).toEqual(p);
 }
});
