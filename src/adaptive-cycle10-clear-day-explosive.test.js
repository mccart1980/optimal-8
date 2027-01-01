import {it,expect} from 'vitest';
import {createAdaptivePrescription,EXPLOSIVE_ALLOWANCE_SETS} from './adaptive-prescription-core.js';
// Cycle 10 C (Claude). Built as a candidate, measured, then merged in round 4 on the joint decision of 31 December.
// The exact proof over all 1,536 programmes is scripts/audit-cycle10-claude-clear-day-proof.mjs.
// Sixty fighter programmes (strength goal, two hard combat days and moderate training on the clear day) had no explosive
// work because their one gym day clear of hard combat is the week's easy day. Where the week's own rule has ALREADY
// turned that day into a moderate strength-support visit, and shows it as one, the two-set explosive allowance may go
// first in it. Nothing else about the week changes, and it is kept only if nothing in the week is lower.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'],gap=(a,b)=>{const g=Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b));return Math.min(g,7-g);};
const combat={tue:'hard',thu:'hard',sat:'moderate'},combatMinutes={tue:90,thu:90,sat:60};
const plan=(o={})=>createAdaptivePrescription({id:'c10-c',version:1,start:'2027-01-04',age:30,physiqueFocus:[],days:['mon','wed','fri','sat'],minutes:60,priority:'strength',experience:'experienced',equipment:full,combat,combatMinutes,...o});
const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
const NOTE=/^Two sets of jumps or throws go first on this clear day/,TRADE=/^Two sets of jumps or throws go first on this day, .* this visit gives up /;
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery');

it('puts the two-set explosive block first in the clear day that is already a moderate strength-support visit, and says what the visit is',()=>{
 const p=plan();
 for(const w of normal(p)){
  const withIt=w.sessions.filter(s=>s.blocks.some(explosive));expect(withIt).toHaveLength(1);
  const s=withIt[0],blocks=s.blocks.filter(explosive);
  expect(s.day).toBe('sat');expect(s.kind).toBe('strength-support');expect(s.stress).toBe('moderate');
  expect(blocks).toHaveLength(1);expect(s.blocks[0]).toBe(blocks[0]);
  expect(blocks[0].sets).toBe(EXPLOSIVE_ALLOWANCE_SETS);expect(blocks[0].restSeconds).toBeGreaterThanOrEqual(90);
  // a throw, not a jump: there is combat training on that day
  expect(blocks[0].id).not.toBe('broad-jump');
  expect(s.warnings.filter(x=>NOTE.test(x))).toHaveLength(1);expect(s.warnings.find(x=>NOTE.test(x))).toMatch(/moderate visit, not an easy one/);
  expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
  // a full day clear of hard combat each side, and no other explosive or technique work next to it
  for(const d of ['tue','thu'])expect(gap(s.day,d)).toBeGreaterThanOrEqual(2);
  for(const other of w.sessions.filter(x=>x!==s&&gap(x.day,s.day)<=1))expect(other.blocks.some(b=>b.kind==='power')).toBe(false);
  // a day with no combat and no gym work beyond easy movement is still in the week
  expect(WEEKDAYS.some(d=>d!==s.day&&!combat[d]&&(!w.sessions.some(x=>x.day===d)||w.sessions.find(x=>x.day===d).blocks.every(b=>['mobility','aerobic'].includes(b.kind))))).toBe(true);
 }
 // recovery weeks: none
 for(const w of p.weeks.filter(w=>w.phase==='recovery'))expect(w.sessions.some(s=>s.blocks.some(explosive))).toBe(false);
 expect(p.warnings.some(x=>/No jumps or throws are planned/.test(x))).toBe(false);
});

it('changes nothing else: every other block of every week is identical to the programme without confirmed throwing kit',()=>{
 // Without a medicine ball and wall there is nothing to throw, so that athlete's programme is the one from before.
 // That includes the fast-up coaching cue on the main lifts: it stays where the clear-day block is the only explosive work.
 const a=plan(),b=plan({equipment:full.filter(x=>!['medball','wall'].includes(x))});
 const rest=p=>p.weeks.map(w=>w.sessions.map(s=>[s.day,s.kind,s.stress,...s.blocks.filter(x=>!explosive(x)).map(x=>JSON.stringify(x))]));
 expect(rest(a)).toEqual(rest(b));
 expect(b.weeks.some(w=>w.sessions.some(s=>s.blocks.some(explosive)))).toBe(false);
 for(const w of normal(a))expect(w.sessions.flatMap(s=>s.blocks).filter(x=>x.fastUp).length).toBeGreaterThan(0);
});

