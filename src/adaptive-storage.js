// Versioned single-record persistence proof on the actual storage abstraction.
// Fictional development data is deliberately outside the athlete backup keys.
import {verifyLocalCoachLedger} from './coach-local-activation.js';
import {emptyAdaptiveLedger} from './adaptive-plan-identity.js';
export const ADAPTIVE_DEV_KEY='optimal-fighter-dev-adaptive-v1';
export {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {ADAPTIVE_ATHLETE_KEY,validateAdaptiveBackup,validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {readSaved,toSaved} from './adaptive-stand-in-store.js';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const fail=()=>{throw Error('Invalid adaptive workout records; the saved copy has not been replaced.');};
const queues=new WeakMap();
export function createAdaptiveDevStore(storage){
 const read=async()=>{const row=await storage.get(ADAPTIVE_DEV_KEY);if(!row)return {revision:0,ledger:emptyAdaptiveLedger()};if(typeof row.value!=='string'||row.value.length>12_000_000)fail();const e=JSON.parse(row.value);if(!obj(e)||!integer(e.revision,1,1000000))fail();return {revision:e.revision,ledger:validateAdaptiveLedger(e.ledger,{syntheticOnly:true})};};
 return {read,save(next,expectedRevision){const snapshot=JSON.parse(JSON.stringify(next));const job=(queues.get(storage)||Promise.resolve()).then(async()=>{validateAdaptiveLedger(snapshot,{syntheticOnly:true});const old=await read();if(old.revision!==expectedRevision)throw Error('Test history changed. Reopen the panel before trying again.');const envelope={revision:old.revision+1,ledger:snapshot};const serialized=JSON.stringify(envelope);if(serialized.length>12_000_000)fail();await storage.set(ADAPTIVE_DEV_KEY,serialized);return envelope;});queues.set(storage,job.catch(()=>{}));return job;}};
}

// Browser development uses direct atomic localStorage (no volatile success
// fallback). Native development uses the same durable bridge as real logs.
export function currentAdaptiveDevStore(){
 const storage=window.storage;
 if(typeof storage?.transaction==='function')return createAdaptiveDevStore(storage);
 return createAdaptiveDevStore({async get(key){const value=window.localStorage.getItem(key);return value===null?null:{key,value};},async set(key,value){window.localStorage.setItem(key,value);}});
}


// Actual athlete-key candidate. Fail closed without the native transactional
// adapter. A restore/reset and a pending workout write must share one queue;
// a revision number alone cannot detect a same-revision restored backup.
export function createAdaptiveAthleteStore(storage){
 if(typeof storage?.compareAndSet!=='function'||typeof storage?.get!=='function')throw Error('Adaptive plans require durable native storage.');
 const read=async()=>{
  const r=await storage.get(ADAPTIVE_ATHLETE_KEY),token=r?.value??null;
  if(token===null||token==='null')return {revision:0,ledger:emptyAdaptiveLedger(),token};
  if(typeof token!=='string'||token.length>12_000_000)fail();
  const e=validateAdaptiveBackup(JSON.parse(token));await verifyLocalCoachLedger(e.ledger);
  // A stand-in day is saved as the original planned day with a note beside it (adaptive-stand-in-store.js). Put it
  // back together here, each note judged on its own. One that does not give valid records is not applied: that record
  // is used as saved, its note is kept and shown apart, and it never locks the records.
  const ledger=readSaved(e.ledger,l=>{try{validateAdaptiveLedger(l,{excludeSynthetic:true});return true;}catch{return false;}});
  return {revision:e.revision,ledger,token};
 };
 return {read,async save(next,previous){
  if(!previous||!integer(previous.revision,0,999999)||!(previous.token===null||typeof previous.token==='string'))throw Error('Read saved records before writing.');
  const was=previous.token===null||previous.token==='null'?null:validateAdaptiveBackup(JSON.parse(previous.token)),old=was?was.revision:0;
  if(old!==previous.revision)throw Error('Saved record revision mismatch.');
  const ledger=JSON.parse(JSON.stringify(next)), e={schema:1,revision:old+1,ledger};
  validateAdaptiveBackup(e);await verifyLocalCoachLedger(e.ledger);
  // Saved in the form every build can open, or not at all. Each record is proven to read back exactly, and the whole is
  // checked once more as older builds would check it. If either fails this throws before anything is written, so the
  // saved copy keeps its exact bytes and the athlete is told what to do. It never falls back to another form.
  const saved=toSaved(ledger,{previous:was?.ledger,check:l=>validateAdaptiveBackup({schema:1,revision:old+1,ledger:l})});
  const token=JSON.stringify(saved===ledger?e:{schema:1,revision:old+1,ledger:saved});
  await storage.compareAndSet(ADAPTIVE_ATHLETE_KEY,previous.token,token);
  return {revision:e.revision,ledger,token};
 }};
}
