import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';
import {createAdaptivePrescription} from '../src/adaptive-prescription-core.js';
const baseConstraints=()=>({start:'2027-01-04',adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:30,thu:60},priority:'power',experience:'new',equipment:['space','bench-adjustable','dumbbells'],combat:{mon:'none',tue:'hard',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}});
test('coach authors exactly reviewed full mixed-duration plan for an existing consented member only; proposals and source snapshots are immutable',async()=>{
 let time=Date.parse('2026-12-31T12:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time});const base=await app.start();
 const request=async(path,token,body)=>{const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const actor=async n=>{const r=await request('/v1/register',null,{email:n+'@example.invalid',password:'synthetic long password',age:30});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token};};
 const end=(a,p,b)=>request('/v1/coach/'+p,a.token,b);
 try{
  const c=await actor('author'),a=await actor('athlete'),other=await actor('other'),rival=await actor('rival');
  const team=(await end(c,'team',{name:'Fictional team'})).body.id;
  const constraints=baseConstraints(),params={team,athlete:a.id,constraints};
  const invite=await end(c,'invite',{team,athlete:a.id});
  assert.equal((await end(c,'preview-adaptive',params)).status,404);
  await end(a,'accept',{token:invite.body.token,consent:true});
  assert.equal((await end(rival,'preview-adaptive',params)).status,404);
  assert.equal((await end(a,'preview-adaptive',params)).status,404);
  assert.equal((await end(c,'preview-adaptive',{...params,athlete:other.id})).status,404);
  assert.equal((await end(c,'preview-adaptive',{...params,healthKit:66})).status,400);
  assert.equal((await end(c,'preview-adaptive',{...params,constraints:{...constraints,age:23}})).status,400);
  assert.equal((await end(c,'preview-adaptive',{...params,constraints:{...constraints,adultConfirmed:false}})).status,400);
  assert.equal((await end(c,'preview-adaptive',{...params,constraints:{...constraints,combat:{mon:'none'}}})).status,400);
  assert.equal((await end(c,'preview-adaptive',{...params,constraints:{...constraints,start:'2026-12-28'}})).status,400);
  assert.equal((await end(c,'preview-adaptive',{...params,constraints:{...constraints,days:['mon','mon'],minutes:{mon:30}}})).status,400);
  time+=60001;
  // Only the athlete may opt into the personal lifting-day swap. The existing strict coach constraint whitelist rejects it.
  assert.equal((await end(c,'preview-adaptive',{...params,constraints:{...constraints,liftAfterHardDay:true}})).status,400);
  // Refill the existing preview rate-limit window before the next assertions.
  time+=60001;
  const blocked=await end(c,'preview-adaptive',params);assert.equal(blocked.status,200);assert.equal(blocked.body.limited,true);
  assert.equal((await end(c,'propose-adaptive',{...params,reviewedDigest:blocked.body.plan.manifestSha256,confirmed:true,acceptLimited:true})).status,400);
  assert.equal((await end(a,'assignments')).body.assignments.length,0);
  params.constraints={...constraints,priority:'balanced'};
  const preview=await end(c,'preview-adaptive',params);assert.equal(preview.status,200);
  const {plan,limited}=preview.body;assert.equal(plan.sourceCommit,"d16654c823ee876b32a0ad1685b90aa0d933bfed");assert.equal(limited,true);assert.deepEqual(plan.minutes,{mon:30,thu:60});assert.equal(plan.sessions.length,24);
  assert.equal(plan.manifestSha256,createHash('sha256').update(JSON.stringify(plan.manifest)).digest('hex'));
  const expected=createAdaptivePrescription({...params.constraints,equipment:plan.manifest.equipment,id:plan.manifest.id,version:1,age:18});assert.deepEqual(plan.manifest,expected);
  assert.ok(plan.sessions.every(s=>s.plannedMinutes<=constraints.minutes[s.day]));
  assert.equal((await end(a,'assignments')).body.assignments.length,0);
  const propose={...params,confirmed:true,acceptLimited:true,reviewedDigest:plan.manifestSha256};
  assert.equal((await end(c,'propose-adaptive',{...propose,confirmed:false})).status,400);
  assert.equal((await end(c,'propose-adaptive',{...propose,acceptLimited:false})).status,400);
  assert.equal((await end(c,'propose-adaptive',{...propose,constraints:{...constraints,minutes:{mon:45,thu:60}}})).status,409);
  assert.equal((await end(c,'propose-adaptive',{...propose,manifest:{id:plan.manifest.id}})).status,400);
  const saved=await end(c,'propose-adaptive',propose);assert.equal(saved.status,200);
  const assignment=(await end(a,'assignments')).body.assignments[0];
  assert.equal(assignment.id,saved.body.id);assert.equal(assignment.accepted,null);assert.deepEqual(assignment.plan,plan);
  assert.equal((await end(other,'assignments')).body.assignments.length,0);
  assert.equal((await end(c,'propose-adaptive',propose)).status,409);
  assert.equal((await end(a,'accept-assignment',{assignment:assignment.id,accept:true})).status,200);
  assert.equal((await end(a,'activate-assignment',{assignment:assignment.id,effective:constraints.start,confirm:true})).status,200);
  const inv2=await end(c,'invite',{team,athlete:other.id});await end(other,'accept',{token:inv2.body.token,consent:true});
  // A preview for one member cannot be replayed for another member.
  assert.equal((await end(c,'propose-adaptive',{...propose,athlete:other.id})).status,409);
  const edited=await end(c,'preview-adaptive',{...params,constraints:{...constraints,equipment:[...constraints.equipment,'medball','wall']}});assert.equal(edited.status,200);assert.equal(edited.body.limited,true);assert.ok(edited.body.plan.manifest.warnings.some(w=>w.includes('small introductory power dose')));
  assert.deepEqual((await end(a,'assignments')).body.assignments[0].plan,plan);
  time+=60001;
  // Cross-priority acknowledgement is enforced on the actual server, not
  // only a UI message. Two compact engine visits may deliver a small
  // four-minute controlled interval introduction; acknowledge that limit.
  const engineConstraints={...constraints,priority:'engine',experience:'experienced',minutes:{mon:30,thu:30},equipment:[...constraints.equipment,'outdoor-route'],combat:{...constraints.combat,tue:'none'}};
  const engineParams={...params,athlete:other.id,constraints:engineConstraints},engine=await end(c,'preview-adaptive',engineParams);
  assert.equal(engine.status,200);assert.equal(engine.body.limited,true);assert.ok(engine.body.plan.manifest.weeks.every(w=>w.sessions.every(s=>s.blocks.some(b=>['aerobic','interval'].includes(b.kind)&&b.minutes>=6))));
  assert.equal((await end(c,'propose-adaptive',{...engineParams,reviewedDigest:engine.body.plan.manifestSha256,confirmed:true,acceptLimited:false})).status,400);
  assert.equal((await end(other,'assignments')).body.assignments.length,0);
  assert.equal((await end(a,'revoke',{team,athlete:a.id})).status,200);
  assert.equal((await end(c,'preview-adaptive',params)).status,404);assert.equal((await end(c,'propose-adaptive',propose)).status,404);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM coach_assignment_plans').get().n,0);
 }finally{await app.close();}
},30000);
