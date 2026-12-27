import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('synthetic coach: invited athlete grants narrowly scoped access, accepts assignment, shares completion, revokes; other accounts isolated',async()=>{
 let time=Date.parse('2026-12-26T21:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time});const base=await app.start();
 async function req(path,token,body,method=body?'POST':'GET'){const r=await fetch(base+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};}
 async function account(name){const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};}
 const coach=await account('coach'),athlete=await account('one'),other=await account('two'),rival=await account('rival');const end=(actor,path,b)=>req('/v1/coach/'+path,actor.token,b);
 try{
 const team=(await end(coach,'team',{name:'Synthetic team'})).body.id;const another=(await end(rival,'team',{name:'Other team'})).body.id;
 assert.equal((await end(rival,'roster',{team})).status,404);assert.equal((await end(coach,'roster',{team:another})).status,404);
 const invite=await end(coach,'invite',{team,athlete:athlete.id});assert.equal(invite.status,200);const token=invite.body.token;
 assert.equal((await end(other,'accept',{token,consent:true})).status,404);assert.equal((await end(athlete,'accept',{token,consent:false})).status,400);assert.equal((await end(athlete,'accept',{token,consent:true})).status,200);assert.equal((await end(athlete,'accept',{token,consent:true})).status,404);
 assert.deepEqual((await end(coach,'teams')).body.coaching.map(x=>x.id),[team]);assert.deepEqual((await end(athlete,'teams')).body.athlete.map(x=>x.id),[team]);assert.deepEqual((await end(other,'teams')).body.athlete,[]);
 const roster=await end(coach,'roster',{team});assert.deepEqual(roster.body.members.map(x=>x.athlete),[athlete.id]);assert.equal((await end(coach,'assign',{team,athlete:other.id,planRef:'plan-A-v1',effective:'2026-12-28'})).status,404);
 assert.deepEqual((await end(coach,'plans')).body.plans.map(p=>p.ref),['plan-A-v1','plan-B-v1','plan-C-v1','plan-D-v1']);
 assert.equal((await end(coach,'assign',{team,athlete:athlete.id,planRef:'invented-v1',effective:'2026-12-28'})).status,400);
 assert.equal((await end(coach,'assign',{team,athlete:athlete.id,planRef:'plan-A-v1',effective:'2026-12-29'})).status,400);
 const assigned=await end(coach,'assign',{team,athlete:athlete.id,planRef:'plan-A-v1',effective:'2026-12-28'});assert.equal(assigned.status,200);const assignment=assigned.body.id;
 assert.equal((await end(athlete,'assignments')).body.assignments[0].plan.sessions.length,24);
 assert.equal((await end(coach,'accept-assignment',{assignment,accept:true})).status,404);assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,409);
 assert.equal((await end(athlete,'accept-assignment',{assignment,accept:true})).status,200);assert.equal((await end(other,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,404);
 assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true,healthkit:77})).status,400);
 assert.equal((await end(athlete,'completion',{assignment,session:'plan-A-v1-2026-12-28',day:'2026-12-28',completed:true})).status,400);
 assert.equal((await end(athlete,'activate-assignment',{assignment,effective:'2026-12-28',confirm:true})).status,200);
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

