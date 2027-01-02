import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {doseForReadiness} from './adaptive-prescription-core.js';
import {dayWhy,hardCombatNear} from './adaptive-day-why.js';

/* WHY TODAY LOOKS LIKE THIS (1 January 2027; Claude). Invented athletes. The acceptance test is a consultant's: a
   fighter with three hard combat days, and no gym day the builder held back without a line saying why. */
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],home=['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'];
const plan=over=>createAdaptivePrescription({id:'why',version:1,start:'2026-12-28',age:30,days:['mon','wed','sat'],minutes:60,priority:'strength',experience:'some',equipment:full,combat:{thu:'hard'},combatMinutes:{thu:90},...over});
const three=[[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],[{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]],others=[[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const explosive=b=>b.kind==='power'&&!b.techniqueOnly,days=p=>p.weeks.flatMap(w=>w.sessions.map(s=>({w,s})));

describe('Why today looks like this',()=>{
 it('three hard combat days: every gym day of every week says why, in every layout, length, kit and goal that has jumps or throws',()=>{
  let n=0;
  for(const [combat,combatMinutes] of three)for(const equipment of [full,home])for(const d of [['mon','wed','sat'],['tue','thu','sat'],['mon','wed','fri','sat'],['wed','fri','sun']])for(const priority of ['strength','balanced','power'])for(const minutes of [45,60,90]){
   const p=plan({combat,combatMinutes,equipment,days:d,priority,minutes});
   for(const {s} of days(p)){n++;expect(dayWhy(p,s).length,`${d.join('+')} ${priority} ${minutes} ${s.date}`).toBeGreaterThan(0);}}
  expect(n).toBeGreaterThan(3000);
 },120000);
 it('any fighter: an easy day, a day the builder turned down, or a lifting week with no jumps or throws is never left unexplained',()=>{
  for(const [combat,combatMinutes] of others)for(const equipment of [full,home])for(const d of [['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat']])for(const priority of ['strength','balanced','power','engine'])for(const minutes of [45,90]){
   const p=plan({combat,combatMinutes,equipment,days:d,priority,minutes});
   for(const {w,s} of days(p)){const held=w.phase==='recovery'||!s.blocks.some(b=>['strength','accessory','power','interval'].includes(b.kind))||/^(Close to hard combat|Hard sport day|Weekly high-intensity)/.test(s.adjustment||'')||s.blocks.some(b=>b.kind==='strength')&&!w.sessions.some(x=>x.blocks.some(explosive));
    if(held)expect(dayWhy(p,s).length,`${d.join('+')} ${priority} ${minutes} ${s.date}`).toBeGreaterThan(0);}}
 },120000);
 it('gives a cause only where the builder recorded that cause for that day',()=>{
  let caused=0,stated=0;
  for(const [combat,combatMinutes] of [...three,...others])for(const d of [['mon','thu'],['mon','wed','sat'],['mon','wed','fri','sat'],['tue','thu','sat']])for(const priority of ['strength','balanced','power','engine'])for(const minutes of [30,60,90]){
   const p=plan({combat,combatMinutes,days:d,priority,minutes});
   for(const {w,s} of days(p)){if(w.phase==='recovery')continue;const t=dayWhy(p,s).join(' '),near=hardCombatNear(p,s.day),recorded=/^(Close to hard combat|Hard sport day)/.test(s.adjustment||'');
    if(/Today is easy on purpose:|Today is kept lighter:/.test(t)){caused++;expect(near==='today'||recorded&&!!near,s.date+' '+t).toBe(true);}
    if(/Today is kept moderate/.test(t))expect(s.adjustment).toBe('Weekly high-intensity budget reached');
    if(/^Today is an easy day in your plan/.test(t)){stated++;expect(t).not.toMatch(/because|on purpose|between/);}
    if(/no jumps or throws today/i.test(t))expect(s.warnings.some(x=>/^Dedicated power work withheld on or adjacent to hard combat/.test(x))).toBe(true);
    // the plan's one reason covers the plan, so it is never said to be this week's own
    if(/No jumps or throws this week/.test(t))expect(t).toMatch(/No jumps or throws this week\. (The main reason in your plan: |You have not confirmed )/);}}
  expect(caused).toBeGreaterThan(100);expect(stated).toBeGreaterThan(20);
 },120000);
 it('missing kit: says which part this athlete has not confirmed, and where to change it',()=>{
  const line=p=>days(p).flatMap(({s})=>dayWhy(p,s)).find(t=>/medicine ball/.test(t)),bare=full.filter(x=>!['medball','wall'].includes(x));
  const a=plan({equipment:bare.filter(x=>x!=='landing-ready')});
  expect(line(a)).toBe('No jumps or throws this week. You have not confirmed a medicine ball and a throwing wall, or a safe landing for jumps. To change your kit, tap “Change my training plan”.');
  // above the workout the week's reason is left to Today; the day's own reasons stay
  for(const {s} of days(a)){const t=dayWhy(a,s),w=dayWhy(a,s,{planWide:false});expect(w.some(x=>/this week\./.test(x)&&/No jumps/.test(x))).toBe(false);expect(t.filter(x=>!/^No jumps or throws this week/.test(x))).toEqual(w);}
  let onACombatDay=0;for(const [combat,combatMinutes] of others)for(const d of [['mon','wed','sat'],['mon','wed','fri','sat'],['tue','thu','sat']]){const b=plan({equipment:bare,combat,combatMinutes,days:d}),t=line(b);if(!t)continue;onACombatDay++;
   expect(t).toMatch(/medicine ball and a throwing wall, and jumps are not put on a day that also has combat training/);expect(b.equipment).toContain('landing-ready');}
  expect(onACombatDay).toBeGreaterThan(0);
 });
 it('while training is on hold none of it is said: the hold’s own reason is what matters',()=>{
  const p=plan({combat:three[0][0],combatMinutes:three[0][1]});for(const {s} of days(p))expect(dayWhy(p,s,{held:true})).toEqual([]);
 });
 it('the sparring-day strength choice carries its safety line on the day itself',()=>{
  const p=plan({days:['mon','thu'],minutes:45,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90},equipment:[...full,'sparring-day-strength']}),thu=days(p).filter(({w,s})=>s.day==='thu'&&w.phase!=='recovery'&&s.blocks.some(b=>b.kind==='strength'));
  expect(thu.length).toBeGreaterThan(5);for(const {s} of thu)for(const eased of [false,true]){const t=dayWhy(p,s,{eased}).join(' ');expect(t).toMatch(eased?/^Today has a smaller strength dose than planned, because you chose that/:/^Today has a small strength dose, because you chose that/);expect(t).toMatch(/at least six hours/);expect(t).toMatch(/hard knock, do the easy version or leave it out/);}
  // a red check takes the lifting out of the day: then the line says that, and asks for nothing
  for(const {s} of thu){expect(doseForReadiness(s,'R',{equipment:full}).blocks.some(b=>b.kind==='strength')).toBe(false);expect(dayWhy(p,s,{eased:true,liftsToday:false})).toEqual(['Your plan had a small strength dose today, because you chose that for a hard sparring day. Today’s check took it out.']);}
 });
 it('says it plainly: two lines at most, whole sentences, no codes',()=>{
  const seen=new Set();for(const [combat,combatMinutes] of [...three,...others])for(const priority of ['strength','balanced','engine']){const p=plan({combat,combatMinutes,priority,days:['mon','wed','fri','sat']});for(const {s} of days(p)){const t=dayWhy(p,s);expect(t.length).toBeLessThanOrEqual(2);t.forEach(x=>seen.add(x));}}
  for(const t of seen){expect(t).toMatch(/^[A-Z].*\.$/);expect(t).not.toMatch(/undefined|null|Rule B|RIR|stress|\.\./);expect(t.split(' ').length).toBeLessThan(50);}
  expect([...seen].some(t=>/^No jumps or throws this week\. The main reason in your plan: every gym day is a hard combat day/.test(t))).toBe(true);expect([...seen].some(t=>/^Today is easy on purpose: you have hard combat training (today|tomorrow)\.$/.test(t))).toBe(true);
 });
 it('names what a full visit left out to make room for jumps or throws, and stops saying it on an eased day',()=>{
  const p=plan(),{s}=days(p).find(({s})=>s.warnings.some(t=>/this visit gives up/.test(t)));
  expect(dayWhy(p,s)[0]).toMatch(/^Jumps or throws go first today, while you are fresh\. To make room, today leaves out .+\.$/);
  expect(dayWhy(p,s,{eased:true}).some(t=>/Jumps or throws|No jumps/.test(t))).toBe(false);
 });
 it('nothing to explain, nothing said: no hard combat; a coach\u2019s plan; a day not in the plan; a plan saved with no such lines',()=>{
  const p=plan({combat:{},combatMinutes:{}});for(const {w,s} of days(p))if(w.phase!=='recovery'&&!s.warnings.some(t=>/intentionally shorter/.test(t)))expect(dayWhy(p,s)).toEqual([]);
  const q=plan(),{s}=days(q)[0];expect(dayWhy({...q,coachSource:{ref:'x'}},s)).toEqual([]);expect(dayWhy(q,{...s,id:'other'})).toEqual([]);expect(dayWhy(null,s)).toEqual([]);
  expect(()=>dayWhy({...q,warnings:undefined},{...s,warnings:undefined})).not.toThrow();
 });
});
