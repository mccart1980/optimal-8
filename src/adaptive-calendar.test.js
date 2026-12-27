import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,beginAdaptiveSession} from './adaptive-ledger.js';
import {adaptiveCalendarDay,adaptiveCalendarWeek,adaptiveUpcomingPlan} from './adaptive-calendar.js';
const input={id:'fixture-athlete',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:{mon:30,thu:60},priority:'engine',experience:'some',equipment:['dumbbells','bench-adjustable','space','outdoor-route'],combat:{mon:'light',wed:'hard'}};
const plan=()=>appendAdaptivePlan(emptyAdaptiveLedger(),input,{today:'2026-12-27',confirmed:true});
it('uses one exact date/version for workout history, sport days and fuel classification without calling unplanned days rest',()=>{
 let l=plan();
 expect(adaptiveCalendarDay(l,'2026-12-27')).toMatchObject({status:'unplanned',fuelDay:null,record:null});
 const days=adaptiveCalendarWeek(l,'2026-12-28');
 expect(days.map(x=>x.trainingType)).toEqual(['gym-and-sport','rest','sport','gym','rest','rest','rest']);
 expect(days.map(x=>x.fuelDay)).toEqual(['training','rest','training','training','rest','rest','rest']);
 expect(days[0].session.minutes).toBe(30);expect(days[3].session.minutes).toBe(60);
 l=beginAdaptiveSession(l,'2026-12-28',{today:'2026-12-28',readiness:'Y',cleared:true});
 const started=adaptiveCalendarDay(l,'2026-12-28');expect(started.status).toBe('started');expect(started.record.dose.actualDose).toBe('reduced');
 l=appendAdaptivePlan(l,{...input,version:2,start:'2027-01-04',days:['tue'],minutes:45,combat:{mon:'hard'}},{today:'2026-12-29',confirmed:true});
 expect(adaptiveCalendarDay(l,'2026-12-28')).toEqual(started);
 expect(adaptiveCalendarDay(l,'2027-01-04')).toMatchObject({trainingType:'sport',fuelDay:'training',plan:{version:2},session:null,record:null});
 expect(adaptiveCalendarDay(l,'2027-03-29')).toMatchObject({status:'programme-ended',trainingType:null,fuelDay:null});
 expect(()=>adaptiveCalendarWeek(l,'2026-12-30')).toThrow(/Monday/);
 expect(()=>adaptiveCalendarDay(l,'2026-02-30')).toThrow(/date/);
});

it('previews the first upcoming calendar without inventing a session, fuel day or record for today',()=>{
 const ledger=plan(),up=adaptiveUpcomingPlan(ledger,'2026-12-27');
 expect(up.start).toBe('2026-12-28');expect(up.firstGym.date).toBe('2026-12-28');
 expect(up.days.map(x=>x.trainingType)).toEqual(['gym-and-sport','rest','sport','gym','rest','rest','rest']);
 expect(adaptiveCalendarDay(ledger,'2026-12-27')).toMatchObject({status:'unplanned',session:null,fuelDay:null,record:null});
 expect(adaptiveUpcomingPlan(ledger,'2026-12-28')).toBeNull();
});
