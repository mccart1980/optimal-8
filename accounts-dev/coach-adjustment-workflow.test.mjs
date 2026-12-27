import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
test('coach future reviewed draft edits only scoped workout; acceptance/selection explicit, other fighter unchanged, stale digest rejected',async()=>{
 const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>Date.parse('2026-12-31T12:00:00Z')}),url=await app.start();
 const req=async(path,token,body)=>{const r=await fetch(url+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const account=async n=>{const r=await req('/v1/register',null,{email:n+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 try{
  const c=await account('edit-coach'),a=await account('edit-athlete-a'),b=await account('edit-athlete-b'),team=(await end(c,'team',{name:'Fictional team'})).body.id;
  for(const f of [a,b]){const inv=await end(c,'invite',{team,athlete:f.id});assert.equal((await end(f,'accept',{token:inv.body.token,consent:true})).status,200);}
  const bBefore=(await end(b,'assignments')).body;
  const constraints={start:'2027-01-04',adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:90,thu:90},priority:'balanced',experience:'some',equipment:['barbell','rack','bench-adjustable','dumbbells','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}};
  const request={team,athlete:a.id,constraints},base=await end(c,'preview-adaptive',request);assert.equal(base.status,200);
  const first=base.body.plan.sessions[0],row=first.blocks.find(x=>x.id==='back-squat');assert.ok(row.sets>1);
  const edits=[{date:first.date,exerciseId:row.id,delta:-1}],changed={...request,constraints:{...constraints,adjustments:edits}},preview=await end(c,'preview-adaptive',changed);
  assert.equal(preview.status,200);const p=preview.body.plan;
  assert.deepEqual(p.manifest.coachAdjustments,edits);assert.notEqual(p.manifestSha256,base.body.plan.manifestSha256);
  assert.equal(p.sessions[0].blocks.find(x=>x.id===row.id).sets,row.sets-1);
  assert.equal(p.sessions[0].blocks.find(x=>x.id===row.id).restSeconds,row.restSeconds);
  for(let i=1;i<p.sessions.length;i++){const omitId=x=>{const {id,...rest}=x;return rest;};assert.deepEqual(omitId(p.sessions[i]),omitId(base.body.plan.sessions[i]));}
  const proposed={...changed,confirmed:true,acceptLimited:true,reviewedDigest:p.manifestSha256};
  assert.equal((await end(c,'propose-adaptive',{...proposed,reviewedDigest:base.body.plan.manifestSha256})).status,409);
  assert.equal((await end(a,'assignments')).body.assignments.length,0);assert.deepEqual((await end(b,'assignments')).body,bBefore);
  assert.equal((await end(c,'preview-adaptive',{...request,constraints:{...constraints,adjustments:[{date:first.date,exerciseId:'back-squat',delta:3}]}})).status,400);
  const saved=await end(c,'propose-adaptive',proposed);assert.equal(saved.status,200);
  const assigned=(await end(a,'assignments')).body;assert.equal(assigned.assignments[0].accepted,null);assert.equal(assigned.choices.length,0);assert.deepEqual(assigned.assignments[0].plan,p);
  assert.equal((await end(c,'accept-assignment',{assignment:saved.body.id,accept:true})).status,404);
  assert.equal((await end(a,'accept-assignment',{assignment:saved.body.id,accept:true})).status,200);
  assert.equal((await end(a,'activate-assignment',{assignment:saved.body.id,effective:constraints.start,confirm:true})).status,200);
  assert.equal((await end(c,'propose-adaptive',proposed)).status,409);
  assert.deepEqual((await end(b,'assignments')).body,bBefore);
  const history=(await end(a,'history-mine',{})).body.entries.find(x=>x.action==='assignment-proposed');assert.deepEqual(history.detail.adjustments,edits);
 }finally{await app.close();}
},30000);
