import {it,expect} from 'vitest';
import {alternativeFighterDay} from './adaptive-availability-option.js';
import {createAdaptivePrescription as make} from './adaptive-prescription-core.js';
const raw={id:'cycle6-day',version:1,start:'2026-12-28',age:30,days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'some',equipment:['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],combat:{tue:'hard',thu:'hard',sat:'moderate'},combatMinutes:{tue:90,thu:90,sat:60}};
it('offers an optional alternative with strictly no reduction in weekly foundations, no new hard slot and no changed inputs until confirmed',()=>{
 const base=make(raw),copy=structuredClone(base),option=alternativeFighterDay(raw,base);
 expect(option).toMatchObject({from:'mon',to:'sun',gains:{lower:6,press:0,power:0}});
 expect(base).toEqual(copy);expect(raw.days).toEqual(['mon','wed','sat']);expect(Object.values(option.minutes).reduce((n,v)=>n+v,0)).toBe(270);
 const next=make({...raw,days:option.days,minutes:option.minutes});expect(next.profile.days).toEqual(['wed','sat','sun']);
 expect(alternativeFighterDay({...raw,age:65},make({...raw,age:65}))).toBeNull();
});
