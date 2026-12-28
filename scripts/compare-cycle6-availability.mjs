// Research only. No changes to athlete availability or plans, no Rule B change.
// Test one optional swap, preserving gym visit count/minutes and combat pattern,
// only with evidence that every normal week keeps all lower/press/trunk sets.
import {createAdaptivePrescription as make} from '../src/adaptive-prescription-core.js';
import {WEEKDAYS,heavySportWindow} from '../src/adaptive-schedule.js';
const kits=[['full gym',['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready']],['dumbbells and bench',['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']]];
const combat={tue:'hard',thu:'hard',sat:'moderate'},combatMinutes={tue:90,thu:90,sat:60};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const blocks=w=>w.sessions.flatMap(s=>s.blocks),sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const external=b=>b.kind==='strength'&&!b.unloaded&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const data=w=>({lower:sum(blocks(w).filter(b=>external(b)&&['squat','hinge'].includes(b.pattern)),b=>b.sets),press:sum(blocks(w).filter(b=>external(b)&&b.pattern==='push'),b=>b.sets),trunk:sum(blocks(w).filter(b=>b.pattern==='trunk'),b=>b.sets||0),power:sum(blocks(w).filter(b=>b.kind==='power'&&!b.techniqueOnly),b=>b.sets*b.reps[1]*(b.unilateral?2:1)),hard:w.sessions.filter(s=>s.stress==='hard').length,rest:WEEKDAYS.some(d=>!['hard','moderate'].includes(combat[d])&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'))});
const valid=p=>p.weeks.every(w=>w.sessions.every(s=>s.plannedMinutes<=s.minutes&&s.blocks.every(b=>(b.loadingIntent!=='primary-strength'||heavySportWindow(p.profile,s.day))&&(b.kind!=='power'||w.phase!=='recovery'&&!['tue','thu'].some(h=>near(h,s.day))))));
const summary={profiles:0,clearAlternative:0,qualified:0,addedWeeksPower:0,powerRepsGain:0,loadedLowerGain:0,loadedPressGain:0,examples:[]};
for(const [kit,equipment] of kits)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'availability-research',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
 summary.profiles++;const a=make(raw),old=a.weeks.filter(w=>w.phase!=='recovery').map(data);
 const target=WEEKDAYS.filter(d=>!days.includes(d)&&!combat[d]&&!['tue','thu'].some(h=>near(h,d)));
 const donors=days.filter(d=>['tue','thu'].some(h=>near(h,d)));if(!target.length||!donors.length)continue;summary.clearAlternative++;
 let best=null;
 for(const to of target)for(const from of donors){
  const nextDays=days.map(d=>d===from?to:d),p=make({...raw,days:nextDays});if(!valid(p))continue;
  const candidate=p.weeks.filter(w=>w.phase!=='recovery').map(data);
  if(candidate.some((w,i)=>w.lower<old[i].lower||w.press<old[i].press||w.trunk<old[i].trunk||w.power<old[i].power||w.hard>old[i].hard||old[i].rest&&!w.rest))continue;
  const powerRepsGain=sum(candidate,(w)=>w.power)-sum(old,w=>w.power),lowerGain=sum(candidate,w=>w.lower)-sum(old,w=>w.lower),pressGain=sum(candidate,w=>w.press)-sum(old,w=>w.press),addedWeeksPower=candidate.filter((w,i)=>w.power>0&&old[i].power===0).length;
  const score=powerRepsGain+lowerGain+pressGain;if(score<=0)continue;if(!best||score>best.score)best={from,to,score,powerRepsGain,lowerGain,pressGain,addedWeeksPower};
 }
 if(best){summary.qualified++;summary.addedWeeksPower+=best.addedWeeksPower;summary.powerRepsGain+=best.powerRepsGain;summary.loadedLowerGain+=best.lowerGain;summary.loadedPressGain+=best.pressGain;if(summary.examples.length<8)summary.examples.push({kit,days,priority,experience,minutes,...best});}
}
console.log(JSON.stringify({scope:'hypothetical optional swap only if athlete confirms availability; no application code change, no physiological outcome claim',...summary},null,2));