it('never where the day is still an easy day, the visit is full, the day is next to hard combat, or the athlete is new or older',()=>{
 // a 60-minute visit already filled by its easy conditioning: this rule adds nothing. (owner's decision, 1 January 2027, 22:47: the throws trade) That
 // visit now gives up the smallest thing that makes the room, and its own line says what. An easy visit still gets nothing.
 const fullVisit=plan({days:['mon','wed','sat']});
 for(const w of fullVisit.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);if(s.blocks.some(explosive)){const traded=s.warnings.some(x=>TRADE.test(x));expect(s.stress).not.toBe('easy');expect(traded||s.warnings.some(x=>NOTE.test(x))&&s.stress==='moderate'&&s.kind==='strength-support').toBe(true);}}
 // an easy visit never carries explosive work
 for(const o of [{},{days:['mon','wed','sat']},{days:['mon','tue','wed','thu','fri','sat']},{minutes:90},{minutes:45}])for(const w of plan(o).weeks)for(const s of w.sessions.filter(s=>s.stress==='easy'))expect(s.blocks.some(b=>b.kind==='power')).toBe(false);
 // no explosive block on or next to a hard combat day, in any layout
 for(const o of [{},{days:['mon','wed','sat']},{days:['mon','tue','wed','thu','fri','sat']},{minutes:90}])for(const w of plan(o).weeks)for(const s of w.sessions.filter(s=>s.blocks.some(explosive)))for(const d of ['tue','thu'])expect(gap(s.day,d)).toBeGreaterThanOrEqual(2);
 for(const o of [{experience:'new'},{age:66}])for(const w of plan(o).weeks)expect(w.sessions.some(s=>s.warnings.some(x=>NOTE.test(x)))).toBe(false);
});

it('leaves every other fighter and every athlete without combat exactly as they were',()=>{
 for(const o of [{combat:{thu:'hard'},combatMinutes:{thu:90}},{combat:{},combatMinutes:{}},{combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90},days:['mon','wed','fri','sat']},{priority:'balanced'},{priority:'power'}])
  for(const w of plan(o).weeks)expect(w.sessions.some(s=>s.warnings.some(x=>NOTE.test(x)))).toBe(false);
});

it('never costs a third set: the block is the separate explosive allowance, so the week keeps every set it had',()=>{
 // Found by the scorecard while this candidate was being built: this athlete's third deadlift set went when the block
 // was counted inside the weekly set limit.
 const light={mon:'light',tue:'hard',wed:'light',thu:'hard',sat:'moderate'},minutes={mon:45,tue:90,wed:45,thu:90,sat:60};
 const withKit=plan({combat:light,combatMinutes:minutes,minutes:45}),noKit=plan({combat:light,combatMinutes:minutes,minutes:45,equipment:full.filter(x=>!['medball','wall'].includes(x))});
 const sets=p=>p.weeks.map(w=>w.sessions.map(s=>s.blocks.filter(b=>!explosive(b)).map(b=>b.id+':'+(b.sets||0)+':'+(b.minutes||0))));
 expect(sets(withKit)).toEqual(sets(noKit));
 expect(normal(withKit).every(w=>w.sessions.some(s=>s.blocks.some(explosive)))).toBe(true);
 expect(normal(withKit).some(w=>w.sessions.some(s=>s.blocks.some(b=>b.id==='trap-deadlift'&&b.sets===3)))).toBe(true);
 // the week's sets: exactly what it had, plus the two explosive sets
 const total=p=>p.weeks.map(w=>w.sessions.flatMap(s=>s.blocks).reduce((n,b)=>n+(b.sets||0),0));
 expect(total(withKit)).toEqual(total(noKit).map((n,i)=>n+(withKit.weeks[i].phase==='recovery'?0:EXPLOSIVE_ALLOWANCE_SETS)));
});
