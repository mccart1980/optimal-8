import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription,doseForReadiness} from './adaptive-prescription.js';

/* Cycle 10 B. Invented athletes. An athlete with no hard combat in the week now gets the two small rules a fighter's
   clear day already had: one explosive block in a visit's spare minutes, and one reserve-based heavy low-rep lift.
   Nothing is removed for either, no rest is shortened, and with hard combat in the week nothing changes at all. */
const FULL=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const DB=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'],at=d=>WEEKDAYS.indexOf(d),next=(a,b)=>[1,6].includes(Math.abs(at(a)-at(b)));
const make=(o={})=>createAdaptivePrescription({id:'c10b',version:1,start:'2027-01-04',age:30,priority:'balanced',experience:'experienced',equipment:FULL,minutes:90,days:['mon','wed','sat'],combat:{},combatMinutes:{},...o});
const explosive=b=>b.kind==='power'&&!b.techniqueOnly,heavy=b=>b.loadingIntent==='primary-strength';
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery'),recovery=p=>p.weeks.filter(w=>w.phase==='recovery');
const LAYOUTS=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];

describe('explosive work for a trained athlete with no hard combat',()=>{
 it('strength and balanced goals get one block of two sets of three in every normal week, first in its visit, in spare minutes only',()=>{
  let seen=0;
  for(const priority of ['strength','balanced'])for(const experience of ['some','experienced'])for(const equipment of [FULL,DB])for(const minutes of [60,90])for(const days of LAYOUTS){
   const p=make({priority,experience,equipment,minutes,days});
   for(const w of normal(p)){const withIt=w.sessions.filter(s=>s.blocks.some(explosive));
    if(!withIt.length)continue;seen++;
    for(const s of withIt){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.stress).not.toBe('easy');expect(s.minutes).toBeGreaterThanOrEqual(45);expect(explosive(s.blocks[0])).toBe(true);
     for(const b of s.blocks.filter(explosive)){expect(b.reps).toEqual([3,3]);expect(b.sets).toBeGreaterThanOrEqual(2);expect(b.restSeconds).toBeGreaterThanOrEqual(90);}}
    /* never on two days running */
    for(const a of withIt)for(const b of withIt)if(a!==b)expect(next(a.day,b.day)).toBe(false);}
   for(const w of recovery(p))expect(w.sessions.some(s=>s.blocks.some(explosive))).toBe(false);
  }
  expect(seen).toBeGreaterThan(300);
 });
 it('a 60-minute strength athlete with dumbbells has it every normal week where before there was none',()=>{
  const p=make({priority:'strength',experience:'some',equipment:DB,minutes:60,days:['mon','wed','fri','sat']});
  for(const w of normal(p))expect(w.sessions.filter(s=>s.blocks.some(explosive)).length).toBe(1);
 });
 it('not for a conditioning goal, a new athlete or an older one',()=>{
  for(const o of [{priority:'engine'},{experience:'new',priority:'strength'},{age:67,priority:'strength'}]){const p=make(o);
   if(o.priority==='engine'||o.age)expect(p.weeks.some(w=>w.sessions.some(s=>s.blocks.some(explosive)))).toBe(false);
   expect(p.weeks.some(w=>w.sessions.some(s=>s.blocks.some(heavy)))).toBe(false);}
 });
 it('on an amber day the block is gone, and on a red day there is no lifting',()=>{
  const p=make({priority:'strength',experience:'some',minutes:60}),s=normal(p).flatMap(w=>w.sessions).find(x=>x.blocks.some(explosive));
  expect(doseForReadiness(s,'Y',{equipment:FULL}).blocks.some(explosive)).toBe(false);
  expect(doseForReadiness(s,'R',{equipment:FULL}).blocks.some(b=>b.kind==='strength'&&!b.unloaded||explosive(b))).toBe(false);
 });
});

