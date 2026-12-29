// Cycle 8, F1. What the app builds for explosive work is unchanged; what is new is that a fighter whose plan has no
// jumps or throws is told why, once, in plain words. The measuring switches are compare-only and must change nothing
// unless a measuring script passes one.
import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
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
 expect(why({...base,priority:'engine'})).toBe(START+'any normal week: the week\u2019s gym work is already at its limit for your combat load.');
 expect(why({...base,priority:'physique'})).toBe(START+'any normal week: the week\u2019s gym work is already at its limit for your combat load.');
 expect(why(base)).toBe(START+'any normal week: the week\u2019s gym work is already at its limit for your combat load.');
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

it('builds exactly the same plan when no measuring switch is passed: the switches are not in force in the app',()=>{
 for(const raw of everyOther()){
  const built=appPlan(raw);
  expect(createAdaptivePrescription(raw,null)).toEqual(built);
  expect(createAdaptivePrescription(raw,{})).toEqual(built);
  expect(built.profile.measure).toBeUndefined();
  for(const w of built.weeks)for(const s of w.sessions)expect(s.warnings.some(t=>t.startsWith('Measured only'))).toBe(false);
 }
});

it('keeps the spacing rule under every measuring switch: no jumps or throws on a hard combat day or the day before or after one, and no jump added on a day with combat',()=>{
 const SWITCHES=['neckOutsideAllowance','explosiveOutsideAllowance','explosiveBeforeOptionalAccessory','explosiveBeforeEasyTopUp'];
 const all=Object.fromEntries(SWITCHES.map(k=>[k,true]));
 for(const raw of everyOther())for(const measure of [null,...SWITCHES.map(k=>({[k]:true})),all]){
  const built=appPlan(raw),plan=measure?createAdaptivePrescription(raw,measure):built,hard=Object.keys(raw.combat).filter(d=>raw.combat[d]==='hard');
  plan.weeks.forEach((w,i)=>w.sessions.forEach((s,j)=>{
   expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
   for(const b of s.blocks.filter(explosive)){
    expect(hard.some(h=>near(h,s.day))).toBe(false);
    // A jump that a switch adds (one the built plan does not have on that visit) is only ever on a day with no combat.
    if(b.id==='broad-jump'&&!built.weeks[i].sessions[j].blocks.some(x=>x.id==='broad-jump'))expect(raw.combat[s.day]||'none').toBe('none');
   }
  }));
 }
});

it('under a measuring switch, never gives up main work for explosive work: loaded squat, deadlift, press, pulling, trunk and neck sets are never below the built week',()=>{
 const main=w=>{const b=w.sessions.flatMap(s=>s.blocks),sum=f=>b.filter(f).reduce((n,x)=>n+(x.sets||0),0),loaded=x=>x.kind==='strength'&&!x.unloaded;
  return [sum(x=>loaded(x)&&x.pattern==='squat'),sum(x=>loaded(x)&&x.pattern==='hinge'),sum(x=>x.kind==='strength'&&x.pattern==='push'),sum(x=>x.kind==='strength'&&x.pattern==='pull'),sum(x=>x.pattern==='trunk'),sum(x=>x.pattern==='neck'),b.filter(explosive).reduce((n,x)=>n+x.sets*x.reps[1],0)];};
 let gained=0;
 for(const raw of everyOther())for(const measure of [{explosiveOutsideAllowance:true},{explosiveOutsideAllowance:true,explosiveBeforeEasyTopUp:true,explosiveBeforeOptionalAccessory:true,neckOutsideAllowance:true}]){
  const built=appPlan(raw),measured=createAdaptivePrescription(raw,measure);
  built.weeks.forEach((w,i)=>{const was=main(w),is=main(measured.weeks[i]);is.forEach((n,k)=>expect(n).toBeGreaterThanOrEqual(was[k]));if(is[6]>was[6])gained++;});
 }
 expect(gained).toBeGreaterThan(0);
});

