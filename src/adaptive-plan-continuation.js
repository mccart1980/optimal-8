import {createAdaptivePrescription} from './adaptive-prescription.js';
import {adaptivePlanForDate} from './adaptive-plan-identity.js';
import {trainedIn} from './adaptive-session-wins.js';

// CHANGING DAYS OR KIT WITHOUT GOING BACK TO WEEK 1 (owner's brief, 2 January 2027, 14:32).
// Every change used to start the 12 weeks again. Someone who moved a day every month never left the first phase, and someone
// who moved one just before each lighter week never reached a lighter week at all. This says which week a changed plan may
// carry on from. It only chooses the week. What a week contains still comes from the builder, and no lift or weight is set here.
//
// It carries on only when every one of these is true. Otherwise the plan starts at week 1, as it always did, and says why:
//   the same goal and the same training experience; no gap between the old plan's weeks and the new one;
//   no pain, illness, red or held day, return from a break or unnamed stop in the last 14 days;
//   at least half of the last 14 days' planned sessions were trained, and something in the last 7;
//   nothing new that needs learning first: no explosive exercise that the old plan did not have, and for someone new to
//   training no new loaded lift at all;
//   no jump in work: the first ordinary week is at most a quarter more hard sets, and no more explosive reps, than the larger of
//   the old plan's latest ordinary week and the new plan's own week 1.
const DAY=864e5,at=d=>Date.parse(d+'T12:00:00Z'),back=(d,n)=>new Date(at(d)-n*DAY).toISOString().slice(0,10);
const ordinary=w=>w.phase!=='recovery',blocks=w=>w.sessions.flatMap(s=>s.blocks);
const hardSets=w=>blocks(w).filter(b=>['strength','accessory'].includes(b.kind)&&!b.unloaded).reduce((n,b)=>n+b.sets,0);
const fastReps=w=>blocks(w).filter(b=>b.kind==='power'&&!b.techniqueOnly).reduce((n,b)=>n+b.sets*(b.reps?.[1]||0),0);
const ids=(plan,pick)=>new Set(plan.weeks.flatMap(blocks).filter(pick).map(b=>b.id));
const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded,fast=b=>b.kind==='power'&&!b.techniqueOnly;

// Which week of the 12-week block week `n` (1 to 12) of this plan is. An ordinary plan: n itself.
export const blockWeek=(plan,n)=>((plan?.continuesFrom??1)+n-2)%12+1;

export const WHY_WEEK_ONE=Object.freeze({
 first:null,finished:null,
 goal:'You changed your goal, so this starts at week 1.',
 experience:'Your training experience changed, so this starts at week 1.',
 symptoms:'You had pain, illness or a stop in the last two weeks, so this starts at week 1 and builds up again.',
 break:'You have trained less than half of the last two weeks, so this starts at week 1 and builds up again.',
 learning:'The new plan has exercises to learn first, so this starts at week 1.',
 jump:'Carrying on would add a lot of work at once, so this starts at week 1.'
});
// raw: the same answers the changed plan is built from, with its start Monday. Returns {week, reason}: week 2 to 12 to pass to the
// builder as continuesFrom, or week 1 with the reason above.
export function planContinuation(ledger,raw,today){
 const one=reason=>({week:1,reason});
 try{
  const last=ledger?.plans?.at(-1);if(!last||last.coachSource)return one('first');
  const weeks=Math.round((at(raw.start)-at(last.effective))/(7*DAY));
  if(!Number.isInteger(weeks)||weeks<1)return one('first');
  if(weeks>12)return one('finished');   // at exactly 12 the next plan takes up the block where a carried-on plan left it (week 1 for an ordinary plan)
  const week=blockWeek(last,weeks+1);if(week===1)return one('finished');
  if(raw.priority!==last.profile.priority)return one('goal');
  if(raw.experience!==last.profile.experience)return one('experience');
  const since=back(today,14),recent=Object.values(ledger.sessions||{}).filter(r=>r.date>=since&&r.date<=today);
  if(recent.some(r=>r.readiness==='R'||r.readiness==='ill'||r.dose?.actualDose==='hold'||r.dose?.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))return one('symptoms');
  if(Object.entries(ledger.checks||{}).some(([d,c])=>d>=since&&d<=today&&(c.painConcern||c.medicalRestriction||c.returningAfterBreak||c.cleared===false)))return one('symptoms');
  const planned=[...new Set(ledger.plans.flatMap(p=>p.weeks.flatMap(w=>w.sessions.map(s=>s.date))))].filter(d=>d>=since&&d<today&&adaptivePlanForDate(ledger,d)?.weeks.some(w=>w.sessions.some(s=>s.date===d)));
  const trained=recent.filter(trainedIn);
  if(!trained.length||trained.length<planned.length/2||!trained.some(r=>r.date>=back(today,7)))return one('break');
  const {continuesFrom,...choices}=raw,fresh=createAdaptivePrescription(choices),on=createAdaptivePrescription({...choices,continuesFrom:week});
  const had=ids(last,fast);if([...ids(on,fast)].some(id=>!had.has(id)))return one('learning');
  if(raw.experience==='new'){const knew=ids(last,loaded);if([...ids(on,loaded)].some(id=>!knew.has(id)))return one('learning');}
  const next=on.weeks.find(ordinary),was=last.weeks.slice(0,weeks).filter(ordinary).at(-1)||last.weeks.find(ordinary),start=fresh.weeks.find(ordinary);
  if(!next||hardSets(next)>1.25*Math.max(hardSets(was),hardSets(start))||fastReps(next)>Math.max(fastReps(was),fastReps(start)))return one('jump');
  return {week,reason:null};
 }catch{return one('first');}
}
// The sentence for the plan page.
export function continuationLine(c){
 if(!c)return null;
 return c.week>1?`You carry on at week ${c.week} of 12. Your weights and records stay as they are.`:WHY_WEEK_ONE[c.reason]?WHY_WEEK_ONE[c.reason]+' Your weights and records stay as they are.':null;
}
