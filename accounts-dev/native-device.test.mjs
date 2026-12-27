import {test} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {ADAPTIVE_ATHLETE_KEY} from "../src/adaptive-backup-schema.js";
import {createLocalAccounts} from "./service.mjs";
import {createAccountAPI} from "../src/account-api.js";
import {createAccountSync} from "../src/account-sync.js";
import {createNativeStorage} from "../src/native-storage.js";
import {createNativeBackupDevice,BACKUP_FIELDS} from "../src/native-backup-device.js";
const encode=v=>JSON.stringify(v);
const initial={
 "o8s-settings":encode({colours:"fighter",start:"2026-12-21",v12:true,v16:true}),
 "o8s-done":encode({a:["squat"]}),
 "o8s-log":encode({a:{sets:[{w:"120",r:"5",ok:true}]}}),
 "o8s-notes":encode({memo:"synthetic note"}),
 "o8s-photos":encode({synthetic:"placeholder"}),
 "o8s-native-timer":encode({private:"timer"}),
 "o8s-view":encode({private:"navigation"}),
};
function phone(values){
 let disk={...values},session=null,fail=false;
 const bridge={async write({values={},remove=[]}){
   const next={...disk,...values};for(const k of remove)delete next[k];
   if(fail&&Object.hasOwn(values,"o8s-account-safety")){fail=false;throw Error("forced native write failure");}
   disk=next;
 }};
 const vault={async read(){return session},async write(s){session=s},async clear(){session=null}};
 return {vault,boot(){const storage=createNativeStorage(bridge,disk);return {storage,device:createNativeBackupDevice(storage),vault};},fail(){fail=true},disk:()=>({...disk})};
}
test("adaptive dated candidate survives authenticated encrypted account restore and old snapshot compatibility",async()=>{
 const server=createLocalAccounts({encryptionKey:randomBytes(32)}),endpoint=await server.start();
 const fixture=JSON.parse(readFileSync(new URL('./adaptive-backup-fixture.json',import.meta.url),'utf8'));
 try{
  const api=createAccountAPI({endpoint,allowLoopback:true});
  const a=phone({...initial,[ADAPTIVE_ATHLETE_KEY]:encode(fixture)}),aa=a.boot(),ac=createAccountSync({api,...aa});await ac.register('adaptive-fixture@example.invalid','synthetic long password');await ac.enableBackup(true);
  const raw=await aa.device.snapshot();assert.deepEqual(raw.adaptiveLedger,fixture);
  const token=(await a.vault.read()).token;assert.deepEqual((await api.getBackup(token)).snapshot.adaptiveLedger,fixture);
  const b=phone(initial),bb=b.boot(),bc=createAccountSync({api,...bb});await bc.signIn('adaptive-fixture@example.invalid','synthetic long password');
  const before=b.disk();b.fail();await assert.rejects(bc.restoreRemote({revision:1,confirmed:true}),/forced native/);assert.deepEqual(b.disk(),before);
  assert.equal((await bc.restoreRemote({revision:1,confirmed:true})).status,'restored');assert.deepEqual((await b.boot().device.snapshot()).adaptiveLedger,fixture);
  const previous=await b.boot().device.snapshot();await b.boot().device.restoreAtomically({st:{},done:{},log:{}},{revision:2},previous);assert.ok(!(await b.boot().device.snapshot()).adaptiveLedger);assert.deepEqual((await b.boot().device.readSafety()).adaptiveLedger,fixture);
 }finally{await server.close();}
});
test("actual native backup adapter retains all training records; excludes device-only state and credentials; restore is atomic",async()=>{
 const server=createLocalAccounts({encryptionKey:randomBytes(32)}),endpoint=await server.start();
 try {
  const api=createAccountAPI({endpoint,allowLoopback:true});
  assert.throws(()=>createAccountAPI({endpoint}),/HTTPS/);
  const pa=phone(initial),a=pa.boot(),ac=createAccountSync({api,...a});
  const raw=await a.device.snapshot();assert.deepEqual(Object.keys(raw).sort(),Object.keys(BACKUP_FIELDS).sort());
  assert.ok(!JSON.stringify(raw).includes("navigation")&&!JSON.stringify(raw).includes("private"));
  await ac.register("native@example.invalid","synthetic long password");
  await ac.enableBackup(true);const token=(await a.vault.read()).token;
  assert.ok(!JSON.stringify(pa.disk()).includes(token));
  const b=phone({...initial,"o8s-log":encode({a:{sets:[{w:"50",r:"3",ok:true}]}})}),bb=b.boot(),bc=createAccountSync({api,...bb});
  await bc.signIn("native@example.invalid","synthetic long password");
  await bb.device.snapshot();
  const before=b.disk();b.fail();
  await assert.rejects(bc.restoreRemote({revision:1,confirmed:true}),/forced native/);assert.deepEqual(b.disk(),before);
  assert.equal((await bc.restoreRemote({revision:1,confirmed:true})).status,"restored");
  const reopened=b.boot();
  assert.deepEqual(await reopened.device.snapshot(),raw);
  assert.equal((await reopened.device.readSafety()).log.a.sets[0].w,"50");
  assert.equal(await reopened.storage.get("o8s-native-timer"),null);
  assert.equal(await reopened.storage.get("o8s-view"),null);
  assert.equal((await reopened.device.readMeta()).enabled,false);
  await bc.signOut();await assert.rejects(bc.eraseLocal({confirmed:false}),/Explicit/);
  await bc.eraseLocal({confirmed:true});assert.deepEqual(b.disk(),{});
  assert.equal((await api.getBackup(token)).revision,1); // local deletion did not delete the account
 }finally{await server.close();}
});
