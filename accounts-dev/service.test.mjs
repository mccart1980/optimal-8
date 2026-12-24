import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp,rm,readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import {join} from "node:path";
import {createLocalAccounts} from "./service.mjs";

test("local account isolation, authenticated encrypted snapshots, restore, conflict, retry and deletion",async()=>{
  const folder=await mkdtemp(join(tmpdir(),"fighter-accounts-")),dbPath=join(folder,"records.sqlite"),key=randomBytes(32);
  let t=Date.now(),app=createLocalAccounts({dbPath,encryptionKey:key,now:()=>t}),base=await app.start();
  async function request(path,{method="GET",body,token}={}){
    const r=await fetch(base+path,{method,headers:{...(body?{"content-type":"application/json"}:{}),...(token?{authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,body:await r.json()};
  }
  const pw="synthetic long password";
  const sample={st:{start:"2026-12-21",colours:"silver"},done:{},log:{synthetic:{sets:[{ok:true,w:"100",r:"5"}]}},notes:{test:"PRIVATE SYNTHETIC MEMO"},photos:{}};
  try{
    assert.equal((await request("/v1/register",{method:"POST",body:{email:"real@example.com",password:pw}})).status,400);
    const a=await request("/v1/register",{method:"POST",body:{email:"a@example.invalid",password:pw}});
    const b=await request("/v1/register",{method:"POST",body:{email:"b@example.invalid",password:pw}});
    assert.equal(a.status,201);assert.equal(b.status,201);assert.notEqual(a.body.account.id,b.body.account.id);
    assert.equal((await request("/v1/login",{method:"POST",body:{email:"a@example.invalid",password:"wrong but long enough"}})).status,401);
    const a2=await request("/v1/login",{method:"POST",body:{email:"a@example.invalid",password:pw}});assert.equal(a2.status,200);
    const at=a.body.token,bt=b.body.token;
    assert.equal((await request("/v1/backup")).status,401);
    const put=await request("/v1/backup",{method:"PUT",token:at,body:{expectedRevision:0,operationId:"synthetic-op-00001",snapshot:sample}});
    assert.equal(put.status,200);assert.equal(put.body.revision,1);
    const retry=await request("/v1/backup",{method:"PUT",token:at,body:{expectedRevision:0,operationId:"synthetic-op-00001",snapshot:sample}});
    assert.deepEqual(retry.body,{revision:1,replayed:true});
    const isolated=await request("/v1/backup",{token:bt});assert.deepEqual(isolated.body,{revision:0,updatedAt:null,snapshot:null});
    assert.equal((await request("/v1/backup",{token:at})).body.snapshot.notes.test,sample.notes.test);
    const changed={...sample,notes:{test:"a second revision"}};
    assert.equal((await request("/v1/backup",{method:"PUT",token:a2.body.token,body:{expectedRevision:0,operationId:"synthetic-op-00002",snapshot:changed}})).status,409);
    assert.equal((await request("/v1/backup",{token:at})).body.snapshot.notes.test,sample.notes.test);
    assert.equal((await request("/v1/backup",{method:"PUT",token:a2.body.token,body:{expectedRevision:1,operationId:"synthetic-op-00002",snapshot:changed}})).body.revision,2);
    assert.equal((await request("/v1/backup",{method:"PUT",token:at,body:{expectedRevision:2,operationId:"synthetic-op-00003",snapshot:{unrelated:true}}})).status,400);
    assert.equal((await request("/v1/backup",{token:at})).body.revision,2);
    await app.close();const raw=await readFile(dbPath);
    assert.equal(raw.includes(Buffer.from("PRIVATE SYNTHETIC MEMO")),false);assert.equal(raw.includes(Buffer.from(pw)),false);assert.equal(raw.includes(Buffer.from(at)),false);
    app=createLocalAccounts({dbPath,encryptionKey:key,now:()=>t});base=await app.start();
    assert.deepEqual((await request("/v1/backup",{token:at})).body.snapshot,changed);
    assert.equal((await request("/v1/account",{method:"DELETE",token:at,body:{password:pw,confirm:"NO"}})).status,400);
    assert.equal((await request("/v1/account",{method:"DELETE",token:at,body:{password:"wrong but long enough",confirm:"DELETE"}})).status,401);
    assert.equal((await request("/v1/account",{method:"DELETE",token:at,body:{password:pw,confirm:"DELETE"}})).status,200);
    assert.equal((await request("/v1/backup",{token:at})).status,401);
    assert.equal((await request("/v1/backup",{token:a2.body.token})).status,401);
    assert.equal(app.db.prepare("SELECT count(*) AS n FROM backups").get().n,0);
    assert.equal(app.db.prepare("SELECT count(*) AS n FROM backup_ops").get().n,0);
    assert.equal((await request("/v1/me",{token:bt})).status,200);
    assert.equal((await request("/v1/logout",{method:"POST",token:bt})).status,200);
    assert.equal((await request("/v1/me",{token:bt})).status,401);
  }finally{await app.close();await rm(folder,{recursive:true,force:true});}
});
