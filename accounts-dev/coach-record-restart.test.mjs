// Kept programme records across a service restart, on a database file.
// Found in cross-audit: an altered record was refused while the service ran
// and then accepted after a restart, because start-up signed anything that
// looked like an older record. Nothing is signed at start-up any more.
// Synthetic accounts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {harness} from './coach-test-harness.mjs';
import {SIGNATURE_TAG,LEGACY_UPGRADE,createCoachRetention} from './coach-retention.mjs';

const sha=v=>createHash('sha256').update(v).digest('hex');
const later=h=>new Date(h.now()+120000).toISOString();
// One athlete with one kept programme whose coaching link has ended, in a database on disk.
const world=async(name)=>{
 const dir=mkdtempSync(join(tmpdir(),'coach-restart-')),dbPath=join(dir,'accounts.sqlite'),encryptionKey=randomBytes(32);
 let h=await harness(undefined,{dbPath,encryptionKey});
 const coach=await h.account(name+'-coach'),athlete=await h.account(name+'-athlete'),team=await h.team(coach,'Restart Team');
 await h.join(coach,team,athlete);await h.accepted(coach,team,athlete);
 assert.equal((await h.end(athlete,'revoke',{team,athlete:athlete.id})).status,200);
 const mine=async()=>(await h.end(athlete,'retained-mine',{})).body.plans;
 const restart=async(options={})=>{const at=later(h);await h.app.close();h=await harness(at,{dbPath,encryptionKey,...options});await h.signIn(athlete);return h;};
 // Edit the database file directly while the service is stopped, as someone with file access could.
 const offline=async(edit,options={})=>{const at=later(h);await h.app.close();const db=new DatabaseSync(dbPath);try{edit(db,db.prepare('SELECT * FROM athlete_retained_plans WHERE athlete=?').get(athlete.id));}finally{db.close();}h=await harness(at,{dbPath,encryptionKey,...options});await h.signIn(athlete);return h;};
 return {athlete,mine,restart,offline,current:()=>h,close:async()=>{await h.app.close();rmSync(dir,{recursive:true,force:true});}};
};
const renamed=row=>{const plan=JSON.parse(row.plan_json);plan.title='Quietly renamed';return JSON.stringify(plan);};
const refusedEverywhere=async w=>{
 const [plan]=await w.mine();
 assert.equal(plan.integrity,'failed');assert.equal(plan.title,undefined);
 const h=w.current();
 assert.equal((await h.end(w.athlete,'retained-plan',{id:plan.id})).status,409);
 assert.equal((await h.end(w.athlete,'retained-continue',{id:plan.id,from:h.today(),confirm:true})).status,409);
};

test('a genuine kept record still verifies after any number of restarts, and its signature is never rewritten',async()=>{
 const w=await world('genuine');
 try{
  const [before]=await w.mine();assert.equal(before.integrity,'verified');
  const stored=()=>w.current().app.db.prepare('SELECT record_digest FROM athlete_retained_plans').get().record_digest,first=stored();
  assert.ok(first.startsWith(SIGNATURE_TAG));
  for(let i=0;i<3;i++){await w.restart();const [again]=await w.mine();assert.equal(again.integrity,'verified');assert.equal(again.title,before.title);assert.equal(stored(),first);}
  assert.deepEqual(w.current().app.keptRecordUpgrade,{asked:false,ran:false,reason:'not-asked',signed:0,refused:0});
 }finally{await w.close();}
});

for(const [label,digest] of [
 ['its old signature left in place',row=>row.record_digest],
 ['a plain checksum of the new text written beside it',(row,text)=>sha(text)],
 ['its signature removed',()=>null],
 ['an empty signature',()=>''],
 ['a made-up signature in the current form',()=>SIGNATURE_TAG+'0'.repeat(64)]
])test('an altered kept record with '+label+' is refused before a restart, after a restart and after a second restart',async()=>{
 const w=await world('alter');
 try{
  // Altered while the service is running: refused at once.
  const db=w.current().app.db,row=db.prepare('SELECT * FROM athlete_retained_plans').get(),text=renamed(row),forged=digest(row,text);
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(text,forged,row.id);
  await refusedEverywhere(w);
  // The defect: this used to come back as "verified" here.
  await w.restart();await refusedEverywhere(w);
  await w.restart();await refusedEverywhere(w);
  // Start-up changed nothing in the stored record.
  const after=w.current().app.db.prepare('SELECT plan_json,record_digest FROM athlete_retained_plans').get();
  assert.equal(after.plan_json,text);assert.equal(after.record_digest,forged);
  // The athlete can still delete the damaged copy.
  const [plan]=await w.mine();assert.equal((await w.current().end(w.athlete,'retained-delete',{id:plan.id,confirm:true})).status,200);
 }finally{await w.close();}
});

test('a record altered while the service was stopped is refused when it starts again',async()=>{
 const w=await world('offline');
 try{
  await w.offline((db,row)=>{const text=renamed(row);db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(text,sha(text),row.id);});
  await refusedEverywhere(w);
  await w.restart();await refusedEverywhere(w);
 }finally{await w.close();}
});

