import {it,expect} from 'vitest';
import {createAdaptivePrescription,doseForReadiness,SPARRING_DAY_NOTE,SPARRING_DAY_SWITCH} from './adaptive-prescription-core.js';
import {dayWhy} from './adaptive-day-why.js';
it('red readiness removes all planned sparring day strength; explanation must not claim today has strength',()=>{
 const equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready',SPARRING_DAY_SWITCH];
 const plan=createAdaptivePrescription({id:'review-eased-sparring',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','thu'],minutes:45,priority:'strength',experience:'some',equipment,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}});
 const s=plan.weeks[0].sessions.find(s=>s.day==='thu');
 expect(s.warnings).toContain(SPARRING_DAY_NOTE);
 expect(s.blocks.some(b=>b.kind==='strength')).toBe(true);
 const red=doseForReadiness(s,'R',{equipment});
 expect(red.blocks.every(b=>!b.sets)).toBe(true);
 const why=dayWhy(plan,s,{eased:true,liftsToday:red.blocks.some(b=>['strength','accessory'].includes(b.kind))});
 console.log(JSON.stringify({planned:s.blocks.map(b=>b.kind),red:red.blocks.map(b=>b.kind),why}));
 expect(why.join(' ')).not.toMatch(/^Today has a small(?:er)? strength dose/);
 expect(why.join(' ')).toMatch(/Today’s check took it out/);
 expect(why.join(' ')).not.toMatch(/at least six hours/);
});
