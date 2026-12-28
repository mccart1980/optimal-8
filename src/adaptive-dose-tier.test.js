import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {focusDelivery,powerDelivery,focusGoalUnavailable} from './adaptive-focus-delivery.js';

const raw={id:'tier-fixture',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:60,priority:'power',experience:'experienced',equipment:['medball','wall','space','dumbbells','bench-flat','bike','landing-ready'],combat:{}};
function fixture(priority,blocks){
 const p=createAdaptivePrescription({...raw,priority});
 return {...p,weeks:p.weeks.map(w=>({...w,sessions:w.sessions.map((s,i)=>({...s,blocks:w.phase==='recovery'?[]:blocks[i]}))}))};
}
const power=(reps,practice=false)=>({kind:'power',sets:1,reps:[reps,reps],techniqueOnly:practice});
const interval=minutes=>({kind:'interval',intervals:{count:2,workSeconds:minutes*30,restSeconds:120}});
const easy=minutes=>({kind:'aerobic',minutes});
it('describes actual power bands, counts separate visits, and excludes practice from explosive dose',()=>{
 for(const [blocks,tier] of [
  [[[],[]],'unavailable'],
  [[[power(12,true)],[power(12,true)]],'foundation'],
  [[[power(30)],[]],'foundation'],
  [[[power(6)],[power(6)]],'foundation'],
  [[[power(9)],[power(9)]],'working'],
  [[[power(15)],[power(15)]],'advanced']
 ]){
  const p=fixture('power',blocks),d=powerDelivery(p);
  expect(d.doseTier).toBe(tier);expect(d.limited).toBe(['unavailable','foundation'].includes(tier));
  expect(d.text).toContain('not a performance rating or a guarantee of adaptation');
  expect(focusGoalUnavailable(p)).toBe(tier==='unavailable');
 }
});
it('does not present six interval minutes or easy-only training as a working engine emphasis',()=>{
 for(const [blocks,tier] of [
  [[[],[]],'unavailable'],
  [[[easy(20)],[easy(20)]],'foundation'],
  [[[interval(6)],[easy(20)]],'foundation'],
  [[[interval(10),easy(12)],[]],'foundation'],
  [[[interval(10)],[easy(12)]],'working'],
  [[[interval(9),easy(12)],[interval(9),easy(13)]],'advanced']
 ]){
  const p=fixture('engine',blocks),d=focusDelivery(p);
  expect(d.doseTier).toBe(tier);
  expect(d.text).toContain('not a performance rating or a guarantee of adaptation');
 }
});
it('keeps previously saved programme classification and text stable; reports the least normal week for new plans',()=>{
 const p=fixture('power',[[power(6)],[power(6)]]);
 const legacy={...p};delete legacy.doseTierSchema;
 expect(powerDelivery(legacy).limited).toBe(false);
 expect(powerDelivery(legacy).doseTier).toBeUndefined();
 expect(powerDelivery(p).limited).toBe(true);
 const mixed=fixture('power',[[power(15)],[power(15)]]);
 mixed.weeks[0].sessions[0].blocks=[power(3)];
 mixed.weeks[0].sessions[1].blocks=[];
 expect(powerDelivery(mixed)).toMatchObject({doseTier:'foundation',doseRange:['foundation','advanced'],limited:true});
});

it('offers the equipment review route without claiming unconfirmed power, and withholds that route under hard combat',()=>{
 const p=createAdaptivePrescription({...raw,equipment:['dumbbells','bench-flat']});
 expect(focusGoalUnavailable(p)).toBe(true);
 expect(focusDelivery(p).equipmentAlternative).toMatch(/movement-speed practice only/);
 const confirmed=createAdaptivePrescription({...raw,equipment:['dumbbells','bench-flat','space','fast-stand-ready']});
 expect(focusGoalUnavailable(confirmed)).toBe(false);
 expect(focusDelivery(confirmed)).toMatchObject({doseTier:'foundation',limited:true});
 expect(focusDelivery(confirmed).text).toMatch(/movement-speed practice only/);
 const hard=createAdaptivePrescription({...raw,equipment:['dumbbells','bench-flat'],combat:{tue:'hard'},combatMinutes:{tue:60}});
 expect(focusDelivery(hard).equipmentAlternative).toBeUndefined();
});

it('new mixed power summaries separate explosive and practice blocks and describe gym exposure, not the athlete',()=>{
 const p=fixture('power',[[power(15),power(9,true)],[power(15),power(9,true)]]);
 const d=powerDelivery(p);
 const n=p.weeks.filter(w=>w.phase!=='recovery').length*2;
 expect(d.text).toContain(n+' prescribed explosive blocks and '+n+' movement-speed practice blocks');
 expect(d.text).toContain('quality repetitions: 30');
 expect(d.doseTier).toBe('advanced');
 expect(d.doseLabel).toBe('Gym power: Higher exposure');
 expect(d.text).toContain('Outside sport sessions are not counted');
 const archived=powerDelivery({...p,doseTierSchema:1});
 expect(archived.doseTier).toBe(d.doseTier);
 expect(archived.doseLabel).toBeUndefined();
 expect(archived.text).toContain((n*2)+' prescribed power blocks across');
});
