import {it,expect} from 'vitest';
import {hypotheticalAmberThrow} from '../scripts/compare-cycle4-amber.mjs';
import {createAdaptivePrescription,doseForReadiness} from './adaptive-prescription-core.js';
const raw={id:'amber-compare',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:90,priority:'power',experience:'experienced',equipment:['dumbbells','bench-flat','bike','medball','wall','space'],combat:{},combatMinutes:{}};
it('models a small throw-only counterfactual but actual amber remains powerless',()=>{
 const p=createAdaptivePrescription(raw),s=p.weeks[4].sessions.find(s=>s.blocks[0]?.id==='ball-chest');
 expect(s).toBeTruthy();
 const args={profile:p.profile,session:s,age:30,readiness:'Y',previous:'G',reasons:['sleep'],cleared:true,medicalHold:false,returningAfterBreak:false};
 const unchanged=JSON.stringify(s),result=hypotheticalAmberThrow(args);
 expect(result.eligible).toBe(true);expect(result.reps).toBeLessThanOrEqual(12);expect(result.sets).toBeLessThanOrEqual(s.blocks[0].sets/2);expect(result.restSeconds).toBe(s.blocks[0].restSeconds);
 expect(doseForReadiness(s,'Y').blocks.some(b=>b.kind==='power')).toBe(false);expect(JSON.stringify(s)).toBe(unchanged);
 for(const over of [{previous:'Y'},{previous:undefined},{readiness:'G'},{reasons:[]},{reasons:['pain']},{reasons:['illness']},{reasons:['sleep','stress']},{cleared:false},{medicalHold:true},{returningAfterBreak:true},{age:65},{profile:{...p.profile,combat:{...p.profile.combat,tue:'hard'},combatMinutes:{tue:60}}},{session:{...s,phase:'recovery'}},{session:{...s,blocks:[{...s.blocks[0],id:'broad-jump'}]}}])expect(hypotheticalAmberThrow({...args,...over}).eligible).toBe(false);
});
