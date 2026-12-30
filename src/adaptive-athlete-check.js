// The real candidate readiness path uses the existing five-question rules.
// It cannot be bypassed by a missing check, unknown age, current fight camp,
// unresolved head check, reported injury/medical restriction, or illness.
import {readiness,isIll} from './metrics.js';
import {healthScreenAllowsPlan} from './adaptive-health-screen.js';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const validBreakWeeks=w=>[1,2,4].includes(w);
// Old check records lacking a duration retain their exact 7-day behaviour.
export function activeReturnPeriod(ledger,date){
 if(!validDate(date))return null;
 const entries=Object.entries(ledger?.checks||{}).filter(([day,check])=>validDate(day)&&day<date&&check.returningAfterBreak===true).map(([start,check])=>({start,weeks:validBreakWeeks(check.returningBreakWeeks)?check.returningBreakWeeks:1})).map(x=>({...x,end:plus(x.start,x.weeks*7-1)})).map(x=>{
  // For a declared longer break, do not infer return merely from the
  // passage of time. Minimum completed lighter visits are a conservative
  // app gate, not healthcare clearance or evidence of sport readiness.
  const completed=new Set(Object.values(ledger?.sessions||{}).filter(r=>r.date>=x.start&&r.date<date&&validDate(r.date)&&r.status==='completed'&&r.dose?.returningAfterBreak===true&&r.dose.actualDose==='reduced'&&(
   Object.values(r.sets||{}).some(s=>s.completed===true)||Object.values(r.blocks||{}).some(b=>b.completed===true||Object.values(b.intervals||{}).some(i=>i.completed===true))
  )).map(r=>r.date));
  const hasRecentInPeriod=[...completed].some(d=>d>=plus(x.end,-6));
  const awaitingRecordedWork=x.weeks>1&&(completed.size<x.weeks||!hasRecentInPeriod);
  return {...x,awaitingRecordedWork,completedVisits:completed.size};
 }).filter(x=>date<=x.end||x.awaitingRecordedWork).sort((a,b)=>b.end.localeCompare(a.end));
 return entries[0]||null;
}
export function returningThisWeek(ledger,date){return !!activeReturnPeriod(ledger,date);}
export function daysSinceRecordedTraining(ledger,date){
 if(!validDate(date))return null;
 const latest=Object.values(ledger?.sessions||{}).filter(r=>validDate(r?.date)&&r.date<date&&(Object.values(r.sets||{}).some(x=>x.completed)||Object.values(r.blocks||{}).some(x=>x.completed||Object.values(x.intervals||{}).some(i=>i.completed)))).sort((a,b)=>b.date.localeCompare(a.date))[0];
 return latest?Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(latest.date+'T12:00:00Z'))/86400000):null;
}
export function resolveAthleteGate({ledger,date,answers,medicalRestriction,painConcern,returningAfterBreak=false,headHold=false,campHold=false,adult=false,flag=null,sensorVerified=false,sportChange=''}){
 if(!validDate(date)||!adult)return {cleared:false,level:'',reason:'Confirm your adult age before using this programme.'};
 if(headHold||campHold)return {cleared:false,level:'',reason:'Training is not cleared. Resolve the head injury or fight-camp check first.'};
 if(!healthScreenAllowsPlan(ledger?.screening,date))return {cleared:false,level:'',reason:'Complete or review your private health screen. If concerns were reported, seek professional advice before training.'};
 if(medicalRestriction!==false)return {cleared:false,level:'',reason:medicalRestriction?'Medical restriction reported. Do not train until appropriate guidance.':'Answer the medical restriction question.'};
 if(painConcern!==false)return {cleared:false,level:'',reason:painConcern?'New, sharp or worsening pain reported. Do not start or resume this workout; seek appropriate advice.':'Answer the pain question.'};
 if(!Array.isArray(answers)||answers.length!==5||!answers.every(x=>x==='y'||x==='n'))return {cleared:false,level:'',reason:'Answer all five readiness questions.'};
 if(isIll(answers))return {cleared:false,level:'R',reason:'Illness reported. Do not train today.'};
 const recent=[-1,-2].map(n=>{const x=ledger?.checks?.[plus(date,n)];return x?.baseLevel??x?.level??'';});
 // Legacy unlabelled resting-HR/HRV flags are not a verified personal rolling baseline.
 const result=readiness(answers,sensorVerified===true?flag:null,recent);
 const returning=returningAfterBreak===true||returningThisWeek(ledger,date),eased=returning&&result.level==='G'?'Y':result.level;
 // Something hard in their sport that isn't in the plan. Today: recovery only. Within two days: the lighter session, so no heavy
 // lifting or hard intervals land beside it. It can lower the day, never raise it, and tomorrow's check starts from how they feel.
 const level=!['G','Y','R'].includes(eased)?eased:sportChange==='today'?'R':sportChange==='near'&&eased==='G'?'Y':eased;
 return {cleared:['G','Y','R'].includes(level),level,baseLevel:result.level,returning,...(sportChange?{sportChange}:{}),reason:sportChange==='today'?'Your sport is today’s hard work, so this is recovery only. Stop if symptoms or pain develop.':sportChange==='near'&&level==='Y'&&!returning?'A lighter session, to leave you fresh for the hard day that isn’t in your plan.':level==='R'?'Recovery only. Stop if symptoms or pain develop.':returning?'Return-to-training period: reduce sets, hold progression and avoid high intensity.':level==='Y'?'Reduced session; keep the prescribed rests.':'Ready for the planned session.'};
}
export function saveAthleteCheck(ledger,date,answers,medicalRestriction,gate,painConcern,returningAfterBreak=false,returningBreakWeeks=1,sportChange=''){
 if(!validDate(date)||!Array.isArray(answers)||answers.length!==5||answers.some(x=>!['y','n'].includes(x))||typeof medicalRestriction!=='boolean'||typeof painConcern!=='boolean'||typeof returningAfterBreak!=='boolean'||!validBreakWeeks(returningBreakWeeks)||!gate||!['','G','Y','R'].includes(gate.level)||typeof gate.cleared!=='boolean'||!['','near','today'].includes(sportChange))throw Error('Complete the real readiness check.');
 if(gate.cleared&&((returningAfterBreak||returningThisWeek(ledger,date))&&gate.level==='G'||medicalRestriction||painConcern||!healthScreenAllowsPlan(ledger.screening,date)||isIll(answers)||!['G','Y','R'].includes(gate.level)))throw Error('Training is not cleared.');
 if(gate.cleared&&(sportChange==='today'&&gate.level!=='R'||sportChange==='near'&&gate.level==='G'))throw Error('Training is not cleared.');
 const prior=ledger.checks?.[date];
 // Once a declared return starts, a subsequent edit on that date cannot
 // shorten it. Editing ordinary readiness must not silently clear it.
 if(prior?.returningAfterBreak===true&&(!returningAfterBreak||returningBreakWeeks<(prior.returningBreakWeeks||1)))throw Error('The saved return period cannot be shortened on this date.');
 return {...ledger,checks:{...ledger.checks,[date]:{answers:[...answers],medicalRestriction,painConcern,returningAfterBreak,...(returningAfterBreak&&returningBreakWeeks!==1?{returningBreakWeeks}:{}),baseLevel:gate.baseLevel??gate.level,level:gate.level,cleared:gate.cleared,...(sportChange?{sportChange}:{})}}};
}
