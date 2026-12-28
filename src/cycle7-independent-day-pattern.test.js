import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {alternativeGymDay} from './adaptive-availability-option.js';
const raw={id:'q',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','tue','wed','thu','fri','sat'],minutes:90,priority:'engine',experience:'experienced',equipment:['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],combat:{thu:'hard'},combatMinutes:{thu:90}};
it('does not trade loaded squat for hinge sets while claiming that nothing is lost',()=>{
 const base=createAdaptivePrescription(raw),offer=alternativeGymDay(raw,base);if(!offer)return;
 const next=createAdaptivePrescription({...raw,days:offer.days,minutes:offer.minutes});
 const measure=(w,pattern)=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength'&&!b.unloaded&&b.pattern===pattern&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id)).reduce((n,b)=>n+b.sets,0);
 for(const [i,w] of next.weeks.entries())if(w.phase!=='recovery')for(const pattern of ['squat','hinge'])expect(measure(w,pattern)).toBeGreaterThanOrEqual(measure(base.weeks[i],pattern));
});
