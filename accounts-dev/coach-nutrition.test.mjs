import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('optional fictional nutrition scope: separate athlete consent, accepted target, voluntary summary, revocation and isolation',async()=>{
 let time=Date.parse('2026-12-28T10:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start();
 async function req(path,token,body){const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};}
 async function account(name){const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};}
 try{
  const coach=await account('coach'),fighter=await account('athlete'),other=await account('other'),rival=await account('rival');
  const call=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
  const team=(await call(coach,'team',{name:'Fictional team'})).body.id,member={team,athlete:fighter.id};
  for(const a of [fighter,other]){const inv=await call(coach,'invite',{team,athlete:a.id});assert.equal((await call(a,'accept',{token:inv.body.token,consent:true})).status,200);}
  const target={...member,dayType:'training',effective:'2026-12-28',kcal:2400,protein:150,carbs:270,fat:80}; // fictional arithmetic only
  assert.equal((await call(coach,'nutrition-propose',target)).status,404);
  assert.equal((await call(coach,'nutrition-consent',{team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}})).status,404);
  assert.equal((await call(fighter,'nutrition-consent',{team,consent:true,adultEligible:false})).status,400);
  assert.equal((await call(fighter,'nutrition-consent',{team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}})).status,200);
  assert.equal((await call(coach,'nutrition-propose',{...target,weight:82})).status,400);
  assert.equal((await call(coach,'nutrition-propose',{...target,kcal:200})).status,400);
  assert.equal((await call(coach,'nutrition-propose',{...target,athlete:other.id})).status,404);
  assert.equal((await call(rival,'nutrition-propose',target)).status,404);
  const proposed=await call(coach,'nutrition-propose',target);assert.equal(proposed.status,200);const id=proposed.body.id;
  assert.equal((await call(rival,'nutrition-view',member)).status,404);
  assert.equal((await call(other,'nutrition-mine')).body.targets.length,0);
  assert.equal((await call(fighter,'nutrition-mine')).body.targets[0].accepted,null);
  const day={target:id,day:'2026-12-28',summary:'partly-on-plan',share:true};
  assert.equal((await call(fighter,'nutrition-checkin',day)).status,409);
  assert.equal((await call(coach,'nutrition-accept',{target:id,accept:true})).status,404);
  assert.equal((await call(fighter,'nutrition-accept',{target:id,accept:true})).status,200);
  assert.equal((await call(fighter,'nutrition-checkin',{...day,share:false})).status,400);
  assert.equal((await call(fighter,'nutrition-checkin',{...day,actualCalories:2100})).status,400);
  assert.equal((await call(fighter,'nutrition-day',{team,day:'2026-12-29'})).status,400);
  assert.equal((await call(fighter,'nutrition-checkin',{...day,day:'2026-12-29'})).status,409);
  assert.equal((await call(other,'nutrition-checkin',day)).status,404);
  assert.deepEqual((await call(fighter,'nutrition-day',{team,day:day.day})).body,{dayType:null,target:null});
  assert.equal((await call(fighter,'nutrition-checkin',day)).status,409); // no accepted dated training plan
  const assigned=await call(coach,'assign',{...member,planRef:'plan-C-v1',effective:'2026-12-28'});assert.equal(assigned.status,200);
  assert.equal((await call(fighter,'nutrition-checkin',day)).status,409); // pending assignment still does not establish training day
  assert.equal((await call(fighter,'accept-assignment',{assignment:assigned.body.id,accept:true})).status,200);
  assert.equal((await call(fighter,'activate-assignment',{assignment:assigned.body.id,effective:'2026-12-28',confirm:true})).status,200);
  assert.equal((await call(fighter,'nutrition-day',{team,day:day.day})).body.target.id,id);
  assert.equal((await call(fighter,'nutrition-checkin',day)).status,200);
  time=Date.parse('2026-12-29T21:00:00Z');
  assert.deepEqual((await call(fighter,'nutrition-day',{team,day:'2026-12-29'})).body,{dayType:'rest',target:null});
  assert.equal((await call(fighter,'nutrition-checkin',{...day,day:'2026-12-29'})).status,409); // Tuesday is a known rest day in the full fixture
  const rest=await call(coach,'nutrition-propose',{...target,dayType:'rest',effective:'2026-12-29'});assert.equal(rest.status,200);assert.equal((await call(fighter,'nutrition-accept',{target:rest.body.id,accept:true})).status,200);
  assert.equal((await call(fighter,'nutrition-checkin',{...day,target:rest.body.id,day:'2026-12-29',summary:'on-plan'})).status,200);
  assert.deepEqual((await call(coach,'nutrition-view',member)).body.checkins,[{target:id,day:day.day,summary:'partly-on-plan'},{target:rest.body.id,day:'2026-12-29',summary:'on-plan'}]);
  assert.deepEqual(Object.keys((await call(coach,'roster',{team})).body.members[0]).sort(),['assignments','athlete','completion','granted']);
  assert.equal((await call(fighter,'nutrition-revoke',member)).status,200);
  assert.equal((await call(coach,'nutrition-view',member)).status,404);
  assert.equal((await call(fighter,'nutrition-mine')).body.targets.length,0);
  assert.equal((await call(coach,'roster',{team})).body.members.length,2);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_nutrition_checkins').get().n,0);
 }finally{await app.close();}
});

