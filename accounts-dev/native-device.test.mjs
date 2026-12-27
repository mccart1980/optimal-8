import {test} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {ADAPTIVE_ATHLETE_KEY} from "../src/adaptive-backup-schema.js";
import {createLocalAccounts} from "./service.mjs";
import {createAccountAPI} from "../src/account-api.js";
import {createAccountSync} from "../src/account-sync.js";
import {createNativeStorage} from "../src/native-storage.js";
import {createNativeBackupDevice,BACKUP_FIELDS} from "../src/native-backup-device.js";
const encode=v=>JSON.stringify(v);
const initial={
 "o8s-settings":encode({colours:"fighter",start:"2026-12-21",v12:true,v16:true}),
 "o8s-done":encode({a:["squat"]}),
 "o8s-log":encode({a:{sets:[{w:"120",r:"5",ok:true}]}}),
 "o8s-notes":encode({memo:"synthetic note"}),
 "o8s-photos":encode({synthetic:"placeholder"}),
 "o8s-native-timer":encode({private:"timer"}),
 "o8s-view":encode({private:"navigation"}),
};
function phone(values){
 let disk={...values},session=null,fail=false;
 const bridge={async write({values={},remove=[]}){
   const next={...disk,...values};for(const k of remove)delete next[k];
   if(fail&&Object.hasOwn(values,"o8s-account-safety")){fail=false;throw Error("forced native write failure");}
   disk=next;
 }};
 const vault={async read(){return session},async write(s){session=s},async clear(){session=null}};
 return {vault,boot(){const storage=createNativeStorage(bridge,disk);return {storage,device:createNativeBackupDevice(storage),vault};},fail(){fail=true},disk:()=>({...disk})};
}
test("adaptive dated candidate survives authenticated encrypted account restore and old snapshot compatibility",async()=>{
 const server=createLocalAccounts({encryptionKey:randomBytes(32)}),endpoint=await server.start();
 const fixture=JSON.parse(readFileSync(new URL('./adaptive-backup-fixture.json',import.meta.url),'utf8'));
 try{
  const api=createAccountAPI({endpoint,allowLoopback:true});
  const a=phone({...initial,[ADAPTIVE_ATHLETE_KEY]:encode(fixture)}),aa=a.boot(),ac=createAccountSync({api,...aa});await ac.register('adaptive-fixture@example.invalid','synthetic long password',30);await ac.enableBackup(true);
  const raw=await aa.device.snapshot();assert.deepEqual(raw.adaptiveLedger,fixture);
  const token=(await a.vault.read()).token;assert.deepEqual((await api.getBackup(token)).snapshot.adaptiveLedger,fixture);
  const b=phone(initial),bb=b.boot(),bc=createAccountSync({api,...bb});await bc.signIn('adaptive-fixture@example.invalid','synthetic long password');
  const before=b.disk();b.fail();await assert.rejects(bc.restoreRemote({revision:1,confirmed:true}),/forced native/);assert.deepEqual(b.disk(),before);
  assert.equal((await bc.restoreRemote({revision:1,confirmed:true})).status,'restored');assert.deepEqual((await b.boot().device.snapshot()).adaptiveLedger,fixture);
  const previous=await b.boot().device.snapshot();await b.boot().device.restoreAtomically({st:{},done:{},log:{}},{revision:2},previous);assert.ok(!(await b.boot().device.snapshot()).adaptiveLedger);assert.deepEqual((await b.boot().device.readSafety()).adaptiveLedger,fixture);
 }finally{await server.close();}
});
test("actual native backup adapter retains all training records; excludes device-only state and credentials; restore is atomic",async()=>{
 const server=createLocalAccounts({encryptionKey:randomBytes(32)}),endpoint=await server.start();
 try {
  const api=createAccountAPI({endpoint,allowLoopback:true});
  assert.throws(()=>createAccountAPI({endpoint}),/HTTPS/);
  const pa=phone(initial),a=pa.boot(),ac=createAccountSync({api,...a});
  const raw=await a.device.snapshot();assert.deepEqual(Object.keys(raw).sort(),Object.keys(BACKUP_FIELDS).sort());
  assert.ok(!JSON.stringify(raw).includes("navigation")&&!JSON.stringify(raw).includes("private"));
  await ac.register("native@example.invalid","synthetic long password",30);
  await ac.enableBackup(true);const token=(await a.vault.read()).token;
  assert.ok(!JSON.stringify(pa.disk()).includes(token));
  const b=phone({...initial,"o8s-log":encode({a:{sets:[{w:"50",r:"3",ok:true}]}})}),bb=b.boot(),bc=createAccountSync({api,...bb});
  await bc.signIn("native@example.invalid","synthetic long password");
  await bb.device.snapshot();
  const before=b.disk();b.fail();
  await assert.rejects(bc.restoreRemote({revision:1,confirmed:true}),/forced native/);assert.deepEqual(b.disk(),before);
  assert.equal((await bc.restoreRemote({revision:1,confirmed:true})).status,"restored");
  const reopened=b.boot();
  assert.deepEqual(await reopened.device.snapshot(),raw);
  assert.equal((await reopened.device.readSafety()).log.a.sets[0].w,"50");
  assert.equal(await reopened.storage.get("o8s-native-timer"),null);
  assert.equal(await reopened.storage.get("o8s-view"),null);
  assert.equal((await reopened.device.readMeta()).enabled,false);
  await bc.signOut();await assert.rejects(bc.eraseLocal({confirmed:false}),/Explicit/);
  await bc.eraseLocal({confirmed:true});assert.deepEqual(b.disk(),{});
  assert.equal((await api.getBackup(token)).revision,1); // local deletion did not delete the account
 }finally{await server.close();}
});

