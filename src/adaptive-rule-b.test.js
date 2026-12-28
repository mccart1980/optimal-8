import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {heavySportWindow,normalizeSchedule,WEEKDAYS} from './adaptive-schedule.js';
const raw={id:'rule-b',version:1,start:'2027-01-04',age:30,days:['mon','wed'],minutes:90,priority:'strength',experience:'experienced',equipment:['barbell','rack','trapbar','bench-flat','dumbbells','bench-adjustable','cable','bike','space'],combat:{sat:'hard'},combatMinutes:{sat:60}};
const primary=s=>s.blocks.filter(b=>b.loadingIntent==='primary-strength');
it('checks every circular calendar gap without claiming elapsed hours; unknown/dense or extra hard sessions stay guarded',()=>{
 for(const h of WEEKDAYS){const p=normalizeSchedule({...raw,combat:{[h]:'hard'},combatMinutes:{[h]:60}});for(const d of WEEKDAYS){const gap=Math.abs(WEEKDAYS.indexOf(d)-WEEKDAYS.indexOf(h));expect(heavySportWindow(p,d)).toBe(Math.min(gap,7-gap)>=3);}}
 for(const over of [{combatMinutes:undefined},{combat:{tue:'hard',sat:'hard'},combatMinutes:{tue:60,sat:60}},{combat:{sat:'hard',wed:'moderate'},combatMinutes:{sat:60,wed:60}},{combat:{sat:'hard',thu:'moderate'},combatMinutes:{sat:180,thu:60}}])expect(heavySportWindow(normalizeSchedule({...raw,...over}),'wed')).toBe(false);
});
it('delivers heavy primary exposure only on a clear eligible long session and retains full prep/rest and relief',()=>{
 for(const [hard,allowed] of [['sat','wed'],['fri','mon']]){
  const p=createAdaptivePrescription({...raw,combat:{[hard]:'hard'},combatMinutes:{[hard]:60}});
  expect(p.weeks[4].sessions.filter(s=>primary(s).length).map(s=>s.day)).toEqual([allowed]);
  for(const w of p.weeks)for(const s of w.sessions){expect(s.plannedMinutes).toBeLessThanOrEqual(90);for(const b of primary(s)){expect(s.day).toBe(allowed);expect(w.phase).not.toBe('recovery');expect(b.restSeconds).toBe(180);expect(b.rampPrep.reduce((n,x)=>n+x.seconds,0)).toBe(300);expect(b.effort.min).toBeGreaterThanOrEqual(2);}}
 }
});
it('keeps conservative negative controls for two hard days, unknown durations, shorter visits, age, experience and missing kit',()=>{
 for(const over of [{combat:{tue:'hard',sat:'hard'},combatMinutes:{tue:60,sat:60}},{combatMinutes:undefined},{minutes:60},{age:65},{experience:'some'},{equipment:['dumbbells','bench-flat','space']}]){const p=createAdaptivePrescription({...raw,...over});expect(p.weeks.flatMap(w=>w.sessions).flatMap(primary)).toHaveLength(0);}
});

it('owner Rule B requires every surrounding date to be free of all combat, across the week boundary',()=>{
 for(const hard of WEEKDAYS)for(const offset of [-2,-1,1,2])for(const level of ['light','moderate']){
  const other=WEEKDAYS[(WEEKDAYS.indexOf(hard)+offset+7)%7];
  const p=normalizeSchedule({...raw,combat:{[hard]:'hard',[other]:level},combatMinutes:{[hard]:60,[other]:30}});
  for(const day of WEEKDAYS)expect(heavySportWindow(p,day),hard+' '+other+' '+level+' '+day).toBe(false);
 }
});
it('replays all owner examples through actual generated programmes, including relief and wrapped weekdays',()=>{
 const cases=[
  {days:['wed'],combat:{sat:'hard',thu:'moderate'},allowed:[]},
  {days:['wed'],combat:{sat:'hard',fri:'light'},allowed:[]},
  {days:['mon','wed'],combat:{sat:'hard'},allowed:['wed']},
  {days:['mon','wed'],combat:{fri:'hard'},allowed:['mon']},
  {days:['mon','thu'],combat:{sat:'hard'},allowed:[]},
  {days:['thu','sat'],combat:{mon:'hard'},allowed:['thu']},
  {days:['wed','fri'],combat:{sun:'hard'},allowed:['wed']},
  {days:['wed'],combat:{mon:'hard',sun:'light'},allowed:[]},
  {days:['wed'],combat:{sun:'hard',mon:'moderate'},allowed:[]}
 ];
 for(const {days,combat,allowed} of cases){
  const p=createAdaptivePrescription({...raw,days,combat,combatMinutes:Object.fromEntries(Object.entries(combat).map(([d,l])=>[d,l==='hard'?60:30]))});
  for(const w of p.weeks){
   const actual=w.sessions.filter(s=>primary(s).length).map(s=>s.day);
   expect(actual,JSON.stringify({days,combat,week:w.week})).toEqual(w.phase==='recovery'?[]:allowed);
   for(const s of w.sessions)for(const b of primary(s)){expect(s.minutes).toBe(90);expect(b.restSeconds).toBe(180);expect(b.rampPrep.reduce((n,r)=>n+r.seconds,0)).toBe(300);}
  }
 }
});
