import {test} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {createLocalAccounts} from "./service.mjs";
import {createAccountAPI} from "../src/account-api.js";
import {createAccountSync} from "../src/account-sync.js";
const copy=x=>x==null?x:structuredClone(x);
const sample=n=>({st:{start:"2026-12-21",colours:"fighter"},done:{},log:{a:{sets:[{w:String(n),r:"5",ok:true}]}},notes:{memo:"synthetic test"},photos:{}});
const password="a synthetic password for test";
function local(initial){
 let records=copy(initial),metadata=null,secureSession=null,safety=null,failRestore=false;
 return {device:{snapshot:async()=>copy(records),readMeta:async()=>copy(metadata),writeMeta:async(m)=>{metadata=copy(m)},restoreAtomically:async(next,m,previous)=>{if(failRestore)throw Error("interrupted restore");records=copy(next);metadata=copy(m);safety=copy(previous)}},
 vault:{read:async()=>copy(secureSession),write:async(s)=>{secureSession=copy(s)},clear:async()=>{secureSession=null}},
 edit:n=>{records=sample(n)},snapshot:()=>copy(records),meta:()=>copy(metadata),safety:()=>copy(safety),failRestore:()=>{failRestore=true}};
}
test("sync controller with real authenticated local service: consent, offline edits, conflict and rollback",async()=>{
 const service=createLocalAccounts({encryptionKey:randomBytes(32)}),base=await service.start();
 try{
  const api=createAccountAPI({endpoint:base,allowLoopback:true});
  const a=local(sample(100)),ac=createAccountSync({api,...a});
  await ac.register("athlete@example.invalid",password,30);
  const initial=await ac.checkRemote();assert.equal(initial.revision,0);
  await assert.rejects(ac.enableBackup(false),/consent/);
  assert.equal((await ac.enableBackup(true)).status,"backed-up");
  assert.equal(a.meta().revision,1);
  const b=local(sample(50)),bc=createAccountSync({api,...b});
  await bc.signIn("athlete@example.invalid",password);
  assert.equal((await bc.enableBackup(true)).status,"conflict");
  assert.equal(b.snapshot().log.a.sets[0].w,"50");
  await assert.rejects(bc.restoreRemote({revision:1,confirmed:false}),/Explicit/);
  assert.equal((await bc.restoreRemote({revision:1,confirmed:true})).status,"restored");
  assert.equal(b.snapshot().log.a.sets[0].w,"100");assert.equal(b.safety().log.a.sets[0].w,"50");
  await bc.enableBackup(true);
  a.edit(110);await ac.syncNow();assert.equal(a.meta().revision,2);
  b.edit(120);assert.equal((await bc.syncNow()).status,"conflict");
  assert.equal(b.snapshot().log.a.sets[0].w,"120");
  const remote=await bc.checkRemote();assert.equal(remote.revision,2);
  assert.equal((await bc.keepLocal({revision:2,confirmed:true})).status,"backed-up");
  assert.equal(b.meta().revision,3);
  const before=a.snapshot();a.failRestore();
  await assert.rejects(ac.restoreRemote({revision:3,confirmed:true}),/interrupted/);
  assert.deepEqual(a.snapshot(),before);
  const unrelated=local(sample(99)),uc=createAccountSync({api,...unrelated});
  await uc.register("other@example.invalid",password,30);
  await bc.signOut();
  await assert.rejects(bc.signIn("other@example.invalid",password),/different athlete/);
  assert.equal(b.snapshot().log.a.sets[0].w,"120");
  assert.equal((await uc.checkRemote()).revision,0);
 }finally{await service.close();}
});
test("offline change and lost response recover with persisted operation, then upload later edit",async()=>{
 const service=createLocalAccounts({encryptionKey:randomBytes(32)}),base=await service.start();
 try{
  const api=createAccountAPI({endpoint:base,allowLoopback:true});
  let fail="none";
  const unstable={...api,putBackup:async(...args)=>{
    if(fail==="offline")throw Error("offline");
    const r=await api.putBackup(...args);
    if(fail==="lost"){fail="none";throw Error("response lost")}
    return r;
  }};
  const d=local(sample(100)),c=createAccountSync({api:unstable,...d});
  await c.register("retry@example.invalid",password,30);
  fail="offline";assert.equal((await c.enableBackup(true)).status,"pending");
  const op=d.meta().pending.operationId;d.edit(110);
  assert.equal(d.snapshot().log.a.sets[0].w,"110");
  fail="lost";assert.equal((await c.syncNow()).status,"pending");assert.equal(d.meta().pending.operationId,op);
  const restarted=createAccountSync({api:unstable,...d});
  assert.equal((await restarted.syncNow()).status,"backed-up");assert.equal(d.meta().revision,2);assert.equal(d.meta().pending,null);
  assert.equal((await api.getBackup((await d.vault.read()).token)).snapshot.log.a.sets[0].w,"110");
  assert.equal((await restarted.deleteAccount({password,confirmed:true})).status,"deleted");
  assert.equal(await d.vault.read(),null);assert.equal(d.snapshot().log.a.sets[0].w,"110");
 }finally{await service.close();}
});