test('a missing kept record is not quietly recreated from the live programme at start-up',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'coach-restart-')),dbPath=join(dir,'accounts.sqlite'),encryptionKey=randomBytes(32);
 let h=await harness(undefined,{dbPath,encryptionKey});
 try{
  const coach=await h.account('live-coach'),athlete=await h.account('live-athlete'),team=await h.team(coach,'Live Team');
  await h.join(coach,team,athlete);await h.accepted(coach,team,athlete);
  // Still on the team. Someone deletes the kept copy and edits the live programme text.
  const at=later(h);await h.app.close();
  const db=new DatabaseSync(dbPath);
  const live=db.prepare('SELECT assignment,plan_json FROM coach_assignment_plans').get(),plan=JSON.parse(live.plan_json);plan.title='Quietly renamed';
  db.prepare('UPDATE coach_assignment_plans SET plan_json=? WHERE assignment=?').run(JSON.stringify(plan),live.assignment);
  db.prepare('DELETE FROM athlete_retained_plans').run();db.close();
  h=await harness(at,{dbPath,encryptionKey});
  const kept=()=>h.app.db.prepare('SELECT COUNT(*) n FROM athlete_retained_plans').get().n;
  assert.equal(kept(),0);
  // The explicit upgrade would copy it, but only for the exact records the operator fingerprinted. A wrong fingerprint copies nothing.
  assert.equal(h.app.legacyKeptRecords().count,1);
  const next=later(h);await h.app.close();h=await harness(next,{dbPath,encryptionKey,upgradeLegacyKeptRecords:'0'.repeat(64)});
  assert.deepEqual(h.app.keptRecordUpgrade,{asked:true,ran:false,reason:'records-do-not-match-the-fingerprint',signed:0,refused:0});assert.equal(kept(),0);
 }finally{await h.app.close();rmSync(dir,{recursive:true,force:true});}
});

test('starting with a different key makes every kept record fail closed, and signs nothing',async()=>{
 const w=await world('otherkey');
 try{
  const before=w.current().app.db.prepare('SELECT record_digest FROM athlete_retained_plans').get().record_digest;
  await w.restart({encryptionKey:randomBytes(32)}).catch(()=>null);
  const [plan]=await w.mine();assert.equal(plan.integrity,'failed');assert.equal(plan.title,undefined);
  const db=w.current().app.db;assert.equal(db.prepare('SELECT record_digest FROM athlete_retained_plans').get().record_digest,before);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM coach_record_upgrades').get().n,0);
 }finally{await w.close();}
});

// A record in the form an older build stored: a plain checksum, or none.
const asLegacy=(db,row,form)=>db.prepare('UPDATE athlete_retained_plans SET record_digest=? WHERE id=?').run(form==='none'?null:sha(row.plan_json),row.id);

test('records from before signing stay refused until the explicit one-off upgrade; the upgrade signs them once and can never run again',async()=>{
 const w=await world('legacy');
 try{
  // An older database: the genuine record carries only a plain checksum.
  await w.offline((db,row)=>asLegacy(db,row,'plain'));
  // Ordinary start: nothing is signed, the record is refused, and it stays that way.
  await refusedEverywhere(w);await w.restart();await refusedEverywhere(w);
  assert.equal(w.current().app.keptRecordUpgrade.ran,false);
  // Asking without the fingerprint of the records does nothing.
  await w.restart({upgradeLegacyKeptRecords:true});
  assert.deepEqual(w.current().app.keptRecordUpgrade,{asked:true,ran:false,reason:'fingerprint-required',signed:0,refused:0});await refusedEverywhere(w);
  // The operator takes the fingerprint of the unsigned records from the copy they trust, and asks once.
  const trusted=w.current().app.legacyKeptRecords();assert.equal(trusted.count,1);assert.match(trusted.manifest,/^[0-9a-f]{64}$/);
  await w.restart({upgradeLegacyKeptRecords:trusted.manifest});
  assert.deepEqual(w.current().app.keptRecordUpgrade,{asked:true,ran:true,reason:'done',signed:1,refused:0});
  const [ok]=await w.mine();assert.equal(ok.integrity,'verified');assert.equal(ok.title,'Personalised coaching programme');
  const mark=w.current().app.db.prepare('SELECT * FROM coach_record_upgrades').get();assert.equal(mark.name,LEGACY_UPGRADE);assert.equal(mark.signed,1);
  // Ordinary restarts afterwards: still verified.
  await w.restart();assert.equal((await w.mine())[0].integrity,'verified');
  // Later someone alters the record, puts it back into the old form, and the upgrade is asked for again: refused.
  await w.offline((db,row)=>{const text=renamed(row);db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(text,sha(text),row.id);},{upgradeLegacyKeptRecords:trusted.manifest});
  assert.deepEqual(w.current().app.keptRecordUpgrade,{asked:true,ran:false,reason:'already-done',signed:0,refused:0});
  await refusedEverywhere(w);
  // Even with the record of the first upgrade deleted as well, the altered record no longer matches the fingerprint: nothing is signed.
  await w.offline(db=>db.prepare('DELETE FROM coach_record_upgrades').run(),{upgradeLegacyKeptRecords:trusted.manifest});
  assert.deepEqual(w.current().app.keptRecordUpgrade,{asked:true,ran:false,reason:'records-do-not-match-the-fingerprint',signed:0,refused:0});await refusedEverywhere(w);
  assert.equal(w.current().app.db.prepare('SELECT COUNT(*) n FROM coach_record_upgrades').get().n,0);
 }finally{await w.close();}
});

