import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan} from './adaptive-ledger.js';
import {dayTrainingMinutes,hardDayCarbLines,HARD_DAY_BAND,LONG_DAY_FROM} from './adaptive-fuel-guidance.js';
import {todayTargetView} from './today-target.js';
import {physiqueCalorieTargets} from './physique-goal.js';

/* A LONG, HARD DAY SET AGAINST PUBLISHED CARBOHYDRATE GUIDANCE (owner's brief, 1 January 2027, 20:06, item 3; Claude).
   Invented athletes. Information only: these tests hold that it never changes a target, is said only on a long hard
   day with sport in it and only when the target is under the published range, and guesses nothing. */
const start='2026-12-28',kit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fighter=(over={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'fuel',version:1,start,age:30,days:['mon','thu'],minutes:45,priority:'strength',experience:'experienced',equipment:kit,combat:{mon:'hard',wed:'hard',fri:'light'},combatMinutes:{mon:90,wed:90,fri:60},...over},{today:start,confirmed:true});
const target={kcal:3000,p:144,c:444,f:72},training={gym:45,sport:90,total:135},kg=80;

describe('The day’s planned training, in minutes',()=>{
 const l=fighter();
 it('the gym session, and sport marked moderate or hard; light sport and rest count nothing',()=>{
  const mon=dayTrainingMinutes(l,'2026-12-28'),plan=l.plans[0].weeks[0].sessions.find(s=>s.date==='2026-12-28');
  expect(mon).toEqual({gym:plan.plannedMinutes,sport:90,total:plan.plannedMinutes+90});
  expect(dayTrainingMinutes(l,'2026-12-30')).toEqual({gym:0,sport:90,total:90});
  expect(dayTrainingMinutes(l,'2027-01-01')).toEqual({gym:0,sport:0,total:0});
  expect(dayTrainingMinutes(l,'2026-12-29')).toEqual({gym:0,sport:0,total:0});
  const thu=l.plans[0].weeks[0].sessions.find(s=>s.date==='2026-12-31');
  expect(dayTrainingMinutes(l,'2026-12-31')).toEqual({gym:thu.plannedMinutes,sport:0,total:thu.plannedMinutes});
 });
 it('nothing is guessed: no plan, or hard sport with no length given, gives nothing',()=>{
  expect(dayTrainingMinutes(l,'2026-12-20')).toBeNull();
  expect(dayTrainingMinutes(emptyAdaptiveLedger(),start)).toBeNull();
  expect(dayTrainingMinutes(null,start)).toBeNull();
  const unknown=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'fuel2',version:1,start,age:30,days:['tue','thu'],minutes:45,priority:'strength',experience:'experienced',equipment:kit,combat:{mon:'hard'}},{today:start,confirmed:true});
  expect(dayTrainingMinutes(unknown,'2026-12-28')).toBeNull();
 });
});

describe('The hard-day lines',()=>{
 it('a long hard day under the published range: the numbers, plainly, and whose figure it is',()=>{
  expect(hardDayCarbLines({type:'hard',training,kg,target})).toEqual([
   'Today’s plan has about 135 minutes of training, 90 of them your sport. Published sports-nutrition guidance for one to three hours of hard training in a day is 6 to 10 g of carbohydrate per kg of body weight: 480 to 800 g for you. Today’s target gives 444 g.',
   'The app does not raise a target above the intake you reported. If you run short on hard days, review that figure in your nutrition set-up.',
   'During a session longer than about an hour, the same guidance gives 30 to 60 g of carbohydrate an hour.']);
  expect(HARD_DAY_BAND).toEqual([6,10]);
 });
 it('said only when every condition holds',()=>{
  const ask=over=>hardDayCarbLines({type:'hard',training,kg,target,...over});
  expect(ask({type:'gym'})).toEqual([]);expect(ask({type:'rest'})).toEqual([]);
  expect(ask({target:{...target,c:480}})).toEqual([]);expect(ask({target:{...target,c:479}})).toHaveLength(3);
  expect(ask({training:{gym:45,sport:30,total:LONG_DAY_FROM}})).toEqual([]);
  expect(ask({training:{gym:90,sport:0,total:90}})).toEqual([]);
  expect(ask({training:null})).toEqual([]);expect(ask({kg:null})).toEqual([]);expect(ask({kg:NaN})).toEqual([]);expect(ask({kg:20})).toEqual([]);
  expect(ask({target:null})).toEqual([]);
  expect(ask({training:{gym:45,sport:45,total:90}})).toHaveLength(2);
 });
 it('it says nothing about fluid, body weight to lose, or eating less',()=>{
  expect(hardDayCarbLines({type:'hard',training,kg,target}).join(' ')).not.toMatch(/water|fluid|sweat|sauna|cut|lose|less|deficit|dehydrat/i);
 });
});

describe('It never changes the target',()=>{
 const goal={goal:'performance',adult:true,useTargets:true,kg:80,maintenance:2800,maintenanceSource:'reported',focus:[]};
 it('the number on the card is the same with and without it, and the reasons only gain the new lines',()=>{
  const t=physiqueCalorieTargets(goal,{type:'hard',kg:80,readiness:'G'});
  expect(t).toMatchObject({kcal:3000,p:144,f:72});expect(t.c/80).toBeLessThan(6);
  const without=todayTargetView({trainingType:'gym-and-sport',type:'hard',target:t,goal,kg:80}),withIt=todayTargetView({trainingType:'gym-and-sport',type:'hard',target:t,goal,kg:80,training});
  expect(withIt.own.numbers).toBe(without.own.numbers);expect(withIt.log).toEqual(without.log);
  expect(withIt.own.why.slice(0,without.own.why.length)).toEqual(without.own.why);
  expect(withIt.own.why.slice(without.own.why.length)).toEqual(hardDayCarbLines({type:'hard',training,kg:80,target:t}));
  expect(withIt.own.why.length).toBe(without.own.why.length+3);
  expect(physiqueCalorieTargets(goal,{type:'hard',kg:80,readiness:'G'})).toEqual(t);
 });
 it('an ordinary gym day, a day with no target, and a day the app withholds targets say nothing new',()=>{
  const gym=physiqueCalorieTargets(goal,{type:'gym',kg:80,readiness:'G'});
  expect(todayTargetView({trainingType:'gym',type:'gym',target:gym,goal,kg:80,training:{gym:60,sport:0,total:60}}).own.why).toEqual(todayTargetView({trainingType:'gym',type:'gym',target:gym,goal,kg:80}).own.why);
  expect(todayTargetView({trainingType:'gym-and-sport',type:'hard',target:null,goal,kg:80,training,blockedBy:['age']}).own).toBeNull();
  expect(JSON.stringify(todayTargetView({trainingType:'gym-and-sport',type:'hard',target:null,goal,kg:80,training,blockedBy:['fight-camp']}))).not.toMatch(/Published sports-nutrition/);
 });
});
