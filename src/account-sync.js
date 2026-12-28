import {coachPerformanceProjection} from './coach-performance-share.js';
import {appendSelectedCoachPlan,reconcileCoachAssignments} from './coach-local-activation.js';
import {coachCompletionProjection} from './coach-completion-bridge.js';
// Offline-first, explicit account binding. The server version is a compare-and-
// swap guard, not a last-write-wins rule. All synced data starts as a durable
// local snapshot. Retry the same operation after a lost response.
const plain=v=>v&&typeof v==="object"&&!Array.isArray(v);
function canonical(v){
  if(Array.isArray(v))return v.map(canonical);
  if(plain(v))return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
  return v;
}
const detachedMeta=()=>({accountId:null,enabled:false,revision:0,fingerprint:null,pending:null,conflict:null});
export async function snapshotFingerprint(snapshot){
  const text=JSON.stringify(canonical(snapshot));
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,"0")).join("");
}
export function createAccountSync({api,device,vault,onStatus=()=>{},now=Date.now,adaptiveStore=null,localToday=()=>{const d=new Date(now());return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}}){
  let serial=Promise.resolve();
  const run=fn=>{const job=serial.then(fn);serial=job.catch(()=>{});return job;};
  const say=(status,extra={})=>{const result={status,...extra};onStatus(result);return result;};
  const meta=async()=>({...detachedMeta(),...(await device.readMeta()||{})});
  const session=async()=>{const s=await vault.read();if(!s||typeof s.token!=="string"||!s.account?.id||s.expiresAt<=now())throw Object.assign(Error("Sign in again"),{status:401});return s;};
  async function signedIn(){
    const s=await session(),m=await meta();
    if(m.accountId!==s.account.id)throw Error("This phone holds a different athlete's records.");
    return {s,m};
  }
  async function authorize(create,email,password,age){
    const previous=await meta();
    if(create&&previous.accountId)throw Error("This phone is already bound to an athlete. Use that account.");
    const s=await (create?(age===undefined?api.register(email,password):api.register(email,password,age)):api.login(email,password));
    if(!s?.account?.id||typeof s?.token!=="string"||!Number.isFinite(s.expiresAt))throw Error("Invalid account session");
    if(previous.accountId&&previous.accountId!==s.account.id){
      await api.logout(s.token).catch(()=>{});
      throw Error("These saved records belong to a different athlete. Nothing has been uploaded.");
    }
    // Signing in is not backup consent. A bound profile remains local.
    try{await device.writeMeta({...previous,accountId:s.account.id,enabled:false});await vault.write(s);}
    catch(e){await api.logout(s.token).catch(()=>{});await vault.clear().catch(()=>{});throw e;}
    return say("signed-in",{account:s.account});
  }
  async function sync(){
    let {s,m}=await signedIn();
    if(m.conflict!==null&&m.conflict!==undefined)return say("conflict",{revision:m.conflict});
    if(!m.enabled)return say("off");
    try{
      // At most two operations per wake. If a local edit happens during a
      // request, the next local-change or resume event sends the newer version.
      for(let pass=0;pass<2;pass++){
        const snapshot=await device.snapshot(),fingerprint=await snapshotFingerprint(snapshot);
        if(!m.pending&&m.fingerprint===fingerprint)return say("backed-up",{revision:m.revision,updatedAt:m.updatedAt});
        if(!m.pending){
          m={...m,pending:{operationId:crypto.randomUUID(),expectedRevision:m.revision,snapshot,fingerprint}};
          await device.writeMeta(m); // save before the network can see the operation
        }
        const p=m.pending,result=await api.putBackup(s.token,{expectedRevision:p.expectedRevision,operationId:p.operationId,snapshot:p.snapshot});
        if(!Number.isSafeInteger(result.revision)||result.revision!==p.expectedRevision+1)throw Error("Invalid backup version");
        m={...m,revision:result.revision,fingerprint:p.fingerprint,pending:null,updatedAt:result.updatedAt||now()};
        await device.writeMeta(m);
        if(await snapshotFingerprint(await device.snapshot())===m.fingerprint)return say("backed-up",{revision:m.revision,updatedAt:m.updatedAt});
      }
      return say("pending");
    }catch(e){
      if(e.status===409){const conflict=e.revision??-1;await device.writeMeta({...m,conflict});return say("conflict",{revision:conflict});}
      if(e.status===401)return say("sign-in-required");
      return say("pending",{message:"Saved on this phone. Backup has not been confirmed."});
    }
  }
  return {
    signIn:(email,password)=>run(()=>authorize(false,email,password)),
    register:(email,password,age)=>run(()=>authorize(true,email,password,age)),
    ageConfirmation:()=>run(async()=>{const {s}=await signedIn();return api.ageConfirmation(s.token);}),
    confirmAge:({age,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn(),result=await api.confirmAge(s.token,age);if(!result.adult&&adaptiveStore){try{const current=await api.coachAssignments(s.token),snapshot=await adaptiveStore.read(),next=reconcileCoachAssignments(snapshot.ledger,current.assignments,{today:localToday(),verified:true,choices:current.choices});if(next!==snapshot.ledger)await adaptiveStore.save(next,snapshot);}catch{return {...result,status:'age-links-refresh-required'};}}return result;}),
    async status(){
      const m=await meta();
      try {const s=await session();if(m.accountId!==s.account.id)throw Error("Profile mismatch");return {account:s.account,enabled:m.enabled,revision:m.revision,updatedAt:m.updatedAt||null,pending:!!m.pending,conflict:m.conflict??null};}
      catch{return {account:null,enabled:false,pending:!!m.pending,bound:!!m.accountId};}
    },
    enableBackup:(consent)=>run(async()=>{
      if(consent!==true)throw Error("Backup requires explicit consent");
      const {s,m}=await signedIn();
      const remote=await api.getBackup(s.token);
      if(remote.revision!==m.revision){await device.writeMeta({...m,enabled:false,conflict:remote.revision});return say("conflict",{revision:remote.revision});}
      await device.writeMeta({...m,enabled:true,conflict:null});
      return sync();
    }),
    disableBackup:()=>run(async()=>{const m=await meta();await device.writeMeta({...m,enabled:false});return say("off");}),
    syncNow:()=>run(sync),
    analyzeReference:async(request)=>{const {s}=await signedIn();return api.analyzeReference(s.token,request);},
    // Coach operations use the same signed-in identity. No bearer tokens,
    // private backups or athlete settings are passed to React components.
    coachPlans:()=>run(async()=>{const {s}=await signedIn();return api.coachPlans(s.token);}),
    coachTeams:()=>run(async()=>{const {s}=await signedIn();return api.coachTeams(s.token);}),
    coachHistoryMine:(cursor=null)=>run(async()=>{const {s}=await signedIn();return api.coachHistoryMine(s.token,cursor);}),
    coachHistoryMember:({team,athlete,cursor=null})=>run(async()=>{const {s}=await signedIn();return api.coachHistoryMember(s.token,{team,athlete,cursor});}),
    coachSharingMine:()=>run(async()=>{const {s}=await signedIn();return api.coachSharingMine(s.token);}),
    coachSharingWithdraw:({team,scopes,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachSharingWithdraw(s.token,team,scopes);}),
    coachRetainedMine:()=>run(async()=>{const {s}=await signedIn();return api.coachRetainedMine(s.token);}),
    coachRetainedPlan:id=>run(async()=>{const {s}=await signedIn();return api.coachRetainedPlan(s.token,id);}),
    coachRetainedContinue:({id,from,until,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachRetainedContinue(s.token,id,from,until);}),
    coachRetainedReschedule:({id,from,until,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachRetainedReschedule(s.token,id,from,until);}),
    coachRetainedCancel:({id,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachRetainedCancel(s.token,id);}),
    coachInvitationsMine:()=>run(async()=>{const {s}=await signedIn();return api.coachInvitationsMine(s.token);}),
    coachInvitationDecline:({team,block,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachInvitationDecline(s.token,team,block===true);}),
    coachInvitationUnblock:({team,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachInvitationUnblock(s.token,team);}),
    coachAssignmentDecline:({assignment,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachAssignmentDecline(s.token,assignment);}),
    coachSharingSwitch:({team,kind,setting,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachSharingSwitch(s.token,team,kind,setting);}),
    coachSharingWithdrawReport:({report,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachSharingWithdrawReport(s.token,report);}),
    coachRosterProgress:({team})=>run(async()=>{const {s}=await signedIn();return api.coachRosterProgress(s.token,team);}),
    coachRetainedDelete:({id,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachRetainedDelete(s.token,id);}),
    coachAlias:({team,alias,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachAlias(s.token,team,alias);}),
    coachCreateTeam:name=>run(async()=>{const {s}=await signedIn();return api.coachCreateTeam(s.token,name);}),
    coachInvite:({team,athlete})=>run(async()=>{const {s}=await signedIn();return api.coachInvite(s.token,team,athlete);}),
    coachAccept:({invitation,consent})=>run(async()=>{if(consent!==true)throw Error("Explicit sharing consent required");const {s}=await signedIn();return api.coachAccept(s.token,invitation,consent);}),
    coachRoster:team=>run(async()=>{const {s}=await signedIn();return api.coachRoster(s.token,team);}),
    coachAssign:({team,athlete,planRef,effective})=>run(async()=>{const {s}=await signedIn();return api.coachAssign(s.token,team,athlete,planRef,effective);}),
    coachAthleteWeek:({team,athlete,week})=>run(async()=>{const {s}=await signedIn();return api.coachAthleteWeek(s.token,{team,athlete,week});}),
    coachPreviewAdaptive:({team,athlete,constraints})=>run(async()=>{const {s}=await signedIn();return api.coachPreviewAdaptive(s.token,{team,athlete,constraints});}),
    coachProposeAdaptive:({team,athlete,constraints,reviewedDigest,confirmed,acceptLimited})=>run(async()=>{const {s}=await signedIn();return api.coachProposeAdaptive(s.token,{team,athlete,constraints,reviewedDigest,confirmed,acceptLimited});}),
    coachAssignments:()=>run(async()=>{const {s}=await signedIn();return api.coachAssignments(s.token);}),
    coachAcceptAssignment:(assignment,abilities)=>run(async()=>{const {s}=await signedIn();return api.coachAcceptAssignment(s.token,assignment,abilities);}),
    coachActivateAssignment:({assignment,effective,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachActivateAssignment(s.token,assignment,effective);}),
    coachLocalAvailable:!!adaptiveStore&&typeof device.readTrainingProfile==='function',
    coachApplyAssignmentLocal:({assignment,effective,confirmed})=>run(async()=>{
      requireConfirm(confirmed);if(!adaptiveStore||typeof device.readTrainingProfile!=='function')throw Error('Local coach programme support is unavailable.');
      const {s}=await signedIn(),today=localToday(),current=await api.coachAssignments(s.token),a=current.assignments.find(x=>x.id===assignment);
      const profile=await device.readTrainingProfile(today),snapshot=await adaptiveStore.read();
      const next=await appendSelectedCoachPlan(snapshot.ledger,{...profile,assignment:a,choices:current.choices,activeFrom:effective,today,confirmed:true});
      if(next!==snapshot.ledger)await adaptiveStore.save(next,snapshot);
      const saved=await adaptiveStore.read(),last=saved.ledger.plans.at(-1);
      if(last?.coachSource?.assignment!==assignment||last.activeFrom!==effective)throw Error('Local programme could not be verified.');
      return {status:'local-programme-saved',assignment,effective};
    }),
    coachRefreshLocalAssignments:()=>run(async()=>{
      if(!adaptiveStore)return {status:'unavailable'};
      const {s}=await signedIn(),current=await api.coachAssignments(s.token),snapshot=await adaptiveStore.read();
      const next=reconcileCoachAssignments(snapshot.ledger,current.assignments,{today:localToday(),verified:true,choices:current.choices});
      if(next!==snapshot.ledger)await adaptiveStore.save(next,snapshot);
      return {status:next===snapshot.ledger?'unchanged':'local-calendar-updated'};
    }),
    coachShareLocalCompletion:({assignmentId,sessionId,confirmed})=>run(async()=>{
      requireConfirm(confirmed);if(!adaptiveStore)throw Error('Local history is unavailable.');
      const {s}=await signedIn(),current=await api.coachAssignments(s.token),a=current.assignments.find(x=>x.id===assignmentId),snapshot=await adaptiveStore.read();
      const record=snapshot.ledger.sessions[sessionId];if(!record||record.plan?.coachSource?.assignment!==assignmentId)throw Error('No matching durable workout record to share.');
      const projection=coachCompletionProjection(a,record);return api.coachCompletion(s.token,projection);
    }),
    coachShareLocalPerformance:({assignmentId,sessionId,scope,confirmed})=>run(async()=>{
      requireConfirm(confirmed);if(!adaptiveStore)throw Error('Local history unavailable.');
      const {s}=await signedIn(),current=await api.coachAssignments(s.token),a=current.assignments.find(x=>x.id===assignmentId),snapshot=await adaptiveStore.read(),record=snapshot.ledger.sessions[sessionId];
      return api.coachPerformanceShare(s.token,coachPerformanceProjection(a,record,scope));
    }),
    coachRemoveLocalPerformance:({assignmentId,sessionId,confirmed})=>run(async()=>{
      requireConfirm(confirmed);if(!adaptiveStore)throw Error('Local history unavailable.');
      const {s}=await signedIn(),current=await api.coachAssignments(s.token),a=current.assignments.find(x=>x.id===assignmentId),snapshot=await adaptiveStore.read(),record=snapshot.ledger.sessions[sessionId];
      const p=coachPerformanceProjection(a,record,'counts');
      return api.coachPerformanceRevoke(s.token,{assignment:p.assignment,session:p.session,day:p.day,confirm:true});
    }),
    coachPerformanceWeek:request=>run(async()=>{const {s}=await signedIn();return api.coachPerformanceWeek(s.token,request);}),
    coachAmendmentBase:request=>run(async()=>{const {s}=await signedIn();return api.coachAmendmentBase(s.token,request);}),
    coachPreviewAmendment:request=>run(async()=>{const {s}=await signedIn();return api.coachPreviewAmendment(s.token,request);}),
    coachProposeAmendment:request=>run(async()=>{const {s}=await signedIn();return api.coachProposeAmendment(s.token,request);}),
    coachNutritionDay:({team,day})=>run(async()=>{const {s}=await signedIn();return api.coachNutritionDay(s.token,team,day);}),
    coachNutritionMine:()=>run(async()=>{const {s}=await signedIn();return api.coachNutritionMine(s.token);}),
    coachNutritionConsent:({team,consent,adultEligible,safety})=>run(async()=>{if(consent!==true||adultEligible!==true)throw Error('Separate adult nutrition consent required');const {s}=await signedIn();return api.coachNutritionConsent(s.token,team,safety);}),
    coachNutritionPause:({team,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachNutritionPause(s.token,team);}),
    coachNutritionRevoke:({team,athlete,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachNutritionRevoke(s.token,team,athlete);}),
    coachNutritionView:({team,athlete})=>run(async()=>{const {s}=await signedIn();return api.coachNutritionView(s.token,team,athlete);}),
    coachNutritionPropose:({team,athlete,dayType,effective,kcal,protein,carbs,fat})=>run(async()=>{const {s}=await signedIn();return api.coachNutritionPropose(s.token,{team,athlete,dayType,effective,kcal,protein,carbs,fat});}),
    coachNutritionAccept:({target,confirmed})=>run(async()=>{requireConfirm(confirmed);const {s}=await signedIn();return api.coachNutritionAccept(s.token,target);}),
    coachNutritionCheckin:({target,day,summary,share})=>run(async()=>{if(share!==true)throw Error('Confirm sharing only this optional summary');const {s}=await signedIn();return api.coachNutritionCheckin(s.token,{target,day,summary,share:true});}),
    coachShareCompletion:({assignmentId,record,confirmed})=>run(async()=>{if(confirmed!==true)throw Error("Confirm sharing only session completion");const {s}=await signedIn();const a=(await api.coachAssignments(s.token)).assignments.find(x=>x.id===assignmentId);const projection=coachCompletionProjection(a,record);return api.coachCompletion(s.token,projection);}),
    coachRevoke:({team,athlete})=>run(async()=>{const {s}=await signedIn(),result=await api.coachRevoke(s.token,team,athlete);if(adaptiveStore&&athlete===s.account.id){try{const current=await api.coachAssignments(s.token),snapshot=await adaptiveStore.read(),next=reconcileCoachAssignments(snapshot.ledger,current.assignments,{today:localToday(),verified:true,choices:current.choices});if(next!==snapshot.ledger)await adaptiveStore.save(next,snapshot);}catch{return {...result,localState:'refresh-required'};}}return result;}),
    checkRemote:()=>run(async()=>{const {s}=await signedIn();const r=await api.getBackup(s.token);return {revision:r.revision,updatedAt:r.updatedAt,hasBackup:!!r.snapshot};}),
    // A restore always needs a specific displayed revision and explicit action.
    // The device transaction must include a safety snapshot and sync metadata.
    restoreRemote:({revision,confirmed})=>run(async()=>{
      requireConfirm(confirmed);
      const {s,m}=await signedIn(),r=await api.getBackup(s.token);
      if(r.revision!==revision||!r.snapshot)return say("conflict",{revision:r.revision});
      const previous=await device.snapshot(),fingerprint=await snapshotFingerprint(r.snapshot);
      await device.restoreAtomically(r.snapshot,{...m,accountId:s.account.id,enabled:false,revision:r.revision,fingerprint,pending:null,conflict:null,updatedAt:r.updatedAt},previous);
      return say("restored",{revision:r.revision});
    }),
    keepLocal:({revision,confirmed})=>run(async()=>{
      requireConfirm(confirmed);
      const {s,m}=await signedIn(),r=await api.getBackup(s.token);
      if(r.revision!==revision)return say("conflict",{revision:r.revision});
      // A newly chosen compare-and-swap version; a third device may still win
      // before the next PUT, and that is another conflict, never a blind write.
      await device.writeMeta({...m,enabled:true,revision:r.revision,pending:null,fingerprint:null,conflict:null});
      return sync();
    }),
    signOut:()=>run(async()=>{
      const m=await meta();await device.writeMeta({...m,enabled:false});
      let revoked=false;
      try{const s=await session();await api.logout(s.token);revoked=true;}catch{}
      await vault.clear();
      return say("signed-out",{revoked});
    }),
    deleteAccount:({password,confirmed})=>run(async()=>{
      requireConfirm(confirmed);const {s,m}=await signedIn();
      // Disable future automatic uploads before deleting the server account.
      await device.writeMeta({...m,enabled:false});
      const r=await api.deleteAccount(s.token,password);
      if(!r.deleted)throw Error("Deletion not confirmed");
      let localCleanup=true;
      try{await vault.clear();await device.writeMeta({...detachedMeta(),accountId:m.accountId,deleted:true});}catch{localCleanup=false;}
      return say("deleted",{localCleanup}); // local records deliberately retained for explicit export/reset
    }),
    eraseLocal:({confirmed})=>run(async()=>{
      requireConfirm(confirmed);
      const stored=await vault.read();if(stored&&stored.expiresAt>now())throw Error("Sign out before removing this phone's records");
      if(stored)await vault.clear();
      await device.eraseLocal();
      return say("local-erased");
    }),
  };
}
function requireConfirm(confirmed){if(confirmed!==true)throw Error("Explicit choice required");}