it('measured only: throws next to a hard day are never a jump, never on a hard combat day, at most nine a week, and only for an athlete with no gym day clear of hard combat',()=>{
 let placed=0;
 for(const raw of grid()){
  const hard=Object.keys(raw.combat).filter(d=>raw.combat[d]==='hard'),clearDay=raw.days.some(d=>!hard.some(h=>near(h,d)));
  const built=appPlan(raw),measured=createAdaptivePrescription(raw,{throwsNextToHard:true});
  measured.weeks.forEach((w,i)=>{
   let nextToHardReps=0;
   for(const s of w.sessions)for(const b of s.blocks.filter(explosive)){
    if(!hard.some(h=>near(h,s.day)))continue;
    // next to a hard day: only where the athlete has no clear gym day, only a throw, never on the hard day itself
    expect(clearDay).toBe(false);
    expect(['ball-chest','ball-rotation']).toContain(b.id);
    expect(raw.combat[s.day]||'none').toBe('none');
    expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
    nextToHardReps+=b.sets*b.reps[1];
   }
   expect(nextToHardReps).toBeLessThanOrEqual(9);
   if(nextToHardReps)placed++;
   expect(w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0)).toBeGreaterThanOrEqual(built.weeks[i].sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0));
  });
  // and the app itself never does this
  for(const w of built.weeks)for(const s of w.sessions)for(const b of s.blocks.filter(explosive))expect(hard.some(h=>near(h,s.day))).toBe(false);
 }
 expect(placed).toBeGreaterThan(0);
});

it('measured only: a capped explosive allowance adds at most that many sets a week, takes nothing away in any week, keeps the spacing rule, and leaves the goal rule alone unless the goal switch is passed too',()=>{
 const count=(w,f)=>w.sessions.flatMap(s=>s.blocks).filter(f).reduce((n,b)=>n+(b.sets||0),0),loaded=b=>b.kind==='strength'&&!b.unloaded;
 const kept=[b=>loaded(b)&&b.pattern==='squat',b=>loaded(b)&&b.pattern==='hinge',b=>b.kind==='strength'&&b.pattern==='push',b=>b.kind==='strength'&&b.pattern==='pull',b=>b.pattern==='trunk',b=>b.pattern==='neck',b=>b.kind==='accessory',b=>loaded(b)&&Array.isArray(b.reps)&&b.reps[1]<=5,explosive];
 let six=0,twelve=0;
 for(const raw of everyOther())for(const allowance of [2,4]){
  const built=appPlan(raw),measured=createAdaptivePrescription(raw,{explosiveAllowance:allowance}),hard=Object.keys(raw.combat).filter(d=>raw.combat[d]==='hard');
  // the goal still keeps these athletes out: every week is the app's week (only the stated reason may now name the goal)
  if(!['power','strength','balanced'].includes(raw.priority)){expect(measured.weeks).toEqual(built.weeks);continue;}
  measured.weeks.forEach((w,i)=>{
   const was=built.weeks[i];
   for(const f of kept)expect(count(w,f)).toBeGreaterThanOrEqual(count(was,f));
   const added=count(w,()=>true)-count(was,()=>true),moreExplosive=count(w,explosive)-count(was,explosive);
   expect(added).toBeLessThanOrEqual(allowance);expect(added).toBe(moreExplosive);
   if(moreExplosive===2)six++;if(moreExplosive===4)twelve++;
   w.sessions.forEach((s,j)=>{
    expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
    for(const b of s.blocks.filter(explosive)){
     expect(hard.some(h=>near(h,s.day))).toBe(false);
     if(b.id==='broad-jump'&&!was.sessions[j].blocks.some(x=>x.id==='broad-jump'))expect(raw.combat[s.day]||'none').toBe('none');
    }
   });
  });
 }
 expect(six).toBeGreaterThan(0);expect(twelve).toBeGreaterThan(0);
});
