// Cycle 8, F1. What the app builds for explosive work is unchanged; what is new is that a fighter whose plan has no
// jumps or throws is told why, once, in plain words. The measuring switches are compare-only and must change nothing
// unless a measuring script passes one.
import {expect,it} from 'vitest';
import {createAdaptivePrescription,EXPLOSIVE_ALLOWANCE_SETS} from './adaptive-prescription-core.js';
import {WEEKDAYS} from './adaptive-schedule.js';

const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const noBall=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const base={id:'c8',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:60,priority:'balanced',experience:'some',equipment:full,combat:{thu:'hard'},combatMinutes:{thu:90}};
const START='No jumps or throws are planned in ';
const lines=plan=>plan.warnings.filter(t=>t.startsWith(START));
const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
const normal=plan=>plan.weeks.filter(w=>w.phase!=='recovery');
const weeksWith=plan=>normal(plan).filter(w=>w.sessions.some(s=>s.blocks.some(explosive))).length;
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
// One build of the app's own plan per invented athlete, shared by every test, so this file stays light on a shared runner.
const builtPlans=new Map(),appPlan=raw=>{const k=JSON.stringify(raw);if(!builtPlans.has(k))builtPlans.set(k,createAdaptivePrescription(raw));return builtPlans.get(k);};
const everyOther=function*(){let i=0;for(const raw of grid())if(i++%2===0)yield raw;};
const grid=function*(){
 for(const [combat,combatMinutes] of [[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}]])
  for(const equipment of [full,noBall])for(const days of [['mon','wed','sat'],['mon','tue','thu','sat']])for(const priority of ['balanced','strength','power','engine','physique'])for(const experience of ['some','experienced'])for(const minutes of [45,90])
   yield {...base,combat,combatMinutes,equipment,days,priority,experience,minutes};
};

it('tells every fighter whose plan has a normal week without jumps or throws why, exactly once, and says nothing when every normal week has them',()=>{
 let silent=0,told=0;
 for(const raw of grid()){
  const plan=appPlan(raw),have=weeksWith(plan),all=normal(plan).length,said=lines(plan);
  if(have===all){expect(said).toEqual([]);silent++;continue;}
  expect(said).toHaveLength(1);told++;
  expect(said[0].startsWith(START+(have===0?'any normal week: ':(all-have)+' of the '+all+' normal weeks: '))).toBe(true);
  expect(said[0]).not.toMatch(/undefined|null/);
 }
 expect(silent).toBeGreaterThan(0);expect(told).toBeGreaterThan(0);
});

it('gives the reason that applies, in plain words',()=>{
 const why=raw=>lines(createAdaptivePrescription(raw))[0];
 expect(why({...base,experience:'new'})).toBe(START+'any normal week: this plan builds a foundation first for someone new to training.');
 expect(why({...base,age:66})).toBe(START+'any normal week: this plan uses lower-impact options for older adults.');
 expect(why({...base,combatMinutes:{}})).toBe(START+'any normal week: the length of your combat sessions was not given.');
 expect(why({...base,combat:{mon:'moderate',tue:'hard',wed:'moderate',thu:'hard',fri:'moderate',sat:'moderate'},combatMinutes:{mon:60,tue:90,wed:60,thu:90,fri:60,sat:60}})).toBe(START+'any normal week: combat training is near-daily, so recovery comes first.');
 expect(why({...base,days:['tue','thu','sat'],combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}})).toBe(START+'any normal week: every gym day is a hard combat day or the day before or after one.');
 expect(why({...base,minutes:30})).toBe(START+'any normal week: your gym visits are shorter than 45 minutes.');
 expect(why({...base,minutes:{mon:30,wed:60,sat:60},combat:{wed:'hard',fri:'hard'},combatMinutes:{wed:90,fri:90}})).toBe(START+'any normal week: the visit clear of hard combat is shorter than 45 minutes.');
 // the goal is named only when it is the one thing in the way; otherwise the reason that would stop it under any goal
 const twoGymDays={...base,equipment:noBall,days:['mon','sat'],minutes:90,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
 expect(why({...twoGymDays,priority:'engine'})).toBe(START+'any normal week: conditioning is the goal you chose, so the gym time goes to that first.');
 expect(why({...twoGymDays,priority:'physique',days:['mon','wed','fri','sat']})).toBe(START+'any normal week: physique is the goal you chose, so the gym time goes to muscle-building sets first.');
 // With the two-set explosive allowance (Cycle 8) a full week no longer keeps explosive work out, so "the week is at its
 // limit" is no longer the reason. At 60 minutes what is in the way is time, whatever the goal. At 90 minutes there is
 // time: the goal is then the one thing in the way, and with a goal that has explosive work there is nothing to say.
 const noTime=START+'any normal week: the visit clear of hard combat has no time left for it without removing main lifts.';
 expect(why({...base,priority:'engine'})).toBe(noTime);
 expect(why({...base,priority:'physique'})).toBe(noTime);
 expect(why(base)).toBe(noTime);
 expect(why({...base,minutes:90,priority:'engine'})).toBe(START+'any normal week: conditioning is the goal you chose, so the gym time goes to that first.');
 expect(why({...base,minutes:90,priority:'physique'})).toBe(START+'any normal week: physique is the goal you chose, so the gym time goes to muscle-building sets first.');
 expect(why({...base,minutes:90})).toBeUndefined();
 expect(why({...base,equipment:noBall,combat:{tue:'hard',thu:'hard',sat:'moderate'},combatMinutes:{tue:90,thu:90,sat:60},minutes:45})).toBe(START+'any normal week: there is no confirmed medicine ball and throwing wall for throws, and jumps are not added on a day that also has combat training or without a confirmed safe landing.');
});

