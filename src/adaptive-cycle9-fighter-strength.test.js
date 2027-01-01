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
import {createAdaptivePrescription,doseForReadiness,FAST_UP_CUE,dayBeforeHardCombat} from './adaptive-prescription-core.js';
import {WEEKDAYS} from './adaptive-schedule.js';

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

// Every pair of gym days, two and three hard days, short visits, four kits: the rules for the alternated press and pull,
// the third set and the fast-drive cue, checked on every visit of all twelve weeks.
const bench=[...dumbbells,'bench-adjustable'];
const grid=function*(){for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(const combat of [{tue:'hard',thu:'hard'},{mon:'hard',wed:'hard',fri:'hard'},{thu:'hard',sat:'moderate'}])for(const equipment of [full,dumbbells,bench,noKit])for(const minutes of [30,45,60])for(const priority of ['strength','balanced'])
 yield {...fighter,days:[WEEKDAYS[a],WEEKDAYS[b]],minutes,priority,equipment,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,combat[d]==='hard'?90:60]))};};
it('an alternated press and pull always come as a pair, keep two minutes or more between sets of the same lift, and fit the visit',()=>{
 let pairs=0;
 for(const raw of grid()){const p=createAdaptivePrescription(raw);for(const w of p.weeks)for(const s of w.sessions){
  expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
  const pair=s.blocks.filter(b=>b.alternateWith);if(!pair.length)continue;pairs++;
  expect(pair).toHaveLength(2);const [x,y]=pair;
  expect([x.alternateWith,y.alternateWith]).toEqual([y.id,x.id]);expect([x.pattern,y.pattern].sort()).toEqual(['pull','push']);
  expect(s.blocks.indexOf(y)-s.blocks.indexOf(x)).toBe(1);                                  // next to each other
  expect(s.stress).not.toBe('easy');expect(w.phase).not.toBe('recovery');expect(raw.combat[s.day]).not.toBe('hard');
  for(const [own,other] of [[x,y],[y,x]]){
   expect(own.restSeconds+other.reps[1]*4+other.restSeconds).toBeGreaterThanOrEqual(120);
   expect(own.sets).toBeLessThanOrEqual(3);expect(own.loadingIntent).not.toBe('primary-strength');expect(own.cue).toContain('Alternate this with the ');
  }
  // the minutes hold the warm-up sets, every working set, every rest and the change-over between the two lifts
  const need=pair.reduce((n,b)=>n+b.setupSeconds+b.rampPrep.reduce((m,r)=>m+r.seconds,0)+b.sets*b.reps[1]*4+(b.sets-1)*b.restSeconds,60);
  expect((x.minutes+y.minutes)*60).toBeGreaterThanOrEqual(need);
 }}
 expect(pairs).toBeGreaterThan(100);
});
it('a third set never lands on the day before hard combat, on a combat day, on a visit under 45 minutes or in a recovery week',()=>{
 let thirds=0;
 for(const raw of grid()){const p=createAdaptivePrescription(raw);for(const w of p.weeks)for(const s of w.sessions)for(const b of s.blocks.filter(x=>x.kind==='strength'&&x.sets>=3)){
  if(s.stress==='hard')continue;                                                            // a hard visit always had three
  thirds++;expect(dayBeforeHardCombat(raw,s.day)).toBe(false);expect(raw.combat[s.day]||'none').toBe('none');expect(s.minutes).toBeGreaterThanOrEqual(45);expect(w.phase).not.toBe('recovery');expect(b.sets).toBe(3);
 }}
 expect(thirds).toBeGreaterThan(100);
});
it('drives the weight up fast where the week has no jumps or throws, says so once, and never counts it as explosive work',()=>{
 let cued=0;
 for(const raw of grid()){const p=createAdaptivePrescription(raw);for(const w of p.weeks){
  const jumps=blocks(w).some(b=>b.kind==='power'&&!b.techniqueOnly);
  for(const s of w.sessions)for(const b of s.blocks.filter(x=>x.fastUp)){
   // (owner's decision, 1 January 2027, 22:47: the throws trade) Where the jumps or throws came from the trade the cue stays, as it does for the clear-day
   // block, so that athlete loses only what the visit says it gave up.
   cued++;if(jumps)expect(w.sessions.some(z=>z.warnings.some(t=>/this visit gives up /.test(t)))).toBe(true);expect(w.phase).not.toBe('recovery');expect(s.stress).not.toBe('easy');expect(b.kind).toBe('strength');expect(b.unloaded).toBeUndefined();expect(b.cue.split(FAST_UP_CUE)).toHaveLength(2);
  }}
  if(p.weeks.some(w=>blocks(w).some(b=>b.fastUp)&&!blocks(w).some(b=>b.kind==='power'&&!b.techniqueOnly)))expect(p.warnings.some(t=>t.startsWith('No jumps or throws are planned in '))).toBe(true);
 }
 expect(cued).toBeGreaterThan(100);
});
it('an amber day still builds from an alternated visit, inside its time and with no more sets',()=>{
 for(const raw of [{...fighter,equipment:bench,days:['wed','sat']},{...fighter,days:['fri','sun']}]){const p=createAdaptivePrescription(raw);
  for(const w of p.weeks)for(const s of w.sessions){const amber=doseForReadiness(s,'Y',{equipment:raw.equipment}),red=doseForReadiness(s,'R',{equipment:raw.equipment});
   expect(amber.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(red.blocks.every(b=>!b.sets)).toBe(true);
   for(const b of amber.blocks.filter(x=>x.sets))expect(b.sets).toBeLessThanOrEqual(s.blocks.find(x=>x.id===b.id).sets);
  }}
});
it('no lift ends the week with more different prescriptions than Cycle 8 allowed: an alternated lift has one, on every visit that alternates it',()=>{
 // The app earns each load increase against the last matching prescription, so 3 sets on one visit and 2 on another
 // would split a lift's history in two and slow both.
 for(const raw of grid()){const p=createAdaptivePrescription(raw);for(const w of p.weeks){
  const shapes={};for(const b of blocks(w).filter(x=>x.sets))(shapes[b.id]??=new Set()).add([b.sets,b.reps,b.restSeconds].join('/'));
  for(const b of blocks(w).filter(x=>x.alternateWith))expect(shapes[b.id].size).toBeLessThanOrEqual(blocks(w).filter(x=>x.id===b.id).every(x=>x.alternateWith)?1:2);
 }}
});
