// CYCLE 10 (7), CANDIDATE, NOT IN THE MAIN LINE: spare time on a fighter's clear day. Invented athletes only.
// OWNER'S DECISION D (1 January 2027): a switch the athlete turns on ("clear-day-support" among their own choices).
// Off for everyone until they do; with it off every programme is built exactly as before.
// With it on: a 90-minute lifting visit on a day with no combat, a full day clear of hard combat each side, may carry up to two
// supporting lifts the week does not have (two sets each, four sets a week at most): pulling from above, the upper back,
// calves. Nothing is removed or shortened, the visit keeps its label, and the week never has more lifting sets than the
// same athlete's programme with no combat at all.
// That every other block of every week is identical to the build without the rule is proved against that build by
// scripts/audit-cycle10-claude-clear-day-support-proof.mjs (a unit test has no second build to compare with).
import {describe,expect,it} from 'vitest';
import {createAdaptivePrescription,CLEAR_DAY_SUPPORT_LIFTS,CLEAR_DAY_SUPPORT_SETS,CLEAR_DAY_SUPPORT_SETS_OVER,CLEAR_DAY_SUPPORT_RESERVE} from './adaptive-prescription-core.js';
import {preferenceIds,equipmentIds,equipmentLabel,isChoiceId,nextPlanChoices} from './adaptive-catalog.js';
import {WEEKDAYS} from './adaptive-schedule.js';

const ON='clear-day-support';   // the athlete's switch
const fullKit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const dumbbellKit=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const full=[...fullKit,ON],dumbbells=[...dumbbellKit,ON];
const base={id:'c10-clear',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'experienced',equipment:full,combat:{thu:'hard'},combatMinutes:{thu:90}};
const SUPPORT=['pulldown','face-pull','one-arm-row','floor-calf'];
const NOTE=/^A clear day with time to spare: (one supporting lift fits|two supporting lifts fit) with full rest, because you chose this option\. There is no hard combat the day before or the day after\. Nothing else is shortened\. Leave plenty in reserve the first time you do a lift\.$/;
const gap=(a,b)=>{const g=Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b));return Math.min(g,7-g);};
const lifting=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+(b.sets||0),0);
// the lifts the rule added to a visit: the blocks just before the cardio (or the last blocks), as many as its line says
const added=s=>{
 const note=s.warnings.find(t=>NOTE.test(t));if(!note)return [];
 const n=note.includes('one supporting lift')?1:2,cardio=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind)),end=cardio<0?s.blocks.length:cardio;
 return s.blocks.slice(end-n,end);
};
const changedVisits=plan=>plan.weeks.flatMap(w=>w.sessions.filter(s=>s.warnings.some(t=>NOTE.test(t))).map(s=>({w,s})));
const says=plan=>plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.warnings)).filter(t=>t.startsWith('A clear day with time to spare'));
const built=new Map(),plan=raw=>{const k=JSON.stringify(raw);if(!built.has(k))built.set(k,createAdaptivePrescription(raw));return built.get(k);};
const grid=function*(){
 for(const [combat,combatMinutes] of [[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}]])
  for(const equipment of [full,dumbbells])for(const days of [['mon','wed','sat'],['mon','tue','thu','sat']])for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])
   yield {...base,combat,combatMinutes,equipment,days,priority,experience};
};

