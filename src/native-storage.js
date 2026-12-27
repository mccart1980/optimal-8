import { Capacitor, registerPlugin } from "@capacitor/core";

// A native bridge commits a single atomic delta before the cache changes. The
// queue survives failures without acknowledging an unsuccessful write.
export function createNativeStorage(bridge, initial = {}) {
  let records = Object.assign(Object.create(null), initial);
  let pending = Promise.resolve();
  const listeners=new Set();
  const enqueue = (change, guard = null) => {
    const job = pending.then(async () => {
      if (guard && !guard()) throw Error("Saved records changed. Reload before trying again.");
      await bridge.write(change);
      for (const [key,value] of Object.entries(change.values || {})) records[key] = value;
      for (const key of change.remove || []) delete records[key];
      const keys=[...Object.keys(change.values||{}),...(change.remove||[])];
      for(const listener of listeners){try{listener(keys)}catch{}}
    });
    pending = job.catch(() => {});
    return job;
  };
  return {
    async get(key) { await pending; return Object.hasOwn(records,key) ? {key,value:records[key]} : null; },
    async list(prefix="") { await pending; return {keys:Object.keys(records).filter(k=>k.startsWith(prefix))}; },
    async snapshot(prefix=""){await pending;return Object.fromEntries(Object.entries(records).filter(([k])=>k.startsWith(prefix)));},
    subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
    transaction(values={},remove=[]){return enqueue({values:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,String(v)])),remove:[...remove]});},
    set(key,value) { return enqueue({values:{[key]:String(value)}}); },
    compareAndSet(key,expected,value) {
      // The comparison shares the same native queue as all restores/deletes.
      // Compare actual bytes, not just a revision that a restored backup may reuse.
      if (expected!==null && typeof expected!=="string") return Promise.reject(Error("Invalid saved record token"));
      return enqueue({values:{[key]:String(value)}},()=> (Object.hasOwn(records,key) ? records[key] : null)===expected);
    },
    delete(key) { return enqueue({remove:[key]}); },
    setMany(values) {
      // Own immutable copy: callers may change the object while a write waits.
      const copy=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,String(v)]));
      return enqueue({values:copy});
    },
  };
}
export async function installNativeStorage() {
  if (!Capacitor.isNativePlatform()) throw new Error("Native storage requires the iPhone app");
  const bridge=registerPlugin("FighterStore");
  const response=await bridge.readAll();
  if (!response || !response.values || typeof response.values !== "object" || Array.isArray(response.values) || Object.values(response.values).some(v=>typeof v!=="string")) throw new Error("Invalid native records");
  const store=createNativeStorage(bridge,response.values);
  window.storage=store;
  return store;
}
