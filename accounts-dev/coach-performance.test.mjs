import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('opt-in performance summary validates assignment, scope, counts and exact exercise IDs; athlete can downgrade or remove and outside access denied',async()=>{
 let time=Date.parse('2026-12-28T12:00:00Z');const now=()=>time,app=createLocalAccounts({encryptionKey:randomBytes(32),now}),url=await app.start();
 const req=async(path,token,body)=>{const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const account=async n=>{const r=await req('/v1/register',null,{email:n+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{
  const c=await account('summary-coach'),f=await account('summary-fighter'),other=await account('summary-other'),team=(await end(c,'team',{name:'Fictional coach team'})).body.id,member={team,athlete:f.id},week={...member,week:'2026-12-28'};
  const invite=(await end(c,'invite',member)).body.token;assert.equal((await end(f,'accept',{token:invite,consent:true})).status,200);
  const id=(await end(c,'assign',{...member,planRef:'plan-C-v1',effective:'2026-12-28'})).body.id;
  const plan=(await end(f,'assignments')).body.assignments[0].plan,session=plan.sessions.find(s=>s.date==='2026-12-28');assert.ok(session);
  assert.equal((await end(f,'accept-assignment',{assignment:id,accept:true})).status,200);
  assert.equal((await end(f,'activate-assignment',{assignment:id,effective:'2026-12-28',confirm:true})).status,200);
  const blocks=session.blocks.filter(b=>b.sets),count=blocks.reduce((n,b)=>n+b.sets,0);
  const payload={assignment:id,session:session.id,day:session.date,scope:'counts',confirm:true,setsDone:count-1,closedStatus:'stopped'};
  assert.equal((await end(c,'performance-share',payload)).status,404);
  assert.equal((await end(other,'performance-share',payload)).status,404);
  for(const x of [{...payload,confirm:false},{...payload,pain:true},{...payload,setsDone:count+1},{...payload,closedStatus:'completed'},{...payload,results:[]}])assert.equal((await end(f,'performance-share',x)).status,400);
  assert.equal((await end(f,'performance-share',payload)).status,200);
  let visible=(await end(c,'performance-week',week)).body.entries;assert.equal(visible.length,1);assert.equal(visible[0].summary.setsDone,count-1);assert.equal('results' in visible[0].summary,false);
  assert.equal((await end(other,'performance-week',week)).status,404);assert.equal((await end(f,'performance-week',week)).status,404);
  const results=blocks.map((b,i)=>({exerciseId:b.id,setsDone:b.sets-(i===0?1:0),totalReps:b.reps?(b.sets-(i===0?1:0))*b.reps[0]:null,maxKg:b.unloaded||!b.reps||b.sets-(i===0?1:0)===0?null:20}));
  time+=60001; // Preserve service rate limits; simulate the next minute.
  const expanded={...payload,scope:'exercise-results',results};
  for(const x of [{...expanded,results:[...results,{exerciseId:'fake',setsDone:1,totalReps:1,maxKg:1}]},{...expanded,results:results.map((r,i)=>i===0?{...r,rir:3}:r)},{...expanded,results:results.map((r,i)=>i===0?{...r,maxKg:2000}:r)}])assert.equal((await end(f,'performance-share',x)).status,400);
  assert.equal((await end(f,'performance-share',expanded)).status,200);
  visible=(await end(c,'performance-week',week)).body.entries;assert.deepEqual(visible[0].summary.results.map(({exerciseId,setsDone,totalReps,maxKg})=>({exerciseId,setsDone,totalReps,maxKg})),results);
  assert.equal((await end(f,'performance-share',payload)).status,200);assert.equal('results' in (await end(c,'performance-week',week)).body.entries[0].summary,false);
  assert.equal((await end(f,'performance-revoke',{assignment:id,session:session.id,day:session.date,confirm:true})).status,200);
  assert.deepEqual((await end(c,'performance-week',week)).body.entries,[]);
  assert.equal((await end(f,'performance-share',payload)).status,200);
  assert.equal((await end(f,'revoke',member)).status,200);assert.equal((await end(c,'performance-week',week)).status,404);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_performance_shares').get().n,0);
 }finally{await app.close();}
},30000);