test('the upgrade refuses a database that already holds a signed record, a tampered upgrade record, and any record that fails its other checks',async()=>{
 // 1. Already running with signing: the upgrade does nothing, even though one record was put into the old form.
 const dir=mkdtempSync(join(tmpdir(),'coach-restart-')),dbPath=join(dir,'accounts.sqlite'),encryptionKey=randomBytes(32);
 let h=await harness(undefined,{dbPath,encryptionKey});
 try{
  const coach=await h.account('mix-coach'),a=await h.account('mix-a'),b=await h.account('mix-b'),team=await h.team(coach,'Mixed Team');
  await h.join(coach,team,a);await h.join(coach,team,b);await h.accepted(coach,team,a);await h.accepted(coach,team,b,{priority:'strength'});
  for(const x of [a,b])assert.equal((await h.end(x,'revoke',{team,athlete:x.id})).status,200);
  let at=later(h);await h.app.close();
  let db=new DatabaseSync(dbPath);const row=db.prepare('SELECT * FROM athlete_retained_plans WHERE athlete=?').get(a.id),text=renamed(row);
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(text,sha(text),row.id);db.close();
  // Whatever fingerprint is offered, a database that already holds a signed record is not a legacy database.
  h=await harness(at,{dbPath,encryptionKey});const offered=h.app.legacyKeptRecords().manifest;at=later(h);await h.app.close();
  h=await harness(at,{dbPath,encryptionKey,upgradeLegacyKeptRecords:offered});
  assert.deepEqual(h.app.keptRecordUpgrade,{asked:true,ran:false,reason:'database-already-holds-signed-records',signed:0,refused:0});
  await h.signIn(a);await h.signIn(b);
  assert.equal((await h.end(a,'retained-mine',{})).body.plans[0].integrity,'failed');
  assert.equal((await h.end(b,'retained-mine',{})).body.plans[0].integrity,'verified');
  // 2. Every record in the old form, one of them altered so its own manifest no longer matches: the genuine one is signed, the altered one is not.
  at=later(h);await h.app.close();db=new DatabaseSync(dbPath);
  for(const r of db.prepare('SELECT * FROM athlete_retained_plans').all()){
   if(r.athlete===a.id){const plan=JSON.parse(db.prepare('SELECT plan_json FROM athlete_retained_plans WHERE athlete=?').get(b.id).plan_json);plan.sessions[0].date='2031-01-06';const bad=JSON.stringify(plan);db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(bad,sha(bad),r.id);}
   else db.prepare('UPDATE athlete_retained_plans SET record_digest=? WHERE id=?').run(sha(r.plan_json),r.id);
  }
  db.close();
  // The operator fingerprints this state, so the upgrade runs; the record whose own checks fail is still not signed.
  h=await harness(at,{dbPath,encryptionKey});const both=h.app.legacyKeptRecords();assert.equal(both.count,2);at=later(h);await h.app.close();
  h=await harness(at,{dbPath,encryptionKey,upgradeLegacyKeptRecords:both.manifest});
  assert.deepEqual(h.app.keptRecordUpgrade,{asked:true,ran:true,reason:'done',signed:1,refused:1});
  await h.signIn(a);await h.signIn(b);
  assert.equal((await h.end(a,'retained-mine',{})).body.plans[0].integrity,'failed');
  assert.equal((await h.end(b,'retained-mine',{})).body.plans[0].integrity,'verified');
  // 3. The record of that upgrade is edited: a later request is refused outright.
  at=later(h);await h.app.close();db=new DatabaseSync(dbPath);db.prepare('UPDATE coach_record_upgrades SET signed=signed+5').run();db.close();
  h=await harness(at,{dbPath,encryptionKey,upgradeLegacyKeptRecords:both.manifest});
  assert.equal(h.app.keptRecordUpgrade.reason,'earlier-upgrade-record-altered');assert.equal(h.app.keptRecordUpgrade.ran,false);
 }finally{await h.app.close();rmSync(dir,{recursive:true,force:true});}
});

test('there is no unsigned mode: the record store refuses to start without a signing key',()=>{
 for(const recordKey of [null,undefined,'',Buffer.alloc(8),'a'.repeat(64)])assert.throws(()=>createCoachRetention({recordKey}),/signing key/);
});
