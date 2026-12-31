import {expect,it} from 'vitest';
import {createAdaptivePrescription,doseForReadiness} from './adaptive-prescription.js';
import {WEEKDAYS} from './adaptive-schedule.js';
const gear=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','outdoor-route','medball','wall','space','legcurl','pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready'];
const raw={id:'cycle5power',version:1,age:30,start:'2027-01-04',days:['mon','tue','thu','sat'],minutes:45,experience:'some',priority:'strength',equipment:gear,combat:{thu:'hard'},combatMinutes:{thu:60}};
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
it('uses real spare power on a clear existing fighter strength visit without reducing lifting or full rest',()=>{
 const p=createAdaptivePrescription(raw),s=p.weeks[0].sessions.find(s=>s.day==='sat');
 expect(s.blocks.map(b=>b.id)).toEqual(['broad-jump','trap-deadlift','chest-row','bench','deadbug']);
 // Cycle 9: the press and the row are alternated on this visit, so lifts can hold a third set. Never fewer than two.
 expect(s.blocks.every(b=>b.sets>=2&&b.sets<=3)).toBe(true);
 expect(s.blocks[0]).toMatchObject({kind:'power',restSeconds:90,reps:[3,3]});
 expect(s.plannedMinutes).toBe(45);
 expect(doseForReadiness(s,'Y',{equipment:gear}).blocks.every(b=>b.kind!=='power')).toBe(true);
 expect(doseForReadiness(s,'G',{returningAfterBreak:true,equipment:gear}).blocks.every(b=>b.kind!=='power')).toBe(true);
 expect(doseForReadiness(s,'G',{medicalHold:true}).blocks).toEqual([]);
});
it('never adds actual power on or adjacent to a hard sport day, in a relief phase, without confirmed kit, or for an older or novice athlete',()=>{
 for(const combat of [{thu:'hard'},{tue:'hard',thu:'hard'},{tue:'hard',thu:'hard',sat:'moderate'}])for(const experience of ['new','some','experienced'])for(const age of [30,65]){
  const p=createAdaptivePrescription({...raw,experience,age,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,60]))});
  for(const w of p.weeks)for(const s of w.sessions){
   const added=s.warnings.some(x=>x.includes('small quality power exposure'));
   if(added){expect(w.phase).not.toBe('recovery');expect(age).toBe(30);expect(experience).not.toBe('new');expect(p.profile.combat[s.day]).toBe('none');expect(s.stress).not.toBe('easy');expect(Object.keys(combat).some(d=>combat[d]==='hard'&&near(d,s.day))).toBe(false);}
   expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
  }
 }
 const p=createAdaptivePrescription({...raw,equipment:['dumbbells','bench-flat','space','fast-stand-ready']});
 expect(p.weeks.every(w=>w.sessions.every(s=>!s.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)))).toBe(true);
});
it('retains a real loaded press and a smaller but real explosive dose in the three previously exposed short-power fixtures',()=>{
 const x={id:'shortpress',version:1,start:'2027-01-04',age:30,priority:'power',equipment:['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],minutes:30,combat:{},combatMinutes:{}};
 for(const {days,experience} of [{days:['wed'],experience:'some'},{days:['wed'],experience:'experienced'},{days:['mon','thu'],experience:'some'}]){
  const w=createAdaptivePrescription({...x,days,experience}).weeks[4];
  for(const s of w.sessions){
   expect(s.blocks.some(b=>['incline-db','flat-db','bench'].includes(b.id)&&b.sets>=1)).toBe(true);
   expect(s.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)).toBe(true);
   expect(s.plannedMinutes).toBeLessThanOrEqual(30);
  }
 }
});
it('allows one reserve-based primary exposure only inside the existing strict Rule B clear date and full long-visit preparation',()=>{
 const x={...raw,experience:'experienced',priority:'balanced',days:['mon','tue','thu','sat'],minutes:90};
 const p=createAdaptivePrescription(x),primary=w=>w.sessions.flatMap(s=>s.blocks.filter(b=>b.loadingIntent==='primary-strength').map(b=>({day:s.day,b})));
 expect(primary(p.weeks[0])).toHaveLength(1);
 expect(primary(p.weeks[0])[0].day).toBe('mon');
 expect(primary(p.weeks[0])[0].b).toMatchObject({reps:[3,5],restSeconds:180,effort:{method:'rir',min:3,max:4},progression:'hold'});
 expect(primary(p.weeks[0])[0].b.rampPrep.reduce((n,r)=>n+r.seconds,0)).toBe(300);
 for(const raw2 of [{...x,combat:{thu:'hard',wed:'light'},combatMinutes:{thu:60,wed:30}},{...x,combat:{thu:'hard',sat:'hard'},combatMinutes:{thu:60,sat:60}},{...x,minutes:60},{...x,experience:'some',equipment:gear.filter(g=>g!=='barbell-technique-ready')}])expect(createAdaptivePrescription(raw2).weeks.every(w=>primary(w).length===0)).toBe(true);
 // Candidate B: some experience with confirmed barbell technique, from the second phase, at four to six reps with four in reserve, on the same Rule B day.
 const some=createAdaptivePrescription({...x,experience:'some'});expect(primary(some.weeks[0])).toHaveLength(0);
 for(const w of some.weeks.filter(w=>primary(w).length)){expect(primary(w)).toHaveLength(1);expect(primary(w)[0].day).toBe('mon');expect(primary(w)[0].b).toMatchObject({reps:[4,6],restSeconds:180,effort:{method:'rir',min:4,max:5},progression:'hold'});}
 expect(p.weeks.filter(w=>w.phase==='recovery').every(w=>primary(w).length===0)).toBe(true);
});
