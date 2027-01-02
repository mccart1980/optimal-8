import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {firstPlanLines,focusDelivery} from './adaptive-focus-delivery.js';
const WD=['mon','tue','wed','thu','fri','sat','sun'],GYM=['dumbbells','bench-adjustable','barbell','rack','cable','bike','treadmill'];
const plan=o=>{const combat=o.combat||{};return createAdaptivePrescription({id:'x',version:1,start:'2027-01-04',age:29,experience:'some',days:['mon','thu'],minutes:45,priority:'balanced',equipment:GYM,physiqueFocus:[],competingSoon:false,...o,combat,combatMinutes:Object.fromEntries(WD.map(d=>[d,combat[d]?60:0]))});};
const text=(o,today)=>firstPlanLines(plan(o),today).map(x=>x.text);
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery').map(w=>w.sessions.flatMap(s=>s.blocks));
describe('the first lines an athlete reads about their plan',()=>{
 it('the everyday goal says what it gives and why there is nothing explosive, with no warning words',()=>{
  const t=text({});expect(t[0]).toMatch(/^Every normal week: strength/);expect(t.join(' ')).toContain('No jumps or throws yet. They need a medicine ball and a wall, or clear space and soft, pain-free landings.');
  expect(t.join(' ')).not.toMatch(/Important|limited|accept|emphasis|dose tier|constrained/i);
 });
 it('someone at home with nothing for cardio is told what would add it',()=>{expect(text({equipment:['dumbbells']}).join(' ')).toContain('No cardio yet. It needs a safe place to walk or run, a bike or a treadmill.');});
 it('someone who does their own cardio is told that is why none is added',()=>{const p=plan({equipment:[...GYM,'own-cardio']});if(!normal(p).some(b=>b.some(x=>['aerobic','interval'].includes(x.kind))))expect(firstPlanLines(p).map(x=>x.text).join(' ')).toContain('because you do your own');});
 it('a start in the middle of a week names the day explosive work begins',()=>{
  const p=plan({priority:'power',equipment:[...GYM,'medball','wall'],days:['mon','wed'],combat:{tue:'moderate',thu:'hard'}}),t=firstPlanLines(p,'2027-01-05').map(x=>x.text).join(' ');
  const on=p.weeks.flatMap(w=>w.sessions).find(s=>s.date>='2027-01-05'&&s.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly));expect(on).toBeTruthy();if(on.date!=='2027-01-06')expect(t).toContain('Your first explosive work: Monday 11 January.');
 });
 it('every plan the app calls limited says why, and nothing it says is untrue',()=>{
  let seen=0;for(const priority of ['balanced','strength','power','engine','physique'])for(const experience of ['new','some','experienced'])for(const equipment of [[],['dumbbells','outdoor-route'],GYM])for(const combat of [{},{tue:'hard',sat:'hard'},{mon:'hard',wed:'hard',fri:'hard'}]){
   const p=plan({priority,experience,equipment,combat}),lines=firstPlanLines(p,'2027-01-04'),t=lines.map(x=>x.text).join(' '),weeks=normal(p),any=f=>weeks.some(b=>b.some(f)),every=f=>weeks.every(b=>b.some(f));seen++;
   if(focusDelivery(p).limited)expect(lines.some(x=>!['gives','first'].includes(x.id)),JSON.stringify({priority,experience,equipment,combat})).toBe(true);
   if(/No jumps or throws/.test(t))expect(any(b=>b.kind==='power'&&!b.techniqueOnly)).toBe(false);
   if(/No cardio (yet|added)/.test(t))expect(any(b=>['aerobic','interval'].includes(b.kind))).toBe(false);
   if(/Every normal week:[^.]*strength/.test(t))expect(every(b=>['strength','accessory'].includes(b.kind))).toBe(true);
   if(/hard sport days/.test(t))expect(Object.values(combat)).toContain('hard');
   for(const x of lines)expect(x.text.split(' ').length).toBeLessThanOrEqual(28);
  }
  expect(seen).toBe(135);
 });
 it('says nothing and breaks nothing when there is no plan to read',()=>{expect(firstPlanLines(null)).toEqual([]);expect(firstPlanLines({})).toEqual([]);});
});