test('athlete selects one dated plan across two coaches, cannot rewrite shared records, and revocation does not select the other plan',async()=>{
 let time=Date.parse('2026-12-27T12:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time});const base=await app.start();
 async function req(path,token,body){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};}
 async function account(name){const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};}
 const c1=await account('coach1'),c2=await account('coach2'),f=await account('fighter');const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{
  async function connect(coach,name,planRef){
   const team=(await end(coach,'team',{name})).body.id;
   const invitation=(await end(coach,'invite',{team,athlete:f.id})).body.token;
   assert.equal((await end(f,'accept',{token:invitation,consent:true})).status,200);
   const assignment=(await end(coach,'assign',{team,athlete:f.id,planRef,effective:'2026-12-28'})).body.id;
   assert.equal((await end(f,'accept-assignment',{assignment,accept:true})).status,200);return {team,assignment};
  }
  const a=await connect(c1,'Team A','plan-A-v1'),b=await connect(c2,'Team B','plan-B-v1');
  assert.equal((await end(c1,'alias',{team:a.team,alias:'not allowed',consent:true})).status,404);
  assert.equal((await end(f,'alias',{team:a.team,alias:'Southpaw',consent:false})).status,400);
  assert.equal((await end(f,'alias',{team:a.team,alias:'Southpaw',consent:true})).status,200);
  assert.equal((await end(c1,'roster',{team:a.team})).body.members[0].alias,'Southpaw');
  assert.equal((await end(c2,'roster',{team:b.team})).body.members[0].alias,undefined);
  assert.equal((await end(f,'alias',{team:a.team,alias:'',consent:true})).status,200);
  assert.equal((await end(c1,'roster',{team:a.team})).body.members[0].alias,undefined);
  const choose=(id,effective,confirm=true,actor=f)=>end(actor,'activate-assignment',{assignment:id,effective,confirm});
  assert.equal((await choose(a.assignment,'2026-12-28',true,c1)).status,404);
  assert.equal((await choose(a.assignment,'2026-12-28',false)).status,400);
  assert.equal((await choose(a.assignment,'2026-12-28')).status,200);
  time=Date.parse('2026-12-31T12:00:00Z');
  for(const x of [a,b])assert.equal((await end(f,'nutrition-consent',{team:x.team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}})).status,200);
  assert.equal((await end(f,'nutrition-day',{team:a.team,day:'2026-12-31'})).body.dayType,'training');
  assert.equal((await end(f,'nutrition-day',{team:b.team,day:'2026-12-31'})).body.dayType,null);
  const assignments=(await end(f,'assignments')).body.assignments;
  const report=(obj,day)=>{const session=assignments.find(x=>x.id===obj.assignment).plan.sessions.find(s=>s.date===day);assert.ok(session);return end(f,'completion',{assignment:obj.assignment,session:session.id,day,completed:true});};
  assert.equal((await report(b,'2026-12-31')).status,409);
  assert.equal((await report(a,'2026-12-31')).status,200);
  assert.equal((await choose(b.assignment,'2026-12-31')).status,409);
  assert.equal((await choose(b.assignment,'2027-01-04')).status,200);
  time=Date.parse('2027-01-07T12:00:00Z');
  for(const [who,name] of [[c1,'coach1'],[c2,'coach2'],[f,'fighter']]){const r=await req('/v1/login',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,200);who.token=r.body.token;}
  assert.equal((await report(a,'2027-01-07')).status,409);assert.equal((await report(b,'2027-01-07')).status,200);
  assert.equal((await end(f,'nutrition-day',{team:a.team,day:'2027-01-07'})).body.dayType,null);
  assert.equal((await end(f,'nutrition-day',{team:b.team,day:'2027-01-07'})).body.dayType,'training');
  assert.equal((await end(c1,'roster',{team:a.team})).body.members[0].completion.length,1);
  assert.equal((await end(c2,'roster',{team:b.team})).body.members[0].completion.length,1);
  const roster=JSON.stringify((await end(c1,'roster',{team:a.team})).body);assert.ok(!roster.includes(b.assignment));assert.ok(!roster.includes(b.team));
  assert.equal((await end(f,'alias',{team:b.team,alias:'Fighter B',consent:true})).status,200);
  assert.equal((await end(f,'revoke',{team:b.team,athlete:f.id})).status,200);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_member_aliases').get().n,0);
  const choices=(await end(f,'assignments')).body.choices;
  assert.deepEqual(choices,[{effective:'2026-12-28',assignment:a.assignment},{effective:'2027-01-04',assignment:null}]);
  time=Date.parse('2027-01-11T12:00:00Z');assert.equal((await report(a,'2027-01-11')).status,409);
  assert.equal((await choose(a.assignment,'2027-01-11')).status,200);assert.equal((await report(a,'2027-01-11')).status,200);
 }finally{await app.close();}
});

test('delivers an immutable full adaptive assignment and treats a sport-only date as training',async()=>{
 const time=Date.parse('2026-12-28T12:00:00Z'),app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),base=await app.start();
 async function req(path,token,body){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};}
 async function account(name){const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};}
 const coach=await account('manifest-coach'),fighter=await account('manifest-athlete'),other=await account('manifest-other');
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{
  const team=(await end(coach,'team',{name:'Manifest team'})).body.id,invite=(await end(coach,'invite',{team,athlete:fighter.id})).body.token;
  assert.equal((await end(fighter,'accept',{token:invite,consent:true})).status,200);
  const assignment=(await end(coach,'assign',{team,athlete:fighter.id,planRef:'plan-D-v1',effective:'2026-12-28'})).body.id;
  const plan=(await end(fighter,'assignments')).body.assignments[0].plan;
  assert.equal(plan.manifest.profile.combat.mon,'hard');assert.equal(plan.manifest.weeks.length,12);assert.equal(plan.sessions.length,48);assert.equal(plan.manifestSha256.length,64);
  assert.equal((await end(other,'assignments')).body.assignments.length,0);assert.ok(!JSON.stringify((await end(coach,'roster',{team})).body).includes('manifestSha256'));
  assert.equal((await end(fighter,'accept-assignment',{assignment,accept:true})).status,200);assert.equal((await end(fighter,'activate-assignment',{assignment,effective:'2026-12-28',confirm:true})).status,200);
  assert.equal((await end(fighter,'nutrition-consent',{team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}})).status,200);
  assert.equal((await end(fighter,'nutrition-day',{team,day:'2026-12-28'})).body.dayType,'training');
  assert.equal(plan.sessions.some(x=>x.date==='2026-12-28'),false);
  assert.equal((await end(fighter,'completion',{assignment,session:'plan-D-v1-2026-12-28',day:'2026-12-28',completed:true})).status,400);
 }finally{await app.close();}
});