it('says nothing to an athlete with no hard combat day',()=>{
 for(const combat of [{},{thu:'moderate'},{tue:'light',thu:'moderate'}]){
  const plan=createAdaptivePrescription({...base,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,60]))});
  expect(lines(plan)).toEqual([]);
 }
});

it('adds the technique-practice sentence only to a plan that contains technique-only blocks',()=>{
 const sentence=' The technique practice in this plan is not counted as explosive work.';let withTechnique=0,without=0;
 for(const raw of grid()){
  const plan=appPlan(raw),said=lines(plan)[0];if(!said)continue;
  const technique=plan.weeks.some(w=>w.sessions.some(s=>s.blocks.some(b=>b.techniqueOnly)));
  expect(said.endsWith(sentence)).toBe(technique);
  technique?withTechnique++:without++;
 }
 expect(without).toBeGreaterThan(0);expect(withTechnique).toBeGreaterThanOrEqual(0);
});

// ---- The two-set explosive allowance (approved by the owner, 29 December 2026). ----
// Before it, the first explosive block of a week had to fit inside the weekly set allowance, and a full week had none.
// Now that one block of two sets may sit outside the allowance, on a visit that was already legal for it.
// CYCLE 10 (7), candidate: a fighter's 90-minute clear day may carry one or two supporting lifts, added last of all the
// week's rules. This test is about what was there before that, so those lifts are set aside here: on the visit that
// says so, they are the blocks just before the cardio (or the last blocks). That the candidate changes nothing else
// is proved block by block against the build without it by scripts/audit-cycle10-claude-clear-day-support-proof.mjs.
const CLEAR_DAY_NOTE=/^A clear day with time to spare: (one) supporting lift fits|^A clear day with time to spare: (two) supporting lifts fit/;
const beforeClearDaySupport=plan=>({...plan,weeks:plan.weeks.map(w=>({...w,sessions:w.sessions.map(s=>{
 const note=s.warnings.find(t=>CLEAR_DAY_NOTE.test(t));if(!note)return s;
 const n=note.includes('one supporting lift')?1:2,cardio=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind)),end=cardio<0?s.blocks.length:cardio;
 return {...s,blocks:[...s.blocks.slice(0,end-n),...s.blocks.slice(end)],warnings:s.warnings.filter(t=>t!==note)};
})}))});
const fnv=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h;};
// Everything in a programme except its explosive blocks: every visit, every exercise, its sets and its minutes.
const everythingElse=plan=>plan.weeks.map(w=>w.sessions.map(s=>s.day+'='+s.blocks.filter(b=>!explosive(b)).map(b=>b.id+':'+(b.sets||0)+':'+(b.minutes||0)).join(',')).join('|')).join('/');
const perWeek=(plan,f)=>plan.weeks.map(w=>w.sessions.flatMap(s=>s.blocks).reduce((n,b)=>n+f(b),0));