describe('one heavy low-rep lift for a trained athlete whose goal is balanced or power',()=>{
 it('experienced, with a barbell, in a hard visit of 60 minutes or more: three to five reps, three or four left, three minutes\u2019 rest, never an automatic increase',()=>{
  const p=make();let weeks=0;
  for(const w of normal(p)){const lifts=w.sessions.flatMap(s=>s.blocks.filter(heavy).map(b=>({s,b})));expect(lifts.length).toBe(1);weeks++;
   const {s,b}=lifts[0];expect(['back-squat','bench','trap-deadlift']).toContain(b.id);expect(b.reps).toEqual([3,5]);expect(b.effort).toEqual({method:'rir',min:3,max:4});expect(b.restSeconds).toBe(180);expect(b.progression).toBe('hold');
   expect(s.stress).toBe('hard');expect(s.minutes).toBeGreaterThanOrEqual(60);expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);}
  expect(weeks).toBe(normal(p).length);
  for(const w of recovery(p))expect(w.sessions.some(s=>s.blocks.some(heavy))).toBe(false);
 });
 it('the explosive block and the heavy lift are on different visits when the week has two hard visits',()=>{
  const p=make();for(const w of normal(p))for(const s of w.sessions)expect(s.blocks.some(explosive)&&s.blocks.some(heavy)).toBe(false);
 });
 it('a power athlete\u2019s heavy lift may share a visit with the explosive work, which comes first',()=>{
  const p=make({priority:'power'});let both=0;
  for(const w of normal(p))for(const s of w.sessions.filter(x=>x.blocks.some(heavy))){if(s.blocks.some(explosive)){both++;expect(s.blocks.findIndex(explosive)).toBeLessThan(s.blocks.findIndex(heavy));}expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);}
  expect(both).toBeGreaterThan(0);
 });
 it('not without a barbell, not for some experience, not in a 45-minute visit',()=>{
  // Candidate B: some experience WITH confirmed barbell technique now has its own conservative lift (see the candidate's test).
  for(const o of [{equipment:DB},{experience:'some',equipment:FULL.filter(x=>x!=='barbell-technique-ready')},{minutes:45}])expect(make(o).weeks.some(w=>w.sessions.some(s=>s.blocks.some(heavy)))).toBe(false);
 });
});

describe('with hard combat in the week nothing changes: Rule B stands',()=>{
 const clear=(combat,h,o)=>[-2,-1,1,2].every(k=>(combat[WEEKDAYS[(at(h)+k+7)%7]]||'none')==='none');
 it('a heavy primary lift only in a 90-minute hard visit, three clear days from the one hard day, with three minutes\u2019 rest',()=>{
  let seen=0;
  for(const h of WEEKDAYS)for(const priority of ['balanced','power','strength'])for(const minutes of [45,60,90])for(const days of LAYOUTS){
   const combat={[h]:'hard'};let p;try{p=make({priority,minutes,days,combat,combatMinutes:{[h]:90}});}catch{continue;}
   for(const w of p.weeks)for(const s of w.sessions)for(const b of s.blocks.filter(heavy)){seen++;
    const gap=Math.abs(at(s.day)-at(h));expect(Math.min(gap,7-gap)).toBeGreaterThanOrEqual(3);expect(s.minutes).toBe(90);expect(s.stress).toBe('hard');expect(w.phase).not.toBe('recovery');expect(b.restSeconds).toBeGreaterThanOrEqual(180);expect(clear(combat,h)).toBe(true);expect(combat[s.day]).toBeUndefined();}
  }
  expect(seen).toBeGreaterThan(0);
 });
 it('a fighter whose visits are 60 minutes has no heavy primary lift, whatever the goal',()=>{
  for(const priority of ['balanced','power','strength'])for(const days of LAYOUTS){const p=make({priority,minutes:60,days,combat:{thu:'hard'},combatMinutes:{thu:90}});
   expect(p.weeks.some(w=>w.sessions.some(s=>s.blocks.some(heavy)))).toBe(false);}
 });
 it('two hard days: no heavy primary lift at all, and no explosive block on or next to a hard day',()=>{
  for(const priority of ['balanced','power','strength'])for(const days of LAYOUTS){const combat={tue:'hard',thu:'hard'},p=make({priority,days,combat,combatMinutes:{tue:90,thu:90}});
   expect(p.weeks.some(w=>w.sessions.some(s=>s.blocks.some(heavy)))).toBe(false);
   for(const w of p.weeks)for(const s of w.sessions.filter(x=>x.blocks.some(explosive)))for(const h of ['tue','thu'])expect(s.day===h||next(s.day,h)).toBe(false);}
 });
});