test('legacy gym-only calendar cannot infer rest nutrition; previously shared historical summaries survive under consent',async()=>{
 let time=Date.parse('2026-12-28T12:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start();
 const req=async(path,token,body)=>{const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const actor=async name=>{const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{
  const coach=await actor('legacy-coach'),f=await actor('legacy-athlete'),team=(await end(coach,'team',{name:'Fictional team'})).body.id,member={team,athlete:f.id};
  const inv=await end(coach,'invite',member);assert.equal((await end(f,'accept',{token:inv.body.token,consent:true})).status,200);
  const assignment=(await end(coach,'assign',{...member,planRef:'plan-A-v1',effective:'2026-12-28'})).body.id;
  assert.equal((await end(f,'accept-assignment',{assignment,accept:true})).status,200);assert.equal((await end(f,'activate-assignment',{assignment,effective:'2026-12-28',confirm:true})).status,200);
  assert.equal((await end(f,'nutrition-consent',{team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}})).status,200);
  const create=async dayType=>{const r=await end(coach,'nutrition-propose',{...member,dayType,effective:'2026-12-28',kcal:2400,protein:150,carbs:270,fat:80});assert.equal(r.status,200);assert.equal((await end(f,'nutrition-accept',{target:r.body.id,accept:true})).status,200);return r.body.id;};
  const training=await create('training'),rest=await create('rest');
  assert.equal((await end(f,'nutrition-day',{team,day:'2026-12-28'})).body.target.id,training);
  assert.equal((await end(f,'nutrition-checkin',{target:training,day:'2026-12-28',summary:'on-plan',share:true})).status,200);
  time=Date.parse('2026-12-29T12:00:00Z');const report={target:rest,day:'2026-12-29',summary:'partly-on-plan',share:true};
  assert.deepEqual((await end(f,'nutrition-day',{team,day:report.day})).body,{dayType:null,target:null});
  assert.equal((await end(f,'nutrition-checkin',report)).status,409);
  // Simulate a persisted self-report saved by the old legacy-rest inference;
  // never create one through the current endpoint. Scope and historical target
  // reference remain intact, but this is not a verified current matching target.
  app.db.prepare('INSERT INTO coach_nutrition_checkins VALUES(?,?,?)').run(rest,report.day,report.summary);
  assert.equal((await end(f,'nutrition-checkin',{...report,summary:'on-plan'})).status,409);
  const r=await end(coach,'athlete-week',{...member,week:'2026-12-28'});assert.equal(r.status,200);
  const legacyDay=r.body.days.find(d=>d.date===report.day);assert.equal(legacyDay.kind,'legacy-non-gym');assert.deepEqual(legacyDay.nutrition,{dayType:null,target:null,checkins:[{target:rest,summary:report.summary,effective:'2026-12-28',dayType:'rest'}]});
  assert.equal(r.body.days[0].nutrition.target.id,training);assert.equal(r.body.days[0].nutrition.dayType,'training');
  const shared=(await end(coach,'nutrition-view',member)).body.checkins;assert.ok(shared.some(c=>c.target===rest&&c.summary===report.summary));
  assert.equal((await end(f,'nutrition-revoke',member)).status,200);
  const revoked=(await end(coach,'athlete-week',{...member,week:'2026-12-28'})).body;assert.equal(revoked.nutritionGranted,false);assert.ok(revoked.days.every(d=>!Object.hasOwn(d,'nutrition')));
 }finally{await app.close();}
},30000);

test('unsafe but arithmetically correct coach targets cannot be proposed, accepted or read back; age and private context are athlete-owned',async()=>{
 let time=Date.parse('2026-12-28T10:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start();
 const req=async(path,token,body)=>{const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const account=async(name,age)=>{const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',...(age===undefined?{}:{age})});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{
  const coach=await account('safety-coach',38),f=await account('safety-athlete'),team=(await end(coach,'team',{name:'Safety test'})).body.id,member={team,athlete:f.id};
  const invite=await end(coach,'invite',member);assert.equal((await end(f,'accept',{token:invite.body.token,consent:true})).status,403);
  assert.deepEqual((await end(coach,'roster',{team})).body.members,[]);
  assert.deepEqual((await end(f,'teams')).body.athlete,[]);
  const scope={team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}};
  assert.equal((await end(f,'nutrition-consent',scope)).status,404);
  assert.equal((await end(coach,'assign',{...member,planRef:'plan-C-v1',effective:'2026-12-28'})).status,404);
  assert.equal((await req('/v1/age-confirmation',coach.token,{age:30,confirmed:true,athlete:f.id})).status,400);
  assert.equal((await req('/v1/age-confirmation',f.token,{age:17,confirmed:true})).status,200);
  const minorInvite=await end(coach,'invite',member);assert.equal((await end(f,'accept',{token:minorInvite.body.token,consent:true})).status,403);
  assert.equal((await end(f,'nutrition-consent',scope)).status,404);
  assert.deepEqual((await end(coach,'roster',{team})).body.members,[]);
  assert.equal((await req('/v1/age-confirmation',f.token,{age:30,confirmed:true})).status,200);
  assert.equal((await end(f,'accept',{token:minorInvite.body.token,consent:true})).status,200);
  assert.equal((await end(f,'nutrition-consent',{...scope,safety:{...scope.safety,standardNutrition:false}})).status,400);
  assert.equal((await end(f,'nutrition-consent',scope)).status,200);
  const target={...member,dayType:'training',effective:'2026-12-28',kcal:2400,protein:150,carbs:270,fat:80};
  assert.equal((await end(coach,'nutrition-propose',{...target,kcal:303,protein:30,carbs:30,fat:7})).status,400);
  assert.equal((await end(coach,'nutrition-propose',{...target,kcal:600,protein:100,carbs:5,fat:20})).status,400);
  assert.equal((await end(coach,'nutrition-propose',{...target,kcal:2000,protein:140,carbs:225,fat:60})).status,400);
  // An old persisted, accepted-looking but unsafe row is never current.
  app.db.prepare('INSERT INTO coach_nutrition_targets VALUES(?,?,?,?,?,?,?,?,?,NULL)').run('00000000-0000-0000-0000-000000000001',team,f.id,'rest','2026-12-28',303,30,30,7);
  assert.equal((await end(f,'nutrition-accept',{target:'00000000-0000-0000-0000-000000000001',accept:true})).status,400);
  assert.equal((await end(f,'nutrition-mine')).body.targets.length,0);
  assert.equal((await end(coach,'nutrition-view',member)).body.targets.length,0);
  // Age and safety details do not leak through roster or target DTO.
  const p=await end(coach,'nutrition-propose',target);assert.equal(p.status,200);
  assert.equal((await end(f,'nutrition-accept',{target:p.body.id,accept:true})).status,200);
  const plan=await end(coach,'assign',{...member,planRef:'plan-C-v1',effective:'2026-12-28'});assert.equal(plan.status,200);
  assert.equal((await end(f,'accept-assignment',{assignment:plan.body.id,accept:true})).status,200);
  assert.equal((await end(f,'activate-assignment',{assignment:plan.body.id,effective:'2026-12-28',confirm:true})).status,200);
  assert.equal((await end(f,'nutrition-day',{team,day:'2026-12-28'})).body.target.id,p.body.id);
  const view=await end(coach,'nutrition-view',member);assert.equal(view.body.safetyActive,true);
  for(const forbidden of ['kg','maintenance','age','kcal_training_min','protein_min'])assert.equal(Object.hasOwn(view.body,forbidden),false);
  assert.equal((await end(f,'nutrition-pause',{team,confirm:true})).status,200);
  assert.equal((await end(f,'nutrition-day',{team,day:'2026-12-28'})).body.target,null);
  assert.equal((await end(f,'nutrition-mine')).body.targets.length,0);
  assert.equal((await end(coach,'nutrition-view',member)).body.safetyActive,false);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_nutrition_targets').get().n,2);
  assert.equal((await end(f,'nutrition-consent',scope)).status,200);
  assert.equal((await end(f,'nutrition-day',{team,day:'2026-12-28'})).body.target,null);
  assert.equal((await end(f,'nutrition-accept',{target:p.body.id,accept:true})).status,200);
  assert.equal((await end(f,'nutrition-day',{team,day:'2026-12-28'})).body.target.id,p.body.id);
  assert.equal((await req('/v1/age-confirmation',f.token,{age:null,confirmed:true})).status,200);
  assert.equal((await end(f,'nutrition-day',{team,day:'2026-12-28'})).status,404);
  assert.equal((await end(coach,'nutrition-view',member)).status,404);
  assert.deepEqual((await end(coach,'roster',{team})).body.members,[]);
  assert.deepEqual((await end(f,'teams')).body.athlete,[]);
  assert.equal((await req('/v1/age-confirmation',f.token,{age:30,confirmed:true})).status,200);
  assert.deepEqual((await end(coach,'roster',{team})).body.members,[]);
  assert.equal((await end(f,'nutrition-mine')).body.targets.length,0);
  assert.equal((await end(f,'accept',{token:minorInvite.body.token,consent:true})).status,404);
 }finally{await app.close();}
},30000);
