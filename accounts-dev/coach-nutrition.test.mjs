import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('optional fictional nutrition scope: separate athlete consent, accepted target, voluntary summary, revocation and isolation',async()=>{
 let time=Date.parse('2026-12-28T10:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start();
 async function req(path,token,body){const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};}
 async function account(name){const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password'});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};}
 try{
  const coach=await account('coach'),fighter=await account('athlete'),other=await account('other'),rival=await account('rival');
  const call=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
  const team=(await call(coach,'team',{name:'Fictional team'})).body.id,member={team,athlete:fighter.id};
  for(const a of [fighter,other]){const inv=await call(coach,'invite',{team,athlete:a.id});assert.equal((await call(a,'accept',{token:inv.body.token,consent:true})).status,200);}
  const target={...member,dayType:'training',effective:'2026-12-28',kcal:2400,protein:150,carbs:270,fat:80}; // fictional arithmetic only
  assert.equal((await call(coach,'nutrition-propose',target)).status,404);
  assert.equal((await call(coach,'nutrition-consent',{team,consent:true,adultEligible:true})).status,404);
  assert.equal((await call(fighter,'nutrition-consent',{team,consent:true,adultEligible:false})).status,400);
  assert.equal((await call(fighter,'nutrition-consent',{team,consent:true,adultEligible:true})).status,200);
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
  assert.equal((await call(fighter,'nutrition-checkin',{...day,day:'2026-12-29'})).status,409);
  assert.equal((await call(other,'nutrition-checkin',day)).status,404);
  assert.equal((await call(fighter,'nutrition-checkin',day)).status,200);
  assert.deepEqual((await call(coach,'nutrition-view',member)).body.checkins,[{target:id,day:day.day,summary:'partly-on-plan'}]);
  assert.deepEqual(Object.keys((await call(coach,'roster',{team})).body.members[0]).sort(),['assignments','athlete','completion','granted']);
  assert.equal((await call(fighter,'nutrition-revoke',member)).status,200);
  assert.equal((await call(coach,'nutrition-view',member)).status,404);
  assert.equal((await call(fighter,'nutrition-mine')).body.targets.length,0);
  assert.equal((await call(coach,'roster',{team})).body.members.length,2);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_nutrition_checkins').get().n,0);
 }finally{await app.close();}
});
