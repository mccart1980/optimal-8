// Development-only ledger. Keep original prescriptions and completed dose
// snapshots; never regenerate a past session from today's preferences.
import {createAdaptivePrescription,doseForReadiness,suggestProgress} from './adaptive-prescription.js';
const clone=x=>JSON.parse(JSON.stringify(x));
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T12:00:00Z'))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
export const emptyAdaptiveLedger=()=>({schema:1,plans:[],sessions:{}});
const requireDate=d=>{if(!iso(d))throw Error('Valid local calendar date required.');};
const allSessions=p=>p.weeks.flatMap(w=>w.sessions);
function selectedPlan(ledger,date){requireDate(date);return [...ledger.plans].reverse().find(p=>p.effective<=date)||null;}
export function adaptiveDay(ledger,date){
 const p=selectedPlan(ledger,date);
 if(!p)return {type:'unplanned',session:null,plan:null};
 const session=allSessions(p).find(s=>s.date===date)||null;
 const end=new Date(p.effective+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+83);const last=end.toISOString().slice(0,10);
 return {type:session?'gym':date>last?'programme-ended':'non-gym',session:session?clone(session):null,plan:{id:p.id,version:p.version,effective:p.effective}};
}
export function appendAdaptivePlan(ledger,input,{today,confirmed=false}={}){
 requireDate(today);if(!confirmed)throw Error('Confirm the new dated plan.');
 if(input.start<today)throw Error('A new plan cannot rewrite past dates.');
 const last=ledger.plans.at(-1);
 if(last&&(input.id!==last.id||input.version!==last.version+1||input.start<=last.effective))throw Error('Use the next version and a later effective date.');
 if(!last&&input.version!==1)throw Error('The first plan must be version one.');
 // Cannot replace even a partial workout already started on a future date;
 // choose a later effective week rather than orphaning its records.
 if(Object.values(ledger.sessions).some(s=>s.date>=input.start))throw Error('A session on or after that date already has a record.');
 const plan=createAdaptivePrescription(input);
 return {...ledger,plans:[...ledger.plans,clone(plan)]};
}
export function beginAdaptiveSession(ledger,date,{today,readiness,medicalHold=false,cleared=false}={}){
 requireDate(today);if(today!==date)throw Error('Start only the workout scheduled for today.');
 const day=adaptiveDay(ledger,date);
 if(!day.session)throw Error('No gym session planned for this date.');
 const id=day.session.id;
 // Fail closed: the existing health/clearance flow must authorise activity.
 if(!cleared||medicalHold||readiness==='ill')throw Error('Training is not cleared.');
 const existing=ledger.sessions[id];
 if(existing){if(existing.status!=='started')throw Error('This workout is already closed.');
  const severity={G:0,Y:1,R:2};if(!(readiness in severity)||severity[readiness]>severity[existing.readiness])throw Error('Readiness worsened. Stop this workout and retain the partial record.');
  return ledger; // Retain the original lower dose instead of ramping back up.
 }
 const dose=doseForReadiness(day.session,readiness,{medicalHold});
 return {...ledger,sessions:{...ledger.sessions,[id]:{id,date,plan:day.plan,readiness,dose:clone(dose),sets:{},blocks:{},status:'started'}}};
}
function record(ledger,id){
 const r=ledger.sessions[id];if(!r||r.status!=='started')throw Error('Start an incomplete session before logging.');return r;
}
function saveRecord(ledger,id,r){return {...ledger,sessions:{...ledger.sessions,[id]:r}};}
function findBlock(r,exerciseId){const b=r.dose.blocks.find(x=>x.id===exerciseId);if(!b)throw Error('Exercise is not in this recorded dose.');return b;}
export function logAdaptiveSet(ledger,id,{exerciseId,index,kg=null,reps=null,rir=null,seconds=null,distanceM=null,completed=false}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);
 if(!Number.isInteger(index)||index<0||index>=b.sets||!b.sets)throw Error('Invalid set number for this recorded dose.');
 const positive=(v,max)=>Number.isFinite(v)&&v>0&&v<=max;
 if(kg!==null&&(!Number.isFinite(kg)||kg<0||kg>1000)||rir!==null&&(!Number.isInteger(rir)||rir<0||rir>10)||reps!==null&&(!Number.isInteger(reps)||!positive(reps,1000))||seconds!==null&&!positive(seconds,3600)||distanceM!==null&&!positive(distanceM,10000)||typeof completed!=='boolean')throw Error('Invalid actual set data.');
 if(completed&&((b.reps&&!positive(reps,1000))||(b.holdSeconds&&!positive(seconds,3600))||(b.distanceM&&!positive(distanceM,10000))))throw Error('Record what you actually completed.');
 const key=exerciseId+':'+index;
 return saveRecord(ledger,id,{...r,sets:{...r.sets,[key]:{exerciseId,index,weight:kg,reps,rir,seconds,distanceM,completed}}});
}
export function logAdaptiveBlock(ledger,id,{exerciseId,seconds,completed=false}){
 const r=record(ledger,id),b=findBlock(r,exerciseId);
 if(b.sets||!Number.isFinite(seconds)||seconds<=0||seconds>7200||typeof completed!=='boolean')throw Error('Record actual elapsed time for a timed block.');
 return saveRecord(ledger,id,{...r,blocks:{...r.blocks,[exerciseId]:{seconds,completed}}});
}
export function stopAdaptiveSession(ledger,id,reason){
 const r=record(ledger,id);if(!['fatigue','pain','illness','time','other'].includes(reason))throw Error('Choose a reason for stopping.');
 return saveRecord(ledger,id,{...r,status:'stopped',stopReason:reason});
}
export function completeAdaptiveSession(ledger,id){
 const r=record(ledger,id);
 for(const b of r.dose.blocks){
  if(b.sets){for(let i=0;i<b.sets;i++)if(!r.sets[b.id+':'+i]?.completed)throw Error('Some prescribed sets are not logged.');}
  else if(!r.blocks[b.id]?.completed)throw Error('Some prescribed timed blocks are not logged.');
 }
 return saveRecord(ledger,id,{...r,status:'completed'});
}
export function adaptiveProgression(ledger,exerciseId,targetDate,targetBlock,{readiness='G',increment=2.5}={}){
 requireDate(targetDate);if(targetBlock?.id!==exerciseId)return null;
 const last=Object.values(ledger.sessions).filter(r=>r.date<targetDate&&r.status==='completed'&&r.dose.actualDose==='normal'&&r.dose.blocks.some(b=>b.id===exerciseId)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!last||last.readiness!=='G')return null;
 return suggestProgress(targetBlock,Object.values(last.sets).filter(s=>s.exerciseId===exerciseId).sort((a,b)=>a.index-b.index),{readiness,increment});
}