test('authenticated coach selection applies the exact complete plan to the actual native store, shares only completed summary and retains history when adult status is cleared',async()=>{
 const {createAdaptiveAthleteStore}=await import('../src/adaptive-storage.js');
 const {adaptivePlanIdentity}=await import('../src/adaptive-plan-identity.js');
 const {logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession}=await import('../src/adaptive-records.js');
 const today='2026-12-31',now=()=>Date.parse(today+'T12:00:00Z'),service=createLocalAccounts({encryptionKey:randomBytes(32),now}),endpoint=await service.start();
 try{
  const api=createAccountAPI({endpoint,allowLoopback:true});
  const cp=phone(initial),ca=cp.boot(),coach=createAccountSync({api,...ca,now,localToday:()=>today});
  const userInitial={...initial,'o8s-settings':encode({start:'2026-12-28',athleteProfile:{age:30,experience:'some'},season:{booked:false},welcome:false})};
  const ap=phone(userInitial),aa=ap.boot(),adaptiveStore=createAdaptiveAthleteStore(aa.storage),athlete=createAccountSync({api,...aa,adaptiveStore,now,localToday:()=>today});
  await coach.register('native-coach@example.invalid','synthetic long password',30);const user=(await athlete.register('native-athlete@example.invalid','synthetic long password',30)).account;
  const team=await coach.coachCreateTeam('Fictional team'),invite=await coach.coachInvite({team:team.id,athlete:user.id});
  await athlete.coachAccept({invitation:invite.token,consent:true});
  const assignment=await coach.coachAssign({team:team.id,athlete:user.id,planRef:'plan-C-v1',effective:'2026-12-28'});
  await athlete.coachAcceptAssignment(assignment.id);
  const request={assignment:assignment.id,effective:today,confirmed:true};
  await assert.rejects(athlete.coachApplyAssignmentLocal(request),/Select this assignment/);
  await athlete.coachActivateAssignment(request);
  await assert.rejects(athlete.coachApplyAssignmentLocal({...request,confirmed:false}),/Explicit/);
  assert.deepEqual(await athlete.coachApplyAssignmentLocal(request),{status:'local-programme-saved',assignment:assignment.id,effective:today});
  const saved=await adaptiveStore.read(),p=saved.ledger.plans[0],s=p.weeks[0].sessions.find(x=>x.date===today);
  assert.equal(p.id,'athlete-local');assert.equal(p.coachSource.assignment,assignment.id);assert.equal(p.activeFrom,today);assert.equal(p.effective,'2026-12-28');
  assert.equal(ap.disk()['o8s-log'],userInitial['o8s-log']);assert.equal((await athlete.checkRemote()).revision,0);
  const snapshot=await aa.device.snapshot();assert.equal(snapshot.adaptiveLedger.ledger.plans[0].coachSource.manifestSha256,p.coachSource.manifestSha256);
  const tampered=structuredClone(snapshot);tampered.adaptiveLedger.ledger.plans[0].weeks[1].sessions[0].blocks[0].effort.min=0;const priorDisk=ap.disk();await assert.rejects(aa.device.restoreAtomically(tampered,await aa.device.readMeta(),snapshot),/digest/);assert.deepEqual(ap.disk(),priorDisk);
  // Synthetic actual record from the immutable prescribed body. Real app
  // entry/clearance is separately exercised by the native App candidate tests.
  let ledger={...saved.ledger,sessions:{[s.id]:{id:s.id,date:s.date,plan:adaptivePlanIdentity(p),readiness:'G',dose:{...s,actualDose:'normal'},sets:{},blocks:{},status:'started'}}};
  for(const b of s.blocks){if(b.sets){for(let i=0;i<b.sets;i++)ledger=logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:20,reps:b.reps?.[0]??null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else ledger=logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:b.minutes*60,completed:true});}
  ledger=completeAdaptiveSession(ledger,s.id);await adaptiveStore.save(ledger,saved);
  await assert.rejects(athlete.coachShareLocalCompletion({assignmentId:assignment.id,sessionId:s.id,confirmed:false}),/Explicit/);
  assert.deepEqual(await athlete.coachShareLocalCompletion({assignmentId:assignment.id,sessionId:s.id,confirmed:true}),{saved:true});
  const roster=await coach.coachRoster(team.id);assert.deepEqual(roster.members[0].completion,[{assignment:assignment.id,session:'plan-C-v1-'+today,day:today,completed:true}]);
  const week={team:team.id,athlete:user.id,week:'2026-12-28'};
  assert.deepEqual((await coach.coachPerformanceWeek(week)).entries,[]);
  await assert.rejects(athlete.coachShareLocalPerformance({assignmentId:assignment.id,sessionId:s.id,scope:'counts',confirmed:false}),/Explicit/);
  assert.deepEqual(await athlete.coachShareLocalPerformance({assignmentId:assignment.id,sessionId:s.id,scope:'counts',confirmed:true}),{saved:true,scope:'counts'});
  let shared=(await coach.coachPerformanceWeek(week)).entries;assert.equal(shared.length,1);assert.equal(shared[0].scope,'counts');assert.equal('results' in shared[0].summary,false);
  assert.equal(shared[0].summary.setsDone,shared[0].summary.setsPlanned);
  assert.deepEqual(await athlete.coachShareLocalPerformance({assignmentId:assignment.id,sessionId:s.id,scope:'exercise-results',confirmed:true}),{saved:true,scope:'exercise-results'});
  shared=(await coach.coachPerformanceWeek(week)).entries;assert.equal(shared.length,1);assert.ok(shared[0].summary.results.some(x=>x.maxKg===20));
  for(const key of ['readiness','rir','weight','stopReason','healthKit','privateNote','food'])assert.equal(JSON.stringify(shared).includes('"'+key+'"'),false);
  await assert.rejects(athlete.coachPerformanceWeek(week),/Team unavailable/);
  assert.deepEqual(await athlete.coachRemoveLocalPerformance({assignmentId:assignment.id,sessionId:s.id,confirmed:true}),{revoked:true});
  assert.deepEqual((await coach.coachPerformanceWeek(week)).entries,[]);
  assert.deepEqual((await adaptiveStore.read()).ledger.sessions,ledger.sessions);
  await athlete.coachShareLocalPerformance({assignmentId:assignment.id,sessionId:s.id,scope:'exercise-results',confirmed:true});

  assert.equal(JSON.stringify(roster).includes('manifestSha256'),false);assert.equal((await athlete.checkRemote()).revision,0);
  assert.equal((await athlete.enableBackup(true)).status,'backed-up');
  const onServer=await athlete.checkRemote();assert.equal(onServer.revision,1);
  const otherPhone=phone(userInitial),other=otherPhone.boot(),otherStore=createAdaptiveAthleteStore(other.storage),otherController=createAccountSync({api,...other,adaptiveStore:otherStore,now,localToday:()=>today});
  await otherController.signIn('native-athlete@example.invalid','synthetic long password');
  assert.equal((await otherController.restoreRemote({revision:1,confirmed:true})).status,'restored');assert.deepEqual((await otherStore.read()).ledger,ledger);
  assert.deepEqual(await athlete.confirmAge({age:null,confirmed:true}),{age:null,adult:false});
  const stopped=(await adaptiveStore.read()).ledger;assert.equal(stopped.plans[0].coachEndedFrom,today);assert.deepEqual(stopped.sessions,ledger.sessions);
  assert.equal((await coach.coachRoster(team.id)).members.length,0);await assert.rejects(coach.coachPerformanceWeek(week),/Membership unavailable/);assert.equal(service.db.prepare('SELECT count(*) AS n FROM coach_performance_shares').get().n,0);await assert.rejects(athlete.coachShareLocalCompletion({assignmentId:assignment.id,sessionId:s.id,confirmed:true}),/No complete/);
  assert.equal(ap.disk()['o8s-log'],userInitial['o8s-log']);
  assert.equal((await otherController.coachRefreshLocalAssignments()).status,'local-calendar-updated');const otherEnded=(await otherStore.read()).ledger;assert.equal(otherEnded.plans[0].coachEndedFrom,today);assert.deepEqual(otherEnded.sessions,ledger.sessions);
 }finally{await service.close();}
});
