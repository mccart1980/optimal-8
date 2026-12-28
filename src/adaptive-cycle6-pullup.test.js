import {it,expect} from 'vitest';
import {createAdaptivePrescription,suggestProgress} from './adaptive-prescription-core.js';
const raw={id:'pullup-cycle6',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:45,priority:'strength',experience:'experienced',equipment:['pullup','pullup-ready','space'],combat:{},combatMinutes:{}};
const pull=w=>w.sessions.flatMap(s=>s.blocks).find(b=>b.id==='pullup');
it('a capability-confirmed athlete using a pull-up bar has genuinely different normal-phase rep ranges and no invented added load',()=>{
 const plan=createAdaptivePrescription(raw);
 expect([0,4,8].map(i=>pull(plan.weeks[i]).reps)).toEqual([[3,4],[3,5],[4,5]]);
 for(const week of plan.weeks)for(const s of week.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 expect(createAdaptivePrescription({...raw,equipment:['pullup','space']}).weeks.every(w=>!pull(w))).toBe(true);
 const block=pull(plan.weeks[4]),rows=Array.from({length:block.sets},()=>({exerciseId:'pullup',completed:true,weight:0,reps:4,rir:3}));
 expect(suggestProgress(block,rows,{increment:5})).toEqual({kind:'reps',kg:0,targetReps:5});
 expect(suggestProgress(block,rows.map(r=>({...r,reps:5})),{increment:5})).toEqual({kind:'quality-review',kg:null});
 expect(suggestProgress(block,rows,{readiness:'Y'})).toBeNull();
});
it('fixed dumbbell trained strength programmes progress repetitions at the same reserved maximum, not invented finer weights',()=>{
 const plan=createAdaptivePrescription({...raw,equipment:['dumbbells','bench-flat','space'],priority:'strength'});
 const blocks=week=>plan.weeks[week].sessions.flatMap(s=>s.blocks).find(b=>b.id==='goblet');
 expect([0,4,8].map(i=>blocks(i).reps)).toEqual([[6,8],[7,8],[8,8]]);
 expect([0,4,8].map(i=>blocks(i).minutes)).toEqual([blocks(0).minutes,blocks(0).minutes,blocks(0).minutes]);
});
