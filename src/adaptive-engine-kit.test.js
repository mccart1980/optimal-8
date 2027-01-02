import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {focusDelivery,focusGoalUnavailable} from './adaptive-focus-delivery.js';
const make=(equipment,more={})=>createAdaptivePrescription({id:'engine-kit',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:60,priority:'engine',experience:'some',equipment,combat:{},...more});
it('an engine goal with nowhere to do cardio is told the one tick that opens it',()=>{
 for(const equipment of [[],['dumbbells','bench-adjustable']])for(const minutes of [30,60,90])for(const experience of ['new','some','experienced']){
  const p=make(equipment,{minutes,experience});expect(focusGoalUnavailable(p)).toBe(true);expect(focusDelivery(p).equipmentAlternative).toMatch(/Tick one you have: a safe walking or running route/);
  // and every one it names really does open it
  for(const g of ['outdoor-route','bike','treadmill','skierg','space']){const q=make([...equipment,g],{minutes,experience});expect([g,minutes,experience,focusGoalUnavailable(q)]).toEqual([g,minutes,experience,false]);expect(focusDelivery(q).equipmentAlternative).toBeUndefined();}
 }
});
it('no other goal is told that',()=>{for(const priority of ['balanced','strength','physique'])expect(focusDelivery(make(['dumbbells','bench-adjustable'],{priority})).equipmentAlternative).toBeUndefined();});
