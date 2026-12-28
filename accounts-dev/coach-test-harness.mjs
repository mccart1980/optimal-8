// Shared set-up for coach service tests. Synthetic accounts only, always over
// the real loopback HTTP service. Every call moves the clock on nine seconds
// so the per-minute limiter is never what a test is accidentally measuring.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';

// options: dbPath and encryptionKey let a test stop the service and start it
// again on the same database file; upgradeLegacyKeptRecords asks for the
// explicit one-off upgrade of records made before signing existed (it takes
// the fingerprint of the records to sign).
export const harness=async(start='2026-12-28T06:00:00Z',options={})=>{
 let time=Date.parse(start);
 const app=createLocalAccounts({encryptionKey:options.encryptionKey||randomBytes(32),now:()=>time,...(options.dbPath?{dbPath:options.dbPath}:{}),...('upgradeLegacyKeptRecords' in options?{upgradeLegacyKeptRecords:options.upgradeLegacyKeptRecords}:{})}),url=await app.start(),password='synthetic long password';
 const req=async(path,token,body,method=body?'POST':'GET')=>{const r=await fetch(url+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});let json=null;try{json=await r.json();}catch{}return {status:r.status,body:json};};
 const account=async(name,age=30)=>{time+=61000;const r=await req('/v1/register',null,{email:name+'@example.invalid',password,age});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token,email:name+'@example.invalid'};};
 const end=(a,path,b)=>{time+=9000;return req('/v1/coach/'+path,a?.token,b);};
 const get=(a,path)=>{time+=9000;return req('/v1/coach/'+path,a?.token);};
 const team=async(coach,name)=>{const r=await end(coach,'team',{name});assert.equal(r.status,200);return r.body.id;};
 const invite=async(coach,teamId,athlete)=>end(coach,'invite',{team:teamId,athlete:athlete.id});
 const join=async(coach,teamId,athlete)=>{const i=await invite(coach,teamId,athlete);assert.equal(i.status,200);assert.equal((await end(athlete,'accept',{token:i.body.token,consent:true})).status,200);};
 const constraints=(o={})=>({start:'2026-12-28',adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:60,thu:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'},...o});
 // A reviewed personalised programme, proposed and still waiting for the athlete.
 const proposed=async(coach,teamId,athlete,o={})=>{
  const preview=await end(coach,'preview-adaptive',{team:teamId,athlete:athlete.id,constraints:constraints(o)});assert.equal(preview.status,200);
  const made=await end(coach,'propose-adaptive',{team:teamId,athlete:athlete.id,constraints:constraints(o),reviewedDigest:preview.body.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.body.limited});assert.equal(made.status,200);
  return {id:made.body.id,plan:preview.body.plan};
 };
 // Proposed, accepted and (unless told otherwise) chosen as the active programme.
 const accepted=async(coach,teamId,athlete,o={},select=true)=>{
  const p=await proposed(coach,teamId,athlete,o);
  assert.equal((await end(athlete,'accept-assignment',{assignment:p.id,accept:true})).status,200);
  const day=new Date(time).toISOString().slice(0,10),start=constraints(o).start;
  if(select)assert.equal((await end(athlete,'activate-assignment',{assignment:p.id,effective:start>day?start:day,confirm:true})).status,200);
  return p;
 };
 const today=()=>new Date(time).toISOString().slice(0,10);
 // Sign-ins last seven days. After moving the clock further, sign in again.
 const signIn=async a=>{time+=61000;const r=await req('/v1/login',null,{email:a.email,password});assert.equal(r.status,200);a.token=r.body.token;return a;};
 return {app,req,end,get,account,team,invite,join,proposed,accepted,constraints,password,today,signIn,now:()=>time,advance:ms=>{time+=ms;},goTo:iso=>{time=Date.parse(iso);}};
};
