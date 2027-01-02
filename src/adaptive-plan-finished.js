// The end of a plan, in plain facts, for Today. It reads the saved plan and the athlete's own record and changes
// nothing. The next plan is always the athlete's own choice: nothing here makes one or carries a weight into it.
import {adaptiveDay} from './adaptive-ledger.js';
import {adaptiveUpcomingPlan} from './adaptive-calendar.js';
import {trainedIn} from './adaptive-session-wins.js';
const planOn=(ledger,date)=>{const ref=adaptiveDay(ledger,date).plan;return ref?ledger.plans.find(p=>p.id===ref.id&&p.version===ref.version)||null:null;};
// Counted the same way Progress counts it: a planned gym day with work logged on its own date.
export function planFinished(ledger,today){
 if(adaptiveDay(ledger,today).type!=='programme-ended')return null;
 const plan=planOn(ledger,today);if(!plan?.weeks?.length)return null;
 const planned=plan.weeks.flatMap(w=>w.sessions||[]),trained=planned.filter(s=>{const r=ledger.sessions?.[s.id];return !!r&&r.date===s.date&&trainedIn(r);}).length;
 return {weeks:plan.weeks.length,trained,planned:planned.length,chosen:!!adaptiveUpcomingPlan(ledger,today)};
}
// The last week of a plan with no next plan chosen yet, so nobody is surprised by an empty Monday.
export function lastWeekOfPlan(ledger,today){
 const day=adaptiveDay(ledger,today);if(!['gym','non-gym'].includes(day.type))return false;
 const plan=planOn(ledger,today);if(!plan)return false;
 const gone=Math.floor((Date.parse(today+'T12:00:00Z')-Date.parse(plan.effective+'T12:00:00Z'))/86400000);
 return gone>=77&&gone<=83&&!adaptiveUpcomingPlan(ledger,today);
}
// Which week of their plan they are in, while it runs.
export function planWeek(ledger,today){
 const day=adaptiveDay(ledger,today);if(!['gym','non-gym'].includes(day.type))return null;
 const plan=planOn(ledger,today);if(!plan?.weeks?.length)return null;
 return {week:Math.floor((Date.parse(today+'T12:00:00Z')-Date.parse(plan.effective+'T12:00:00Z'))/604800000)+1,weeks:plan.weeks.length};
}
// A new plan chosen while the old one still runs: the day it takes over.
export function nextPlanStart(ledger,today){
 if(!['gym','non-gym'].includes(adaptiveDay(ledger,today).type))return null;
 return adaptiveUpcomingPlan(ledger,today)?.start||null;
}
