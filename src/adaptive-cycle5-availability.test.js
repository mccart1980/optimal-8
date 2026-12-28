import {it,expect} from 'vitest';
import {alternativePowerDay} from './adaptive-availability-option.js';
import {createAdaptivePrescription as make} from './adaptive-prescription-core.js';
const raw={id:'availability',version:1,age:30,start:'2027-01-04',experience:'some',priority:'power',equipment:['dumbbells','bench-adjustable','space','landing-ready','fast-stand-ready'],days:['mon','thu','sat'],minutes:45,combat:{tue:'hard',fri:'hard'},combatMinutes:{tue:60,fri:60}};
it('offers one explicitly optional alternative with genuine explosive work and discloses the strength/trunk trade-off',()=>{
 const base=make(raw),copy=structuredClone(base),option=alternativePowerDay(raw,base);
 expect(option).toMatchObject({from:'mon',to:'sun',weeklyReps:6,lowerBefore:8,lowerAfter:6,trunkBefore:4,trunkAfter:3});
 expect(base).toEqual(copy);expect(raw.days).toEqual(['mon','thu','sat']);
 expect(Object.values(option.minutes).reduce((n,v)=>n+v,0)).toBe(135);
 const candidate=make({...raw,days:option.days,minutes:option.minutes});
 expect(candidate.weeks.every(w=>w.sessions.every(s=>!s.blocks.some(b=>b.kind==='power')||s.day==='sun'))).toBe(true);
});
it('does not pretend an alternative exists with missing capability, older age, or unknown combat duration',()=>{
 for(const x of [{...raw,equipment:['dumbbells','space']},{...raw,age:65},{...raw,combatMinutes:{tue:60,fri:null}}])expect(alternativePowerDay(x,make(x))).toBeNull();
});