it('the allowance is two sets',()=>{expect(EXPLOSIVE_ALLOWANCE_SETS).toBe(2);});

it('gives a fighter whose week was at its set limit six explosive reps in every normal week, and changes nothing else in the programme',()=>{
 // `rest` is a fingerprint of everything except the explosive blocks, taken from the build BEFORE the allowance
 // (commit b931cff): every visit, exercise, set count and minute count in all 12 weeks.
 const cases=[
  [{...base,minutes:90},[28,28,28,10,28,28,28,10,28,28,28,10],186246825],
  [{...base,minutes:90,priority:'strength'},[28,28,28,10,28,28,28,10,28,28,28,10],805308637],
  [{...base,minutes:45,days:['mon','tue','thu','sat']},[20,20,20,10,20,20,20,10,20,20,20,10],4146635869]];
 for(const [raw,setsBefore,rest] of cases){
  const plan=beforeClearDaySupport(createAdaptivePrescription(raw));
  expect(perWeek(plan,b=>explosive(b)?b.sets*b.reps[1]:0)).toEqual([6,6,6,0,6,6,6,0,6,6,6,0]);
  expect(perWeek(plan,b=>b.sets||0)).toEqual(setsBefore.map((n,i)=>n+(plan.weeks[i].phase==='recovery'?0:2)));
  expect(fnv(everythingElse(plan))).toBe(rest);
  expect(lines(plan)).toEqual([]);
  const said=plan.weeks[0].sessions.flatMap(s=>s.warnings).filter(t=>t.includes('explosive sets'));
  expect(said).toEqual(['A small quality power exposure fits confirmed equipment, existing moderate or clear gym work and spare minutes, inside the separate weekly allowance of two explosive sets. No scheduled strength, durability or rest has been removed. Stop if speed or technique changes.']);
 }
});

it('never goes past two sets, never changes the goal rule, and adds nothing in a recovery week',()=>{
 let withIt=0,without=0;
 for(const raw of grid()){
  const plan=appPlan(raw);
  for(const w of plan.weeks){
   const sets=w.sessions.flatMap(s=>s.blocks).filter(explosive).reduce((n,b)=>n+b.sets,0);
   if(w.phase==='recovery'){expect(sets).toBe(0);continue;}
   // conditioning and physique goals had no explosive work before the allowance and have none now
   if(['engine','physique'].includes(raw.priority)){expect(sets).toBe(0);continue;}
   // balanced and strength goals: one block of two sets, or none. (A power goal has its own, larger doses, untouched.)
   if(raw.priority!=='power'){expect([0,2]).toContain(sets);sets?withIt++:without++;}
  }
 }
 expect(withIt).toBeGreaterThan(0);expect(without).toBeGreaterThan(0);
});

it('keeps every placement rule: clear of hard combat by a full day each side, never on an easy or short visit, no added jump on a combat day, and every visit inside its time',()=>{
 let blocks=0;
 for(const raw of grid()){
  const plan=appPlan(raw),hard=Object.keys(raw.combat).filter(d=>raw.combat[d]==='hard');
  for(const w of plan.weeks)for(const s of w.sessions){
   expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
   for(const b of s.blocks.filter(explosive)){blocks++;
    expect(hard.some(d=>near(d,s.day))).toBe(false);
    expect(s.stress).not.toBe('easy');expect(s.minutes).toBeGreaterThanOrEqual(45);
    // a jump from this rule never lands on a day with combat training (a power goal's own plan is not this rule)
    if(b.id==='broad-jump'&&raw.priority!=='power')expect(raw.combat[s.day]||'none').toBe('none');
   }
  }
 }
 expect(blocks).toBeGreaterThan(0);
});

it('has no leftover measuring switch: a second argument changes nothing, and no plan carries one',()=>{
 const raw={...base,combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90},days:['tue','thu','sat']};
 for(const r of [base,raw]){
  const built=createAdaptivePrescription(r);
  for(const extra of [{explosiveAllowance:4},{throwsNextToHard:true},{explosiveForEveryGoal:true},{verticalPullOnDeadliftDay:true},{liftAfterLastHardDay:true}])expect(createAdaptivePrescription(r,extra)).toEqual(built);
  expect(built.profile.measure).toBeUndefined();
 }
});
