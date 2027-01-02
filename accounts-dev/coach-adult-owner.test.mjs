// Development only. Every request uses the actual loopback HTTP service,
// distinct synthetic tokens, no deployment or personal records.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {harness} from './coach-test-harness.mjs';

test('under-18, missing or expired adult confirmation cannot own coaching access, even with a valid sign-in',async()=>{
 const h=await harness();
 try{
  const minor=await h.account('minor-coach',17),unknown=await h.account('unknown-coach',null),adult=await h.account('adult-coach',30),athlete=await h.account('adult-athlete',30);
  for(const a of [minor,unknown]){
   assert.equal((await h.end(a,'team',{name:'Synthetic team'})).status,403);
   assert.deepEqual((await h.get(a,'teams')).body.coaching,[]);
  }
  const team=await h.team(adult,'Adult team');
  assert.equal((await h.end(minor,'roster',{team})).status,403);
  // Create an invitation just before the annual age confirmation expires;
  // the still-current 24-hour token cannot be accepted after coach expiry.
  h.advance(364*86400000+23*3600000);
  await h.signIn(adult);const inv=await h.invite(adult,team,athlete);assert.equal(inv.status,200);
  h.advance(2*3600000);
  await h.signIn(athlete);
  assert.equal((await h.req('/v1/age-confirmation',athlete.token,{age:30,confirmed:true})).status,200);
  assert.equal((await h.end(adult,'roster',{team})).status,403);
  assert.equal((await h.end(adult,'invite',{team,athlete:athlete.id})).status,403);
  assert.deepEqual((await h.get(adult,'teams')).body.coaching,[]);
  assert.equal((await h.end(athlete,'accept',{token:inv.body.token,consent:true})).status,404);
 }finally{await h.app.close();}
});

test('clearing a coach adult confirmation revokes owned relationships atomically, retains exact athlete plan, and survives restart and reconfirmation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'fighter-coach-age-')),dbPath=join(dir,'synthetic.sqlite'),encryptionKey=randomBytes(32);
 let h=await harness('2026-12-28T06:00:00Z',{dbPath,encryptionKey}),closed=false;
 try{
  const coach=await h.account('clear-coach'),athlete=await h.account('clear-athlete'),waiting=await h.account('clear-waiting'),rival=await h.account('clear-rival');
  const team=await h.team(coach,'Synthetic team'),other=await h.team(rival,'Other team');
  await h.join(coach,team,athlete);await h.join(rival,other,waiting);
  const accepted=await h.accepted(coach,team,athlete);
  const pending=await h.invite(coach,team,waiting);assert.equal(pending.status,200);
  assert.equal((await h.end(coach,'roster',{team})).body.members.length,1);
  // A real account age write uses the service transaction, not the domain directly.
  assert.equal((await h.req('/v1/age-confirmation',coach.token,{age:null,confirmed:true})).status,200);
  assert.equal((await h.end(coach,'roster',{team})).status,403);
  assert.deepEqual((await h.get(athlete,'assignments')).body.assignments,[]);
  const kept=(await h.end(athlete,'retained-mine',{})).body.plans;
  assert.equal(kept.length,1);assert.equal(kept[0].reason,'link-ended');assert.equal(kept[0].coachAccess,'none');
  assert.deepEqual((await h.end(athlete,'retained-plan',{id:kept[0].id})).body.plan,accepted.plan);
  assert.equal((await h.end(waiting,'accept',{token:pending.body.token,consent:true})).status,404);
  assert.equal((await h.end(rival,'roster',{team:other})).body.members.length,1);
  const at=new Date(h.now()).toISOString();await h.app.close();closed=true;
  h=await harness(at,{dbPath,encryptionKey});closed=false;
  await h.signIn(coach);await h.signIn(athlete);await h.signIn(waiting);
  assert.equal((await h.req('/v1/age-confirmation',coach.token,{age:30,confirmed:true})).status,200);
  assert.deepEqual((await h.end(coach,'roster',{team})).body.members,[]);
  assert.equal((await h.end(coach,'retained-plan',{id:kept[0].id})).status,404);
  assert.equal((await h.end(waiting,'accept',{token:pending.body.token,consent:true})).status,404);
  assert.deepEqual((await h.end(athlete,'retained-plan',{id:kept[0].id})).body.plan,accepted.plan);
  await h.join(coach,team,athlete); // only a fresh explicit invitation grants a new relationship
  assert.deepEqual((await h.end(coach,'roster',{team})).body.members[0].assignments,[]);
  assert.deepEqual((await h.get(athlete,'assignments')).body.assignments,[]);
  assert.deepEqual((await h.end(athlete,'retained-plan',{id:kept[0].id})).body.plan,accepted.plan);
 }finally{if(!closed)await h.app.close();rmSync(dir,{recursive:true,force:true});}
});
