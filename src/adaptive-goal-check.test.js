import {describe,it,expect} from 'vitest';
import {goalCheck} from './adaptive-goal-check.js';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {focusGoalUnavailable} from './adaptive-focus-delivery.js';
import {WEEKDAYS} from './adaptive-schedule.js';
const GYM=['dumbbells','bench-adjustable','barbell','rack','cable','bike','treadmill'],BALL=['medball','wall'],JUMP=['space','landing-ready'];
const raw=o=>{const combat=o.combat||{};return {id:'x',version:1,start:'2027-01-04',age:29,experience:'some',days:['mon','thu'],minutes:45,priority:'power',equipment:[...GYM,...BALL],physiqueFocus:[],competingSoon:false,...o,combat,combatMinutes:Object.fromEntries(WEEKDAYS.map(d=>[d,combat[d]?60:0]))};};
const pick=(r,xs)=>xs[Math.floor(r()*xs.length)];
const random=seed=>{let a=seed*2654435761>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
const answers=seed=>{const r=random(seed),some=n=>WEEKDAYS.filter(()=>r()<n),days=some(.35),sport=some(pick(r,[0,.2,.45]));const priority=pick(r,['power','power','engine','balanced','strength']);return raw({age:pick(r,[18,24,33,47,58,66]),experience:pick(r,['new','some','experienced']),days:days.length&&days.length<7?days:['wed'],minutes:pick(r,[20,30,45,60]),priority,combat:Object.fromEntries(sport.map(d=>[d,pick(r,['light','moderate','hard'])])),equipment:[...pick(r,[[],['outdoor-route'],['dumbbells'],['dumbbells','outdoor-route'],GYM,GYM.slice(0,5)]),...(priority==='power'?pick(r,[BALL,JUMP]):[])]});};

describe('a goal that cannot be built is caught where it is answered',()=>{
 it('says nothing when the goal can be built',()=>{for(const page of ['goal','days','place']){expect(goalCheck(page,raw({}))).toBeNull();expect(goalCheck(page,raw({priority:'engine'}))).toBeNull();expect(goalCheck(page,raw({priority:'balanced',equipment:[]}))).toBeNull();}});
 it('catches jumps for a new lifter on the goal page, and the ball fixes it',()=>{expect(goalCheck('goal',raw({experience:'new',equipment:JUMP})).text).toMatch(/medicine ball/);expect(goalCheck('goal',raw({experience:'new',equipment:BALL}))).toBeNull();});
 it('names the days that work, and says so when none do',()=>{const hit=goalCheck('days',raw({combat:{tue:'hard',thu:'moderate'},days:['wed']}));expect(hit.addDays).toEqual(['fri','sat','sun']);expect(hit.text).toMatch(/Friday, Saturday or Sunday would work/);const none=goalCheck('days',raw({combat:{mon:'hard',wed:'hard',fri:'hard'},days:['mon','wed','sat']}));expect(none.addDays).toBeUndefined();expect(none.text).toMatch(/none free/);});
 it('offers 30 minutes when 20 is too short',()=>{expect(goalCheck('days',raw({minutes:20})).minutes).toBe(30);});
 it('catches engine with nowhere to do it on the place page',()=>{expect(goalCheck('place',raw({priority:'engine',equipment:['dumbbells']})).text).toMatch(/walk or run/);expect(goalCheck('place',raw({priority:'engine',equipment:['dumbbells','outdoor-route']}))).toBeNull();});
 it('leaves missing answers to the page that asks for them',()=>{expect(goalCheck('days',raw({minutes:15}))).toBeNull();expect(goalCheck('days',raw({days:[]}))).toBeNull();});
 it('nobody passes all three pages and is then refused, and every fix offered works',()=>{let passed=0,fixed=0,stopped=0;
  for(let seed=1;seed<=600;seed++){const a=answers(seed),hits=['goal','days','place'].map(p=>goalCheck(p,a));const refused=focusGoalUnavailable(createAdaptivePrescription(a));
   if(hits.every(h=>!h)){expect(refused).toBe(false);passed++;}else{expect(refused).toBe(true);stopped++;}
   const d=hits[1];if(!hits[0]&&d){if(d.minutes){expect(goalCheck('days',{...a,minutes:d.minutes})).toBeNull();fixed++;}for(const day of d.addDays||[]){expect(goalCheck('days',{...a,days:WEEKDAYS.filter(x=>x===day||a.days.includes(x))})).toBeNull();fixed++;}}
   if(hits.some(Boolean))expect(focusGoalUnavailable(createAdaptivePrescription({...a,priority:'strength'}))).toBe(false);}
  expect(passed).toBeGreaterThan(200);expect(stopped).toBeGreaterThan(50);expect(fixed).toBeGreaterThan(20);},60000);
});
