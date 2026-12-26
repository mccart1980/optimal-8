import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('synthetic coach: invited athlete grants narrowly scoped access, accepts assignment, shares completion, revokes; other accounts isolated',async()=>{
 let time=Date.parse('2026-12-26T21:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time});const base=await app.start();
 async function req(path,token,body,method=body?'POST':'GET'){const r=await fetch(base+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};}
 async function account(name){const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password'});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};}
 const coach=await account('coach'),athlete=await account('one'),other=await account('two'),rival=await account('rival');const end=(actor,path,b)=>req('/v1/coach/'+path,actor.token,b);
 try{
 const team=(await end(coach,'team',{name:'Synthetic team'})).body.id;const another=(await end(rival,'team',{name:'Other team'})).body.id;
 assert.equal((await end(rival,'roster',{team})).status,404);assert.equal((await end(coach,'roster',{team:another})).status,404);
 const invite=await end(coach,'invite',{team,athlete:athlete.id});assert.equal(invite.status,200);const token=invite.body.token;
 assert.equal((await end(other,'accept',{token,consent:true})).status,404);assert.equal((await end(athlete,'accept',{token,consent:false})).status,400);assert.equal((await end(athlete,'accept',{token,consent:true})).status,200);assert.equal((await end(athlete,'accept',{token,consent:true})).status,404);
 assert.deepEqual((await end(coach,'teams')).body.coaching.map(x=>x.id),[team]);assert.deepEqual((await end(athlete,'teams')).body.athlete.map(x=>x.id),[team]);assert.deepEqual((await end(other,'teams')).body.athlete,[]);
 const roster=await end(coach,'roster',{team});assert.deepEqual(roster.body.members.map(x=>x.athlete),[athlete.id]);assert.equal((await end(coach,'assign',{team,athlete:other.id,planRef:'plan-A-v1',effective:'2026-12-28'})).status,404);
 assert.deepEqual((await end(coach,'plans')).body.plans.map(p=>p.ref),['plan-A-v1','plan-B-v1']);
 assert.equal((await end(coach,'assign',{team,athlete:athlete.id,planRef:'invented-v1',effective:'2026-12-28'})).status,400);
 assert.equal((await end(coach,'assign',{team,athlete:athlete.id,planRef:'plan-A-v1',effective:'2026-12-29'})).status,400);
 const assigned=await end(coach,'assign',{team,athlete:athlete.id,planRef:'plan-A-v1',effective:'2026-12-28'});assert.equal(assigned.status,200);const assignment=assigned.body.id;
 assert.equal((await end(athlete,'assignments')).body.assignments[0].plan.sessions.length,24);
 assert.equal((await end(coach,'accept-assignment',{assignment,accept:true})).status,404);assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,409);
 assert.equal((await end(athlete,'accept-assignment',{assignment,accept:true})).status,200);assert.equal((await end(other,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,404);
 assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true,healthkit:77})).status,400);
 assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,400);
 time=Date.parse('2026-12-28T21:00:00Z');
 assert.equal((await end(athlete,'completion',{assignment,session:'invented',day:'2026-12-28',completed:true})).status,400);
 assert.equal((await end(athlete,'completion',{assignment,session:'plan-B-v1-2026-12-29',day:'2026-12-29',completed:true})).status,400);
 assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,200);
 const view=await end(coach,'roster',{team});assert.equal(view.body.members[0].completion[0].completed,true);assert.equal(view.body.members[0].assignments[0].planRef,'plan-A-v1');assert.equal((await end(other,'assignments')).body.assignments.length,0);assert.equal((await end(coach,'assignments')).body.assignments.length,0);
 const inv2=await end(coach,'invite',{team,athlete:other.id});assert.equal((await end(other,'accept',{token:inv2.body.token,consent:true})).status,200);const a2=await end(coach,'assign',{team,athlete:other.id,planRef:'plan-B-v1',effective:'2026-12-28'});assert.equal(a2.status,200);assert.equal((await end(other,'accept-assignment',{assignment:a2.body.id,accept:true})).status,200);const mult=(await end(coach,'roster',{team})).body.members;assert.equal(mult.length,2);assert.equal(mult.find(m=>m.athlete===other.id).assignments[0].planRef,'plan-B-v1');assert.equal(mult.find(m=>m.athlete===athlete.id).assignments[0].planRef,'plan-A-v1');
 assert.equal((await end(athlete,'revoke',{team,athlete:athlete.id})).status,200);assert.deepEqual((await end(athlete,'teams')).body.athlete,[]);assert.deepEqual((await end(coach,'roster',{team})).body.members.map(m=>m.athlete),[other.id]);assert.deepEqual((await end(athlete,'assignments')).body.assignments,[]);assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,404);
 const exp=await end(coach,'invite',{team,athlete:athlete.id});time+=25*60*60*1000;assert.equal((await end(athlete,'accept',{token:exp.body.token,consent:true})).status,404);
 assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_completions').get().n,0);assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_assignment_plans').get().n,1);
 }finally{await app.close();}
});
