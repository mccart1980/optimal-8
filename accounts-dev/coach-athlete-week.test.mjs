import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('week projection respects accepted selected dates, completion uncertainty, nutrition scopes, other coaches and revocation',async()=>{
 let time=Date.parse('2026-12-28T12:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start();
 const req=async(path,token,body)=>{const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const actor=async name=>{const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token,name};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 const connect=async(c,athlete,name,planRef)=>{const team=(await end(c,'team',{name})).body.id;const inv=await end(c,'invite',{team,athlete:athlete.id});assert.equal((await end(athlete,'accept',{token:inv.body.token,consent:true})).status,200);const assigned=await end(c,'assign',{team,athlete:athlete.id,planRef,effective:'2026-12-28'});assert.equal(assigned.status,200);return {team,assignment:assigned.body.id,athlete:athlete.id};};
 const body=(membership,week='2026-12-28')=>({team:membership.team,athlete:membership.athlete,week});
 const get=async(c,m,w)=>{const r=await end(c,'athlete-week',body(m,w));assert.equal(r.status,200);return r.body;};
 const day=(p,d)=>p.days.find(v=>v.date===d);
 try{
  const c=await actor('maincoach'),rival=await actor('rivalcoach'),f=await actor('fighter'),other=await actor('other');
  const a=await connect(c,f,'Team A','plan-C-v1'),b=await connect(rival,f,'Team B','plan-D-v1'),legacy=await connect(c,other,'Team legacy','plan-A-v1');
  assert.equal((await req('/v1/coach/athlete-week',null,body(a))).status,401);
  assert.equal((await end(f,'athlete-week',body(a))).status,404);
  assert.equal((await end(rival,'athlete-week',body(a))).status,404);
  assert.equal((await end(c,'athlete-week',{...body(a),athlete:other.id})).status,404);
  assert.equal((await end(c,'athlete-week',{...body(a),includeRaw:true})).status,400);
  for(const week of ['2026-12-29','2026-02-30','not-a-date'])assert.equal((await end(c,'athlete-week',body(a,week))).status,400);
  time+=60001;
  let view=await get(c,a);assert.equal(view.assignments[0].status,'pending');assert.ok(view.days.every(d=>d.kind==='unselected'&&!d.assignment));assert.equal(view.nutritionGranted,false);
  assert.ok(!JSON.stringify(view).includes(b.assignment));
  assert.equal((await end(f,'accept-assignment',{assignment:a.assignment,accept:true})).status,200);
  view=await get(c,a);assert.equal(view.assignments[0].status,'accepted');assert.ok(view.days.every(d=>d.kind==='unselected'));
  assert.equal((await end(f,'activate-assignment',{assignment:a.assignment,effective:'2026-12-28',confirm:true})).status,200);
  view=await get(c,a);assert.deepEqual(view.days.map(d=>d.kind),['gym','rest','sport','gym','rest','rest','rest']);
  assert.equal(day(view,'2026-12-28').completion,'not-shared');assert.equal(day(view,'2026-12-31').completion,'future');assert.equal(day(view,'2026-12-30').completion,'not-applicable');
  assert.equal(day(view,'2026-12-28').plannedMinutes,42);assert.equal(day(view,'2026-12-30').plannedMinutes,null);
  assert.ok(view.days.every(d=>!Object.hasOwn(d,'nutrition')));
  assert.equal((await end(f,'nutrition-consent',{team:a.team,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}})).status,200);
  const target=(await end(c,'nutrition-propose',{team:a.team,athlete:f.id,dayType:'training',effective:'2026-12-28',kcal:2400,protein:150,carbs:270,fat:80})).body.id;
  const rest=(await end(c,'nutrition-propose',{team:a.team,athlete:f.id,dayType:'rest',effective:'2026-12-28',kcal:2200,protein:150,carbs:220,fat:80})).body.id;
  // Pending proposal is not a matching accepted target.
  view=await get(c,a);assert.equal(day(view,'2026-12-28').nutrition.target,null);
  assert.equal((await end(f,'nutrition-accept',{target,accept:true})).status,200);assert.equal((await end(f,'nutrition-accept',{target:rest,accept:true})).status,200);
  const plan=(await end(f,'assignments')).body.assignments.find(x=>x.id===a.assignment).plan;
  const complete=(d,completed)=>end(f,'completion',{assignment:a.assignment,session:plan.sessions.find(s=>s.date===d).id,day:d,completed});
  assert.equal((await complete('2026-12-28',true)).status,200);
  assert.equal((await end(f,'nutrition-checkin',{target,day:'2026-12-28',summary:'partly-on-plan',share:true})).status,200);
  time=Date.parse('2026-12-31T12:00:00Z');
  assert.equal((await complete('2026-12-31',false)).status,200);
  view=await get(c,a);assert.equal(view.nutritionGranted,true);
  assert.equal(day(view,'2026-12-28').completion,'shared-completed');assert.equal(day(view,'2026-12-31').completion,'shared-not-completed');assert.deepEqual(day(view,'2026-12-28').nutrition.checkins,[{target,summary:'partly-on-plan',effective:'2026-12-28',dayType:'training'}]);
  assert.equal(day(view,'2026-12-29').nutrition.target.id,rest);assert.equal(day(view,'2026-12-30').nutrition.target.id,target);assert.deepEqual(day(view,'2026-12-31').nutrition.checkins,[]);
  // New selection starts after already-shared records. First team's earlier
  // history stays visible; other team's identity and data are not projected.
  assert.equal((await end(f,'accept-assignment',{assignment:b.assignment,accept:true})).status,200);
  assert.equal((await end(f,'activate-assignment',{assignment:b.assignment,effective:'2027-01-01',confirm:true})).status,200);
  view=await get(c,a);assert.equal(day(view,'2026-12-28').completion,'shared-completed');assert.ok(view.days.slice(4).every(d=>d.kind==='unselected'&&!d.assignment&&d.nutrition.target===null));assert.ok(!JSON.stringify(view).includes(b.assignment));assert.ok(!JSON.stringify(view).includes('Team B'));
  const otherView=await get(rival,b);assert.ok(otherView.days.slice(0,4).every(d=>d.kind==='unselected'));assert.equal(otherView.days[4].kind,'sport');assert.equal(otherView.days[5].completion,'future');assert.equal(otherView.nutritionGranted,false);assert.ok(!JSON.stringify(otherView).includes(a.assignment));
  assert.equal((await end(f,'revoke',{team:b.team,athlete:f.id})).status,200);assert.equal((await end(rival,'athlete-week',body(b))).status,404);
  view=await get(c,a);assert.ok(view.days.slice(4).every(d=>d.kind==='unselected')); // no silent fallback
  const raw=JSON.stringify(view);for(const forbidden of ['"blocks"','"sets"','"reps"','"weight"','"hrv"','"manifest"','"foodLog"','"health"'])assert.ok(!raw.includes(forbidden),forbidden);
  assert.equal((await end(f,'nutrition-revoke',{team:a.team,athlete:f.id})).status,200);
  view=await get(c,a);assert.equal(view.nutritionGranted,false);assert.ok(view.days.every(d=>!Object.hasOwn(d,'nutrition')));assert.equal(day(view,'2026-12-28').completion,'shared-completed');
  assert.equal((await end(other,'accept-assignment',{assignment:legacy.assignment,accept:true})).status,200);
  assert.equal((await end(other,'activate-assignment',{assignment:legacy.assignment,effective:'2026-12-31',confirm:true})).status,200);
  const old=await get(c,legacy);assert.equal(day(old,'2027-01-01').kind,'legacy-non-gym');assert.equal(day(old,'2026-12-31').assignment.prescription,'legacy');
  time=Date.parse('2027-03-22T12:00:00Z');
  const login=await req('/v1/login',null,{email:c.name+'@example.invalid',password:'synthetic long password',age:30});c.token=login.body.token;
  const expired=await get(c,a,'2027-03-22');assert.equal(expired.assignments[0].status,'ended');assert.ok(expired.days.every(d=>d.kind==='unselected'));
  const fl=await req('/v1/login',null,{email:f.name+'@example.invalid',password:'synthetic long password',age:30});f.token=fl.body.token;
  assert.equal((await end(f,'revoke',{team:a.team,athlete:f.id})).status,200);assert.equal((await end(c,'athlete-week',body(a))).status,404);
 }finally{await app.close();}
},30000);

test('coach can open 10 different consented athlete weeks within a minute, without removing per-athlete request limits',async()=>{
 let time=Date.parse('2026-12-28T10:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start();
 const req=async(path,token,body)=>{const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const actor=async name=>{const r=await req('/v1/register',null,{email:name+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{const c=await actor('ten-coach'),team=(await end(c,'team',{name:'Ten athletes'})).body.id,athletes=[];
 for(let i=0;i<10;i++){time+=61000;const f=await actor('ten-athlete-'+i),invite=await end(c,'invite',{team,athlete:f.id});assert.equal(invite.status,200);assert.equal((await end(f,'accept',{token:invite.body.token,consent:true})).status,200);athletes.push(f);}
 time+=61000;
 for(const f of athletes)assert.equal((await end(c,'athlete-week',{team,athlete:f.id,week:'2026-12-28'})).status,200);
 for(let i=0;i<7;i++)assert.equal((await end(c,'athlete-week',{team,athlete:athletes[0].id,week:'2026-12-28'})).status,200);
 assert.equal((await end(c,'athlete-week',{team,athlete:athletes[0].id,week:'2026-12-28'})).status,429);
 }finally{await app.close();}
},30000);
