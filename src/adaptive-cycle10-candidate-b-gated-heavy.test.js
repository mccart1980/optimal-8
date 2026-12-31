import {it,expect} from 'vitest';
import {createAdaptivePrescription,GATED_HEAVY} from './adaptive-prescription-core.js';
// CANDIDATE B (Cycle 10, Claude). Measured, not approved, on its own branch.
// One reserve-based low-rep lift a week for an athlete with SOME experience, behind a gate: barbell technique confirmed
// in the setup, and only from the strength-build phase. More conservative than the experienced athlete's lift: four to
// six reps, at least four in reserve, three minutes' rest, full preparation, no automatic increase.
// Rule B is untouched: with hard combat in the week it is only a 90-minute hard visit inside the clear window.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const plan=(o={})=>createAdaptivePrescription({id:'c10-b',version:1,start:'2027-01-04',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'some',equipment:full,combat:{},combatMinutes:{},...o});
const heavy=w=>w.sessions.flatMap(s=>s.blocks.filter(b=>b.loadingIntent==='primary-strength').map(b=>({...b,day:s.day,visit:s.minutes,stress:s.stress})));
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery');
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'],gap=(a,b)=>{const g=Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b));return Math.min(g,7-g);};

it('an athlete with some experience and confirmed barbell technique gets one conservative low-rep lift a week, from the second phase only',()=>{
 for(const priority of ['balanced','power','strength']){
  const p=plan({priority});
  for(const w of p.weeks){
   const h=heavy(w);
   if(w.phase==='recovery'||w.phase===p.weeks[0].phase){expect(h).toEqual([]);continue;}
   expect(h).toHaveLength(1);
   const b=h[0];
   expect(b.reps).toEqual(GATED_HEAVY.reps);expect(b.reps[0]).toBeGreaterThanOrEqual(4);
   expect(b.effort).toEqual({method:'rir',min:4,max:5});
   expect(b.restSeconds).toBe(180);expect(b.rampPrep.reduce((n,r)=>n+r.seconds,0)).toBeGreaterThanOrEqual(300);
   expect(b.progression).toBe('hold');expect(b.stress).toBe('hard');expect(b.cue).toMatch(/at least four repetitions in reserve/);
   expect(['back-squat','bench','trap-deadlift']).toContain(b.id);
  }
  for(const w of p.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 }
});

it('the gate: no confirmed barbell technique, no lift; a new or older athlete, never; the conditioning and physique goals, never',()=>{
 for(const o of [{equipment:full.filter(x=>x!=='barbell-technique-ready')},{experience:'new'},{age:66},{priority:'engine'},{priority:'physique',physiqueFocus:['upper']},{minutes:45},{equipment:['dumbbells','bench-adjustable','space','outdoor-route']}])
  for(const w of plan(o).weeks)expect(heavy(w)).toEqual([]);
});

it('the experienced athlete keeps exactly the lift they had: three to five reps with three in reserve',()=>{
 const p=plan({experience:'experienced'});
 const all=normal(p).flatMap(heavy);expect(all.length).toBeGreaterThan(0);
 expect(all.every(b=>b.reps[0]===3&&b.reps[1]===5&&b.effort.min===3&&b.effort.max===4&&b.restSeconds===180)).toBe(true);
});

it('Rule B stands: with hard combat it is only a 90-minute hard visit, two clear days from the one hard day, and never in a 60-minute visit',()=>{
 const oneHard={combat:{thu:'hard'},combatMinutes:{thu:90}};
 for(const priority of ['balanced','power','strength']){
  for(const w of plan({...oneHard,priority,minutes:60}).weeks)expect(heavy(w)).toEqual([]);
  for(const w of plan({...oneHard,priority}).weeks)for(const b of heavy(w)){
   expect(b.visit).toBe(90);expect(b.stress).toBe('hard');expect(gap(b.day,'thu')).toBeGreaterThanOrEqual(3);
   expect(b.restSeconds).toBeGreaterThanOrEqual(180);expect(b.rampPrep.reduce((n,r)=>n+r.seconds,0)).toBeGreaterThanOrEqual(300);
  }
  // two or three hard days: never
  for(const combat of [{tue:'hard',thu:'hard'},{mon:'hard',wed:'hard',fri:'hard'}])for(const w of plan({combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,90])),priority}).weeks)expect(heavy(w)).toEqual([]);
 }
});

it('the technique gate is the only thing that changes the programme: without it the athlete has exactly the programme they had, and with it only that one lift differs',()=>{
 const strip=p=>p.weeks.map(w=>w.sessions.map(s=>s.blocks.map(b=>b.loadingIntent==='primary-strength'?b.id+':'+b.sets:JSON.stringify(b))));
 const without=o=>plan({...o,equipment:full.filter(x=>x!=='barbell-technique-ready')});
 for(const o of [{},{priority:'strength'},{priority:'power'},{combat:{thu:'hard'},combatMinutes:{thu:90}},{combat:{thu:'hard'},combatMinutes:{thu:90},priority:'strength'}]){
  const a=plan(o),b=without(o);
  // every week has the same visits, the same exercises in the same order and the same sets of the changed lift
  expect(a.weeks.map(w=>w.sessions.map(s=>s.blocks.map(x=>x.id+':'+(x.sets||0))))).toEqual(b.weeks.map(w=>w.sessions.map(s=>s.blocks.map(x=>x.id+':'+(x.sets||0)))));
  // and every block that is not the low-rep lift is identical in every field
  const sa=strip(a),sb=strip(b);let different=0;
  for(const [i,w] of sa.entries())for(const [j,s] of w.entries())for(const [k,x] of s.entries())if(x!==sb[i][j][k]){different++;expect(a.weeks[i].sessions[j].blocks[k].loadingIntent).toBe('primary-strength');}
  expect(different).toBeGreaterThan(0);
 }
});
