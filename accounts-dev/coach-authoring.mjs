// Authenticated synthetic local service only. The coach supplies availability
// and selected gear; the server (not the request) authors the exact manifest.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ADAPTIVE_CATALOG, equipmentIds } from '../src/adaptive-catalog.js';
import { createAdaptivePrescription } from '../src/adaptive-prescription-core.js';
import { normalizeSchedule, WEEKDAYS } from '../src/adaptive-schedule.js';
import { parseLibrary, normName } from '../src/library-parser.js';
import { verifiedCoachManifest } from '../src/coach-manifest-contract.js';
import { focusDelivery } from '../src/adaptive-focus-delivery.js';
import { applyCoachEdits,validCoachEdits } from '../src/coach-adjustments.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
// Exact reachable immutable source commit containing the corrected shared
// generator, before this provenance-only update. No mutable client source.
const SOURCE='d16654c823ee876b32a0ad1685b90aa0d933bfed';
const library=new Set(parseLibrary(readFileSync(new URL('../exercise-library.md',import.meta.url),'utf8')).flatMap(e=>e.names.map(normName)));
for(const e of ADAPTIVE_CATALOG)if(!library.has(normName(e.name)))throw Error('Coach generator has an unknown exercise: '+e.name);
const fields=['start','adultConfirmed','standardTrainingConfirmed','days','minutes','priority','experience','equipment','combat'];
const isObject=v=>v&&typeof v==='object'&&!Array.isArray(v);
const fieldsEqual=(v,keys)=>isObject(v)&&Object.keys(v).sort().join(',')===[...keys].sort().join(',');
const problem=message=>Object.assign(Error(message),{status:400});
export function buildCoachDraft({actor,team,athlete,age,constraints,today}){
 if(!fieldsEqual(constraints,fields)&&!fieldsEqual(constraints,[...fields,'combatMinutes'])&&!fieldsEqual(constraints,[...fields,'adjustments'])&&!fieldsEqual(constraints,[...fields,'combatMinutes','adjustments']))throw problem('Choose only the requested training constraints.');
 const c=constraints,edits=c.adjustments===undefined?[]:c.adjustments;if(!validCoachEdits(edits))throw problem('Review the scoped dated programme changes.');
 if(!Number.isInteger(age)||age<18||age>100||c.adultConfirmed!==true||c.standardTrainingConfirmed!==true)throw problem('Confirm an adult athlete with standard training appropriate; fight camp and clearance require separate review.');
 if(typeof c.start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(c.start)||c.start<today||!Number.isFinite(Date.parse(c.start+'T12:00:00Z'))||new Date(c.start+'T12:00:00Z').toISOString().slice(0,10)!==c.start||new Date(c.start+'T12:00:00Z').getUTCDay()!==1)throw problem('Choose a Monday on or after today.');
 if(!Array.isArray(c.days)||!fieldsEqual(c.minutes,c.days)||!fieldsEqual(c.combat,WEEKDAYS))throw problem('Choose time for each gym visit and review all seven combat workload days.');
 if(!Array.isArray(c.equipment)||c.equipment.length>equipmentIds.length||new Set(c.equipment).size!==c.equipment.length||c.equipment.some(e=>!equipmentIds.includes(e)))throw problem('Choose only the known available equipment.');
 let profile;
 try{profile=normalizeSchedule({...c,days:WEEKDAYS.filter(d=>c.days.includes(d))});if(c.days.length!==profile.days.length||profile.days.some(d=>!Object.hasOwn(c.minutes,d))||WEEKDAYS.some(d=>!['none','light','moderate','hard'].includes(c.combat[d])))throw Error('Review the selected days and combat workload.');}
 catch(e){throw problem(e.message);}
 const equipment=equipmentIds.filter(e=>c.equipment.includes(e));
 // Scoped, deterministic identity binds reviewed preview to the authenticated
 // member. No private profile fields are pulled from backups or health data.
 const id='coach-'+sha(JSON.stringify([actor,team,athlete,c.start,profile,equipment,age>=65,...(edits.length?[edits.map(x=>Object.fromEntries(Object.entries(x).sort())).sort((a,b)=>a.date.localeCompare(b.date))]:[])])).slice(0,32);
 // Read only the adult account holder’s own declared age for age-sensitive
 // programming; neither the exact age nor private account row is returned.
 let manifest;
 try{manifest=applyCoachEdits(createAdaptivePrescription({...profile,id,version:1,start:c.start,age,equipment}),edits,{age});
 const allSessions=manifest.weeks.flatMap(w=>w.sessions.map(s=>({...s,week:w.week})));
 const plan={ref:id+'-v1',title:'Personalised coaching programme',version:1,effective:c.start,priority:profile.priority,days:profile.days,minutes:profile.minutes,sourceCommit:SOURCE,manifestSha256:sha(JSON.stringify(manifest)),manifest,sessions:allSessions};
 return {plan:verifiedCoachManifest(plan),limited:!!focusDelivery(manifest)?.limited};
 }catch(e){throw problem(e.message);}
}

// Amend exactly one future visit in a currently selected accepted plan.
// The existing calendar and every prior session body are retained; the
// amendment is a separate immutable assignment with a new source/digest.
export function buildCoachAmendment({actor,team,athlete,age,baseAssignment,basePlan,from,adjustment,reason}){
 if(!Number.isInteger(age)||age<18||age>100||!basePlan?.manifest||!validCoachEdits([adjustment])||adjustment.date!==from||!['equipment','training-review','visit-workload','time'].includes(reason))throw problem('Choose one eligible future workout change and a reason.');
 try{
  const verified=verifiedCoachManifest(basePlan);
  const edited=applyCoachEdits(verified.manifest,[adjustment],{age});
  const id='amend-'+sha(JSON.stringify([actor,team,athlete,baseAssignment,verified.manifestSha256,from,Object.fromEntries(Object.entries(adjustment).sort()),reason])).slice(0,32);
  const manifest={...edited,id,version:1,coachAmendment:{baseAssignment,baseRef:verified.ref,baseSourceCommit:verified.sourceCommit,baseManifestSha256:verified.manifestSha256,from,reason},weeks:edited.weeks.map(w=>({...w,sessions:w.sessions.map(s=>({...s,id:id+'-v1-'+s.date}))}))};
  const plan={ref:id+'-v1',title:'Revised coaching programme',version:1,effective:manifest.effective,priority:manifest.profile.priority,days:manifest.profile.days,minutes:manifest.profile.minutes,sourceCommit:SOURCE,manifestSha256:sha(JSON.stringify(manifest)),manifest,sessions:manifest.weeks.flatMap(w=>w.sessions.map(s=>({...s,week:w.week})))};
  return {plan:verifiedCoachManifest(plan),limited:!!focusDelivery(manifest)?.limited};
 }catch(e){throw problem(e.message);}
}