test("coach client uses existing authenticated device identity without sharing its backup or replacing athlete records",async()=>{
 const service=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>Date.parse('2026-12-28T21:00:00Z')}),base=await service.start();
 try{
  const api=createAccountAPI({endpoint:base,allowLoopback:true});const a=local(sample(100)),b=local(sample(55)),coach=createAccountSync({api,...a}),athlete=createAccountSync({api,...b});
  const c=await coach.register('dual-role@example.invalid',password,30);const f=await athlete.register('linked-athlete@example.invalid',password,30);await athlete.enableBackup(true);
  const team=await coach.coachCreateTeam('Fictional Team');const invite=await coach.coachInvite({team:team.id,athlete:f.account.id});
  await assert.rejects(athlete.coachAccept({invitation:invite.token,consent:false}),/consent/);await athlete.coachAccept({invitation:invite.token,consent:true});
  const {members}=await coach.coachRoster(team.id);assert.equal(members[0].athlete,f.account.id);assert.equal(JSON.stringify(members).includes('synthetic test'),false);assert.deepEqual(Object.keys(members[0]).sort(),['assignments','athlete','completion','granted']);
  const catalogue=await coach.coachPlans();assert.equal(catalogue.plans[0].ref,'plan-A-v1');
  const assignment=await coach.coachAssign({team:team.id,athlete:f.account.id,planRef:'plan-A-v1',effective:'2026-12-28'});await athlete.coachAcceptAssignment(assignment.id);await athlete.coachActivateAssignment({assignment:assignment.id,effective:'2026-12-28',confirmed:true});assert.equal((await athlete.coachAssignments()).assignments[0].planRef,'plan-A-v1');assert.equal(a.snapshot().log.a.sets[0].w,'100');assert.equal(b.snapshot().log.a.sets[0].w,'55');assert.equal((await coach.checkRemote()).revision,0);assert.equal((await athlete.checkRemote()).revision,1);
  const granted=(await athlete.coachAssignments()).assignments[0],session=granted.plan.sessions[0];const record={id:session.id,date:session.date,plan:{id:'plan-A',version:1,effective:granted.effective},status:'completed',dose:{...session,actualDose:'normal'},sets:{},blocks:{},privateNote:'never send this',readiness:'private'};
  for(const block of session.blocks){if(block.sets)for(let i=0;i<block.sets;i++)record.sets[block.id+':'+i]={exerciseId:block.id,index:i,completed:true,weight:55,reps:block.reps?.[0]??null,seconds:block.holdSeconds??null,distanceM:block.distanceM??null,rir:3};else record.blocks[block.id]={seconds:block.minutes*60,completed:true};}
  await assert.rejects(athlete.coachShareCompletion({assignmentId:assignment.id,record,confirmed:false}),/Confirm/);
  await assert.rejects(athlete.coachShareCompletion({assignmentId:assignment.id,record:{...record,status:'stopped'},confirmed:true}),/No complete/);
  await assert.rejects(coach.coachShareCompletion({assignmentId:assignment.id,record,confirmed:true}),/No complete/);
  assert.deepEqual(await athlete.coachShareCompletion({assignmentId:assignment.id,record,confirmed:true}),{saved:true});
  const completion=(await coach.coachRoster(team.id)).members[0].completion;assert.deepEqual(completion,[{assignment:assignment.id,session:session.id,day:session.date,completed:true}]);
  await athlete.coachRevoke({team:team.id,athlete:f.account.id});assert.equal((await coach.coachRoster(team.id)).members.length,0);assert.equal((await athlete.coachAssignments()).assignments.length,0);await assert.rejects(athlete.coachShareCompletion({assignmentId:assignment.id,record,confirmed:true}),/No complete/);assert.equal((await athlete.checkRemote()).revision,1);
  await athlete.signOut();await assert.rejects(athlete.coachTeams(),/Sign in again/);assert.equal(b.snapshot().log.a.sets[0].w,'55');assert.equal(c.account.id,(await coach.status()).account.id);
 }finally{await service.close();}
});
