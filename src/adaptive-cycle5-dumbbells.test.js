import {expect,it} from 'vitest';
import {createAdaptivePrescription,suggestProgress} from './adaptive-prescription-core.js';
const b={id:'flat-db',kind:'strength',sets:2,reps:[8,10],effort:{method:'rir',min:3,max:4},progression:'double-progression',loadingIntent:'foundation-strength',setupSeconds:90,rampPrep:[{seconds:90}],restSeconds:120,minutes:7,fixedDumbbellBridge:true};
const rows=(kg,reps=12,rir=4)=>Array.from({length:2},()=>({exerciseId:b.id,completed:true,reps,weight:kg,rir}));
it('offers a time-checked same-load tempo or honest control path for coarse dumbbell steps after two comparable comfortable records',()=>{
 for(const [kg,increment] of [[10,2],[12,2],[20,5]]){
  const history=rows(kg);
  expect(suggestProgress(b,history,{increment,previousHistory:history})).toEqual({kind:'bridge-tempo',kg,targetReps:12,secondsPerRep:5});
  const controlHistory=rows(kg,11);
  const control=suggestProgress({...b,rampPrep:[{seconds:120}]},controlHistory,{increment,previousHistory:controlHistory});
  expect(control).toEqual({kind:'bridge-control',kg,targetReps:10,increment});
  expect(suggestProgress(b,history,{increment,previousHistory:history,readiness:'Y'})).toBeNull();
  expect(suggestProgress(b,history,{increment,previousHistory:rows(kg,12,3)}).kind).toBe('review-step');
  expect(suggestProgress({...b,fixedDumbbellBridge:undefined},history,{increment,previousHistory:history}).kind).toBe('review-step');
 }
});
it('only new low-sport suitable dumbbell blocks opt into the additional progression path',()=>{
 const raw={id:'fixed-db',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:45,priority:'strength',experience:'new',equipment:['dumbbells','bench-flat','space'],combat:{},combatMinutes:{}};
 expect(createAdaptivePrescription(raw).weeks.some(w=>w.sessions.some(s=>s.blocks.some(b=>b.fixedDumbbellBridge)))).toBe(true);
 for(const x of [{...raw,age:65},{...raw,combat:{sat:'hard'},combatMinutes:{sat:60}}])
 expect(createAdaptivePrescription(x).weeks.every(w=>w.sessions.every(s=>s.blocks.every(b=>!b.fixedDumbbellBridge)))).toBe(true);
});
