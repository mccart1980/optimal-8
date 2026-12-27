// Development-only local bridge: preserve the exact remote prescription and
// the athlete's prior history. No network credentials or health data leave
// the device via this module.
import {verifiedCoachManifest} from './coach-manifest-contract.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {adaptiveActiveFrom} from './adaptive-plan-identity.js';
const clone=x=>JSON.parse(JSON.stringify(x));
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
export async function verifyCoachDigest(manifest,expected){
 if(!globalThis.crypto?.subtle)throw Error('Manifest verification is unavailable.');
 const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(manifest)));
 const actual=[...new Uint8Array(result)].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(actual!==expected)throw Error('Assigned programme manifest digest did not match.');
 return true;
}
export async function verifyLocalCoachLedger(ledger){
 for(const p of ledger.plans){
  if(!p.coachSource)continue;
  const {coachSource:c,activeFrom,coachEndedFrom,...rest}=p;
  const remote={...rest,id:c.remoteId,version:c.remoteVersion,weeks:p.weeks.map(w=>({...w,sessions:w.sessions.map(s=>({...s,id:c.remoteId+'-v'+c.remoteVersion+'-'+s.date}))}))};
  await verifyCoachDigest(remote,c.manifestSha256);
 }
 return ledger;
}
export async function appendSelectedCoachPlan(ledger,{assignment,choices,activeFrom,today,confirmed,athlete,medicalHold=false,campHold=false}={}){
 if(confirmed!==true)throw Error('Confirm applying this exact accepted programme to your phone.');
 if(!date(today)||!date(activeFrom)||activeFrom<today)throw Error('A new programme cannot rewrite past dates.');
 if(!Number.isInteger(athlete?.age)||athlete.age<18||medicalHold||campHold)throw Error('Complete adult profile and clearance before applying a coach programme.');
 if(!assignment?.accepted||!uuid(assignment.id)||!uuid(assignment.team))throw Error('Accept the current authenticated assignment first.');
 const selected=Array.isArray(choices)&&choices.find(c=>c.effective===activeFrom&&c.assignment===assignment.id);
 if(!selected)throw Error('Select this assignment for that date in Coach Mode first.');
 const plan=verifiedCoachManifest(assignment.plan),remote=plan.manifest;
 if(!/^[a-f0-9]{40}$/.test(plan.sourceCommit)||activeFrom<remote.effective||activeFrom>plus(remote.effective,83)||remote.coachAmendment&&activeFrom!==remote.coachAmendment.from)throw Error('Select a date inside the verified assigned programme.');
 await verifyCoachDigest(remote,plan.manifestSha256);
 const rank={new:0,some:1,experienced:2};
 if(rank[athlete.experience]===undefined||rank[athlete.experience]<rank[remote.profile.experience])throw Error('This assigned programme requires a training experience review.');
 validateAdaptiveLedger(ledger,{excludeSynthetic:true});
 const prior=ledger.plans.at(-1);
 if(prior?.coachSource?.assignment===assignment.id&&adaptiveActiveFrom(prior)===activeFrom&&prior.coachSource.manifestSha256===plan.manifestSha256&&!prior.coachEndedFrom)return ledger;
 if(prior&&activeFrom<=adaptiveActiveFrom(prior))throw Error('Choose a later date than the last local programme.');
 if(Object.values(ledger.sessions).some(s=>s.date>=activeFrom))throw Error('A workout on or after this date already has a record. Choose a later date.');
 const id=prior?.id||'athlete-local',version=(prior?.version||0)+1;
 const source={assignment:assignment.id,team:assignment.team,ref:plan.ref,manifestSha256:plan.manifestSha256,sourceCommit:plan.sourceCommit,remoteId:remote.id,remoteVersion:remote.version,remoteEffective:remote.effective};
 const next={...clone(remote),id,version,activeFrom,coachSource:source,weeks:remote.weeks.map(w=>({...clone(w),sessions:w.sessions.map(s=>({...clone(s),id:id+'-v'+version+'-'+s.date}))}))};
 const result={...ledger,plans:[...ledger.plans,next]};validateAdaptiveLedger(result,{excludeSynthetic:true});await verifyLocalCoachLedger(result);return result;
}
// Only use after a successful, authenticated current-assignment response,
// not after an offline request or failed refresh. A revoked programme is
// retained in history, but no fallback plan is silently activated.
export function reconcileCoachAssignments(ledger,available,{today,verified=false,choices=null}={}){
 if(!date(today)||verified!==true||!Array.isArray(available))throw Error('Current authenticated assignments must be verified.');
 if(choices!==null&&(!Array.isArray(choices)||choices.some(c=>!date(c?.effective)||(c.assignment!==null&&!uuid(c.assignment)))))throw Error('Current authenticated plan choices are invalid.');
 const current=new Set(available.filter(a=>a?.accepted).map(a=>a.id));
 const sorted=choices?[...choices].sort((a,b)=>a.effective.localeCompare(b.effective)):null;
 let changed=false;const plans=ledger.plans.map(p=>{
  if(!p.coachSource||p.coachEndedFrom)return p;
  const start=adaptiveActiveFrom(p),assignment=p.coachSource.assignment;
  let boundary=null;
  if(!current.has(assignment))boundary=today>start?today:start;
  else if(sorted){
   const chosenAtStart=[...sorted].reverse().find(c=>c.effective<=start);
   if(chosenAtStart?.assignment!==assignment)boundary=today>start?today:start;
   else{const alternate=sorted.find(c=>c.effective>start&&c.assignment!==assignment);if(alternate)boundary=alternate.effective>today?alternate.effective:today;}
  }
  if(!boundary)return p;
  changed=true;return {...p,coachEndedFrom:boundary};
 });
 if(!changed)return ledger;
 const result={...ledger,plans};validateAdaptiveLedger(result,{excludeSynthetic:true});return result;
}