describe('Cycle 10 (7) candidate: spare time on a fighter\u2019s clear day',()=>{
 it('is a small allowance with a fixed size: two lifts, four sets, at most four of those sets above the weekly limit the other fighter rules use, and three to four reps in reserve',()=>{
  expect([CLEAR_DAY_SUPPORT_LIFTS,CLEAR_DAY_SUPPORT_SETS,CLEAR_DAY_SUPPORT_SETS_OVER,CLEAR_DAY_SUPPORT_RESERVE]).toEqual([2,4,4,[3,4]]);
 });

 it('is the athlete\u2019s own switch: listed among their choices in plain words, kept from plan to plan, and OFF unless they turn it on',()=>{
  expect(preferenceIds).toContain(ON);expect(equipmentIds).toContain(ON);expect(isChoiceId(ON)).toBe(true);
  expect(equipmentLabel(ON)).toBe('I have hard sport days: on a clear gym day with time to spare, add up to two small supporting lifts');
  expect(nextPlanChoices([...fullKit,ON])).toContain(ON);
  // off: every fighter of the grid, and the same athlete with the switch on, differ only by the added lifts and their line
  let differ=0;
  for(const raw of grid()){
   const off=plan({...raw,equipment:raw.equipment.filter(e=>e!==ON)}),on=plan(raw);
   expect(says(off),'off: no line').toEqual([]);
   // with the switch on, taking the added lifts and their line away gives back exactly the programme built with it off
   const stripped=on.weeks.map(w=>w.sessions.map(s=>{const extra=added(s);return {...s,blocks:s.blocks.filter(b=>!extra.includes(b)),warnings:s.warnings.filter(t=>!NOTE.test(t)),plannedMinutes:s.plannedMinutes-extra.reduce((n,b)=>n+b.minutes,0)};}));
   expect(JSON.stringify(stripped)).toBe(JSON.stringify(off.weeks.map(w=>w.sessions)));
   if(says(on).length)differ++;
  }
  expect(differ).toBeGreaterThan(10);
 });

 it('gives a fighter with one hard combat day two supporting lifts on the 90-minute clear day, and says so once',()=>{
  const p=plan(base),week=p.weeks[0],visits=week.sessions.filter(s=>s.warnings.some(t=>NOTE.test(t)));
  expect(visits.length).toBe(1);
  const s=visits[0],lifts=added(s);
  expect(s.stress).toBe('hard');expect(s.minutes).toBe(90);expect(p.profile.combat[s.day]||'none').toBe('none');
  expect(gap(s.day,'thu')).toBeGreaterThanOrEqual(2);
  expect(lifts.map(b=>b.sets)).toEqual([2,2]);
  expect(lifts.every(b=>SUPPORT.includes(b.id))).toBe(true);
  expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 });

 it('works with dumbbells and a bench only: a one-arm row and bodyweight calf raises',()=>{
  const p=plan({...base,equipment:dumbbells}),ids=new Set(changedVisits(p).flatMap(({s})=>added(s).map(b=>b.id)));
  expect(ids.size).toBeGreaterThan(0);
  for(const id of ids)expect(['one-arm-row','floor-calf']).toContain(id);
 });

 it('holds its limits for every fighter it reaches',()=>{
  let reached=0,visits=0;
  for(const raw of grid()){
   const p=plan(raw),free=plan({...raw,combat:{},combatMinutes:{}}),hard=WEEKDAYS.filter(d=>raw.combat[d]==='hard');
   for(const [wi,w] of p.weeks.entries()){
    const here=w.sessions.filter(s=>s.warnings.some(t=>NOTE.test(t)));if(!here.length)continue;
    reached++;
    const lifts=here.flatMap(s=>added(s).map(b=>({b,s})));
    // the week: one or two lifts, two sets each, four sets at most, none the week already had, and never a pulldown beside pull-ups
    expect(w.phase).not.toBe('recovery');
    expect(lifts.length).toBeGreaterThanOrEqual(1);expect(lifts.length).toBeLessThanOrEqual(CLEAR_DAY_SUPPORT_LIFTS);
    expect(lifts.reduce((n,{b})=>n+b.sets,0)).toBeLessThanOrEqual(CLEAR_DAY_SUPPORT_SETS);
    for(const {b} of lifts){
     expect(SUPPORT).toContain(b.id);expect(b.sets).toBe(2);
     expect(w.sessions.flatMap(s=>s.blocks).filter(x=>x.id===b.id).length).toBe(1);
     // not explosive, not a heavy low-rep lift, not a squat or deadlift pattern, and with reps left in reserve
     expect(b.kind).not.toBe('power');expect(b.loadingIntent).not.toBe('primary-strength');expect(['squat','hinge']).not.toContain(b.pattern);
     expect(b.effort.method).toBe('rir');expect(b.effort.min).toBeGreaterThanOrEqual(3);expect(b.effort.max).toBeGreaterThanOrEqual(4);
    }
    if(lifts.some(({b})=>b.id==='pulldown'))expect(w.sessions.flatMap(s=>s.blocks).some(x=>x.id==='pullup')).toBe(false);
    // never more lifting in the week than the same athlete's programme with no combat at all
    expect(lifting(w)).toBeLessThanOrEqual(lifting(free.weeks[wi]));
    for(const s of here){
     visits++;
     // the visit: 90 minutes, a hard lifting visit, no combat that day, a full day clear of hard combat each side, inside its time
     expect(s.minutes).toBe(90);expect(s.stress).toBe('hard');expect(s.kind).toMatch(/^full-body-[abc]$/);
     expect(raw.combat[s.day]||'none').toBe('none');
     for(const d of hard)expect(gap(d,s.day)).toBeGreaterThanOrEqual(2);
     expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
     expect(s.warnings.filter(t=>NOTE.test(t)).length).toBe(1);
     // the lifts sit after the rest of the lifting and before any cardio
     const cardio=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind));
     for(const b of added(s))if(cardio>=0)expect(s.blocks.indexOf(b)).toBeLessThan(cardio);
    }
   }
  }
  expect(reached).toBeGreaterThan(100);expect(visits).toBeGreaterThanOrEqual(reached);
 });

 it('reaches only weeks with one or two hard combat days: a week with no clear day gets nothing',()=>{
  for(const raw of grid()){
   const hard=Object.values(raw.combat).filter(v=>v==='hard').length,busy=Object.keys(raw.combat).length;
   if(hard===3||busy===3)expect(says(plan(raw))).toEqual([]);
  }
 });

 it('changes nothing at 45 or 60 minutes, for an athlete new to training, an older athlete, the physique goal, or an athlete with no hard combat',()=>{
  for(const who of [{minutes:45},{minutes:60},{experience:'new'},{age:67},{priority:'physique'},{combat:{},combatMinutes:{}},{combat:{thu:'moderate'},combatMinutes:{thu:60}},{combat:{thu:'light'},combatMinutes:{thu:45}}])
   expect(says(plan({...base,...who}))).toEqual([]);
 });

 it('leaves recovery weeks alone',()=>{
  for(const raw of [base,{...base,equipment:dumbbells},{...base,priority:'strength'}])
   for(const w of plan(raw).weeks.filter(w=>w.phase==='recovery'))expect(w.sessions.flatMap(s=>s.warnings).some(t=>t.startsWith('A clear day with time to spare'))).toBe(false);
 });

 it('does not add a lift the athlete has asked to leave out',()=>{
  const p=plan({...base,equipment:[...dumbbells,'leave-one-arm-row','leave-floor-calf']});expect(p.equipment??p.profile?.equipment??dumbbells).toContain(ON);
  expect(p.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks)).some(b=>['one-arm-row','floor-calf'].includes(b.id))).toBe(false);
  expect(says(p)).toEqual([]);
 });
});
