// DAY NOT GOING TO PLAN? (market-research priority 3, first step). Plain help on the open workout: short on time,
// kit taken, worn out, pain or feeling ill. It points at what the app already does and changes nothing: no new
// kind of session, no new record, no swap. The shortened session and the kit swap that DO change the record are a
// later piece of work, measured before they ship. Sources and limits: docs/evidence/market-research-your-week.md.
import {exerciseTitle} from './exercise-how.js';

// How far into the workout each exercise is finished, by the plan's own minutes for the warm-up and each block,
// rounded up to five. Stops at the first block the plan gives no minutes for.
export function finishTimes(dose){
 const out=[];let t=Number(dose?.warmUpMinutes)>0?Number(dose.warmUpMinutes):0;
 for(const b of dose?.blocks||[]){
  const m=Number(b?.minutes);if(!(m>0))break;
  t+=m;
  if((dose.blocks||[]).some(x=>x.id===b.alternateWith&&x.alternateWith===b.id))continue;
  out.push({id:b.id,name:exerciseTitle(b),by:Math.ceil(t/5)*5});
 }
 return out;
}
// The real control on the card is headed "Stopping early?". These lines name it without the question mark, so that
// anything looking for that heading on the page (a person searching, a screen test, the bundle proof) finds the
// control itself and never this help.
export function dayHelp(dose){
 const times=finishTimes(dose).slice(0,4);
 return [
  {k:'time',title:'Short on time',lines:['Do the list in order. The main work comes first.',...times.map(x=>`${x.name}: planned time through this point: about ${x.by} minutes.`),'When your time is up, open “Stopping early”, just below, and choose “Out of time”. Your sets are kept.']},
  {k:'kit',title:'Kit taken',lines:['Keep the prescribed order. Wait briefly if the kit is taken.','If you cannot continue in order, use “Stopping early”, just below. Your sets are kept.']},
  {k:'tired',title:'Worn out',lines:['Stop with “Too tired” under “Stopping early”, just below. Your sets are kept.','Next time, answer the readiness check as you feel. It gives you an easier session when you need one.']},
  {k:'pain',title:'Pain, or feeling ill',lines:['Stop. Choose it under “Stopping early”, just below, and follow what the app says there.']},
 ];
}
