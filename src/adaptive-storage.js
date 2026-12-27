// Versioned single-record persistence proof on the actual storage abstraction.
// Fictional development data is deliberately outside the athlete backup keys.
import {emptyAdaptiveLedger} from './adaptive-ledger.js';
export const ADAPTIVE_DEV_KEY='optimal-fighter-dev-adaptive-v1';
export {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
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
