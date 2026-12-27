import {expect,it} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
const raw={id:'novice-cycle4',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:30,priority:'strength',experience:'new',equipment:['barbell','rack','barbell-technique-ready'],combat:{}};
const loading=p=>p.weeks.filter(w=>w.phase!=='recovery');
const sets=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength'&&!b.unloaded).reduce((n,b)=>n+b.sets,0);
it('retains two coached primary barbell sets per visit through the shorter novice programme without forcing heavier loads',()=>{
 const p=createAdaptivePrescription(raw);
 expect([sets(p.weeks[0]),sets(p.weeks[4]),sets(p.weeks[8])]).toEqual([6,6,6]);
 for(const [i,range] of [[0,[8,10]],[4,[9,10]],[8,[10,10]]]){
  const w=p.weeks[i],b=w.sessions[0].blocks.find(b=>b.id==='back-squat');
  expect(b).toMatchObject({sets:2,reps:range,restSeconds:120});
  expect(b.effort.min).toBeGreaterThanOrEqual(3);
  expect(w.sessions.every(s=>s.plannedMinutes<=30)).toBe(true);
 }
});
it('protects novice pulling sets whilst preserving movement and trunk coverage; never adds a barbell without confirmation',()=>{
 for(const gear of [['rings','space'],['cable','bike']]){
  const p=createAdaptivePrescription({...raw,equipment:gear});
  expect([sets(p.weeks[0]),sets(p.weeks[4]),sets(p.weeks[8])]).toEqual([4,4,4]);
  for(const w of loading(p))expect(w.sessions.every(s=>s.blocks.some(b=>b.pattern==='pull')&&s.blocks.some(b=>b.pattern==='trunk')&&s.blocks.some(b=>b.pattern==='push'))).toBe(true);
 }
 const p=createAdaptivePrescription({...raw,equipment:['barbell','rack']});
 expect(p.weeks.every(w=>w.sessions.every(s=>s.blocks.every(b=>!['back-squat','rdl','barbell-row'].includes(b.id))))).toBe(true);
});
