// Development-only ledger. Keep original prescriptions and completed dose
// snapshots; never regenerate a past session from today's preferences.
import {adaptiveActiveFrom,adaptivePlanForDate,adaptivePlanIdentity} from './adaptive-plan-identity.js';
import {createAdaptivePrescription,doseForReadiness,suggestProgress} from './adaptive-prescription.js';
const clone=x=>JSON.parse(JSON.stringify(x));
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T12:00:00Z'))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
export {emptyAdaptiveLedger} from './adaptive-plan-identity.js';
const requireDate=d=>{if(!iso(d))throw Error('Valid local calendar date required.');};
const allSessions=p=>p.weeks.flatMap(w=>w.sessions);
function selectedPlan(ledger,date){requireDate(date);return adaptivePlanForDate(ledger,date);}
export function adaptiveDay(ledger,date){
 const p=selectedPlan(ledger,date);
 if(!p)return {type:'unplanned',session:null,plan:null};
 if(p.coachEndedFrom&&date>=p.coachEndedFrom)return {type:'coach-ended',session:null,plan:adaptivePlanIdentity(p)};
 const session=allSessions(p).find(s=>s.date===date)||null;
 const end=new Date(p.effective+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+83);const last=end.toISOString().slice(0,10);
 return {type:session?'gym':date>last?'programme-ended':'non-gym',session:session?clone(session):null,plan:adaptivePlanIdentity(p)};
}
export function appendAdaptivePlan(ledger,input,{today,confirmed=false}={}){
 requireDate(today);if(!confirmed)throw Error('Confirm the new dated plan.');
 if(input.start<today)throw Error('A new plan cannot rewrite past dates.');
 const last=ledger.plans.at(-1);
 if(last&&(input.id!==last.id||input.version!==last.version+1||input.start<=adaptiveActiveFrom(last)))throw Error('Use the next version and a later effective date.');
 if(!last&&input.version!==1)throw Error('The first plan must be version one.');
 // Cannot replace even a partial workout already started on a future date;
 // choose a later effective week rather than orphaning its records.
 if(Object.values(ledger.sessions).some(s=>s.date>=input.start))throw Error('A session on or after that date already has a record.');
 const plan=createAdaptivePrescription(input);
 return {...ledger,plans:[...ledger.plans,clone(plan)]};
}
export function beginAdaptiveSession(ledger,date,{today,readiness,medicalHold=false,cleared=false,returningAfterBreak=false}={}){
 requireDate(today);if(today!==date)throw Error('Start only the workout scheduled for today.');
 const day=adaptiveDay(ledger,date);
 if(!day.session)throw Error('No gym session planned for this date.');
 const id=day.session.id;
 // Fail closed: the existing health/clearance flow must authorise activity.
 if(!cleared||medicalHold||readiness==='ill')throw Error('Training is not cleared.');
 if(returningAfterBreak&&readiness==='G')readiness='Y';
 const existing=ledger.sessions[id];
 if(existing){if(existing.status!=='started')throw Error('This workout is already closed.');
  const severity={G:0,Y:1,R:2};if(!(readiness in severity)||severity[readiness]>severity[existing.readiness]||(returningAfterBreak&&!existing.dose.returningAfterBreak&&existing.readiness!=='R'))throw Error('Readiness worsened. Stop this workout and retain the partial record.');
  return ledger; // Retain the original lower dose instead of ramping back up.
 }
 const dose=doseForReadiness(day.session,readiness,{medicalHold,returningAfterBreak,equipment:selectedPlan(ledger,date)?.equipment||[]});
 return {...ledger,sessions:{...ledger.sessions,[id]:{id,date,plan:day.plan,readiness,dose:clone(dose),sets:{},blocks:{},status:'started'}}};
}
export {logAdaptiveSet,undoAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,stopAdaptiveSession,completeAdaptiveSession} from './adaptive-records.js';
export function adaptiveProgression(ledger,exerciseId,targetDate,targetBlock,{readiness='G',increment=null}={}){
 requireDate(targetDate);if(targetBlock?.id!==exerciseId)return null;
 const selected=adaptiveDay(ledger,targetDate).session,target=selected?.blocks.find(b=>b.id===exerciseId);
 // This also protects an older immutable recovery week whose saved block
 // predates the hold-only progression marker. Do not use a recovery set as
 // a normal working-load benchmark.
 if(!target||selected.phase==='recovery'||!['double-progression','quality-only'].includes(targetBlock.progression))return null;
 const doseSignature=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false]);
 if(doseSignature(target)!==doseSignature(targetBlock))return null;
 const recent=Object.values(ledger.sessions).filter(r=>r.date<targetDate&&r.dose.blocks.some(b=>b.id===exerciseId)).sort((a,b)=>b.date.localeCompare(a.date));
 const normal=r=>r&&r.status==='completed'&&r.dose.actualDose==='normal'&&r.readiness==='G'&&r.dose.phase===selected.phase;
 const comparable=r=>normal(r)&&doseSignature(r.dose.blocks.find(b=>b.id===exerciseId))===doseSignature(target)&&(!target.loadingIntent||r.dose.kind===selected.kind);
 const rows=r=>Object.values(r.sets).filter(s=>s.exerciseId===exerciseId).sort((a,b)=>a.index-b.index);
 // Deliberately different primary/secondary strength exposures are not
 // equivalent. A successful intervening normal exposure may be skipped
 // only to find the same newly recorded role, never past a miss/partial/
 // recovery/phase change or an old record with unknown loading intent.
 const matched=[];for(const r of recent){
  if(comparable(r)){matched.push(r);if(matched.length===2)break;continue;}
  const prior=r.dose.blocks.find(b=>b.id===exerciseId),actual=rows(r);
  const distinct=target.loadingIntent&&prior?.loadingIntent&&r.dose.kind!==selected.kind;
  if(!normal(r)||!distinct||!prior.reps||actual.length!==prior.sets||!actual.every(s=>s.completed&&s.reps>=prior.reps[0]&&Number.isFinite(s.rir)&&s.rir>=(prior.effort?.min??Infinity)))break;
 }
 const [last,earlier]=matched;if(!last)return null;
 return suggestProgress(targetBlock,rows(last),{readiness,increment,previousHistory:earlier?rows(earlier):null});
}

// Show the last actual record separately from progression. Partial and
// reduced work may be useful context but never becomes a normal-dose benchmark.
export function adaptivePreviousContext(ledger,exerciseId,targetDate){
 requireDate(targetDate);
 const r=Object.values(ledger.sessions).filter(x=>x.date<targetDate&&Object.values(x.sets||{}).some(s=>s.exerciseId===exerciseId&&s.completed)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!r)return null;
 return {date:r.date,status:r.status,dose:r.dose.actualDose,sets:Object.values(r.sets).filter(s=>s.exerciseId===exerciseId&&s.completed).sort((a,b)=>a.index-b.index).map(clone)};
}
