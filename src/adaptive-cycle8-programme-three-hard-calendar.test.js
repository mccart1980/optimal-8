// Cycle 8, F3(i), measured only. For an athlete with three hard combat days, the builder can lay the week out so the
// lifting sits on the day after the last hard day instead of between two hard days. The app never asks for this.
import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {allocateTrainingWeek,WEEKDAYS} from './adaptive-schedule.js';

const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base={id:'c8-three',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['wed','fri','sun'],minutes:60,priority:'balanced',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90}};
const SWITCH={liftAfterLastHardDay:true};
const lifts=s=>s.blocks.some(b=>b.kind==='strength'&&!b.unloaded);
const sets=(w,f)=>w.sessions.flatMap(s=>s.blocks).filter(f).reduce((n,b)=>n+(b.sets||0),0);
const main=w=>[sets(w,b=>b.kind==='strength'&&!b.unloaded&&b.pattern==='squat'),sets(w,b=>b.kind==='strength'&&!b.unloaded&&b.pattern==='hinge'),sets(w,b=>b.kind==='strength'&&b.pattern==='push'),sets(w,b=>b.kind==='strength'&&b.pattern==='pull'),sets(w,b=>b.pattern==='trunk')];

it('in the app, the week is laid out exactly as before: the switch is not in force',()=>{
 for(const raw of [base,{...base,days:['mon','wed','fri','sat']},{...base,combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}}]){
  expect(allocateTrainingWeek(raw,null)).toEqual(allocateTrainingWeek(raw));
  expect(allocateTrainingWeek(raw,{})).toEqual(allocateTrainingWeek(raw));
  expect(createAdaptivePrescription(raw,{})).toEqual(createAdaptivePrescription(raw));
 }
 // as built: both lifting visits sit between two hard days and Sunday is the easy visit
 const week=createAdaptivePrescription(base).weeks[0];
 expect(week.sessions.filter(lifts).map(s=>s.day)).toEqual(['wed','fri']);
});

it('measured only: lifting moves from the day before the last hard day to the day after it, in every week, with the same work',()=>{
 for(const extra of [{},{minutes:45},{minutes:90,experience:'experienced'},{priority:'strength'},{priority:'engine'},{equipment:['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']}]){
  const raw={...base,...extra},app=createAdaptivePrescription(raw),moved=createAdaptivePrescription(raw,SWITCH);
  moved.weeks.forEach((w,i)=>{
   if(w.sessions.some(lifts)){expect(w.sessions.filter(lifts).map(s=>s.day)).toEqual(['wed','sun']);expect(w.sessions.find(s=>s.day==='fri').stress).toBe('easy');}
   expect(main(w)).toEqual(main(app.weeks[i]));
   for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.stress).not.toBe('hard');expect(s.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)).toBe(false);}
  });
 }
});

it('measured only: changes nothing for an athlete with fewer than three hard days, or with no gym day after the last hard day that has a free day after it',()=>{
 const same=raw=>expect(createAdaptivePrescription(raw,SWITCH)).toEqual(createAdaptivePrescription(raw));
 same({...base,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}});
 same({...base,days:['mon','wed','sat'],combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}});
 same({...base,combat:{},combatMinutes:{}});
 same({...base,days:['mon','wed','fri','sat']});
 same({...base,days:['mon','wed','sat'],combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}});
});

it('measured only: never moves a visit when the week has no such day, or when moving would put training visits on consecutive days',()=>{
 const same=raw=>expect(createAdaptivePrescription(raw,SWITCH)).toEqual(createAdaptivePrescription(raw));
 const three=(hard,days,extra={})=>({...base,days,combat:Object.fromEntries(hard.map(d=>[d,'hard'])),combatMinutes:Object.fromEntries(hard.map(d=>[d,90])),...extra});
 // ChatGPT's wider audit: hard Monday, Tuesday and Thursday with gym on Wednesday, Friday and Saturday. Moving the
 // lifting off Wednesday would put it on Friday and Saturday, back to back. The week stays as the app lays it out.
 for(const minutes of [30,60])for(const priority of ['balanced','strength','power','engine'])same(three(['mon','tue','thu'],['wed','fri','sat'],{minutes,priority}));
 // no gym day that follows a hard day with a free day after it
 same(three(['mon','wed','fri'],['tue','thu','sun']));
 // every such calendar, one goal: a moved week never has more training visits on consecutive days, a visit never changes
 // kind or effort, and the lifting that moves always lands on a day after a hard day with no hard day after it
 const next=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+1)%7],prev=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+6)%7];
 const triples=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++)triples.push([WEEKDAYS[a],WEEKDAYS[b],WEEKDAYS[c]]);
 let moved=0;
 for(const hard of triples)for(const days of triples){
  const raw=three(hard,days),app=allocateTrainingWeek(raw),sw=allocateTrainingWeek(raw,SWITCH);
  if(JSON.stringify(app.sessions)===JSON.stringify(sw.sessions))continue;
  moved++;
  const training=w=>w.sessions.filter(s=>s.stress!=='easy').map(s=>s.day),pairs=t=>t.filter(d=>t.includes(next(d))).length;
  expect(pairs(training(sw))).toBeLessThanOrEqual(pairs(training(app)));
  expect(sw.sessions.map(s=>s.kind+'/'+s.stress).sort()).toEqual(app.sessions.map(s=>s.kind+'/'+s.stress).sort());
  const gained=training(sw).filter(d=>!training(app).includes(d));
  expect(gained.length).toBeGreaterThan(0);
  for(const d of gained){expect(hard.includes(d)).toBe(false);expect(hard.includes(prev(d))).toBe(true);expect(hard.includes(next(d))).toBe(false);}
 }
 expect(moved).toBe(7);
});
