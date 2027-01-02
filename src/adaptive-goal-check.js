import {createAdaptivePrescription} from './adaptive-prescription.js';
import {WEEKDAYS} from './adaptive-schedule.js';
import {focusGoalUnavailable} from './adaptive-focus-delivery.js';

// Can the chosen goal really be built from what has been answered so far?
// Ask on the page where the answer is given, never for the first time on the
// plan page. The real builder decides; no rule is copied here, and nothing it
// prescribes is changed.
const EVERYTHING=['dumbbells','bench-adjustable','barbell','rack','cable','bike','treadmill','outdoor-route'];
const NAMES={mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
const WORK={power:'Explosive work',engine:'Engine work'};
const noSport=Object.fromEntries(WEEKDAYS.map(d=>[d,0]));
const canBuild=raw=>{try{return !focusGoalUnavailable(createAdaptivePrescription(raw));}catch{return null;}};
const list=days=>days.map(d=>NAMES[d]).join(', ').replace(/, ([^,]*)$/,' or $1');

// page: 'goal', 'days' or 'place'. raw: the same answers the plan is built
// from. Returns null when the goal can be built (or when something else is
// still missing, which that page already asks for). Otherwise:
//   text       one plain sentence to show beside the question
//   addDays    days that would make it work, one tap each
//   minutes    a session length that would make it work
// STRENGTH FIRST always works, so always offer it too.
export function goalCheck(page,raw){
 if(!WORK[raw?.priority])return null;
 const work=WORK[raw.priority],kit=[...new Set([...EVERYTHING,...(raw.equipment||[])])];
 if(page==='goal'){
  const best={...raw,days:['mon','wed','fri'],minutes:45,combat:{},combatMinutes:noSport,equipment:kit};
  if(canBuild(best)!==false)return null;
  return {text:raw.equipment?.includes('landing-ready')&&canBuild({...best,equipment:[...kit,'medball','wall']})?'Jumps are not in your plan at this stage. Use a medicine ball, or start with strength.':`${work} can’t be built from these answers yet. Start with strength.`};
 }
 if(page==='days'){
  const now={...raw,equipment:kit};
  if(canBuild(now)!==false)return null;
  const long=typeof raw.minutes==='number'&&raw.minutes<30&&canBuild({...now,minutes:30});
  if(long)return {text:`${work} doesn’t fit in ${raw.minutes} minutes. Choose 30, or start with strength.`,minutes:30};
  const addDays=raw.days.length>=6?[]:WEEKDAYS.filter(d=>!raw.days.includes(d)&&(raw.combat?.[d]||'none')==='none').filter(d=>canBuild({...now,days:WEEKDAYS.filter(x=>x===d||raw.days.includes(x)),minutes:typeof raw.minutes==='number'?raw.minutes:{...raw.minutes,[d]:45}}));
  return addDays.length?{text:`${work} needs a fresh day, away from hard sport. ${list(addDays)} would work. Add ${addDays.length>1?'one':'it'}, or start with strength.`,addDays}:{text:`${work} needs a fresh day, away from hard sport, and this week has none free. Start with strength.`};
 }
 if(page==='place'){
  if(canBuild(raw)!==false)return null;
  return {text:raw.priority==='engine'?'Engine work needs a safe place to walk or run, a bike or a treadmill. Choose one you have, or start with strength.':`${work} can’t be built with this equipment. Start with strength.`};
 }
 return null;
}
