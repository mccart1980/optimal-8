import {it,expect} from 'vitest';
import {createNativeStorage} from './native-storage.js';
import {createAdaptiveDevStore,validateAdaptiveLedger,ADAPTIVE_DEV_KEY} from './adaptive-storage.js';
import {emptyAdaptiveLedger,appendAdaptivePlan,beginAdaptiveSession,logAdaptiveSet} from './adaptive-ledger.js';
const input={id:'synthetic-preview',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:45,priority:'balanced',experience:'new',equipment:['dumbbells','bench-adjustable','space'],combat:{}};
const plan=()=>appendAdaptivePlan(emptyAdaptiveLedger(),input,{today:input.start,confirmed:true});
const begin=l=>beginAdaptiveSession(l,input.start,{today:input.start,readiness:'G',cleared:true});
it('retains version and actual records across native adapter reload without touching athlete data',async()=>{
 let persisted={'o8s-log':'{"real":"keep"}'},reject=false;const bridge={async write({values={},remove=[]}){if(reject)throw Error('disk unavailable');persisted={...persisted,...values};for(const k of remove)delete persisted[k];}};
 const adapter=createNativeStorage(bridge,persisted),store=createAdaptiveDevStore(adapter),l=begin(plan()),id=Object.keys(l.sessions)[0],b=l.sessions[id].dose.blocks.find(x=>x.sets);const recorded=logAdaptiveSet(l,id,{exerciseId:b.id,index:0,reps:8,kg:20,rir:3,completed:true});
 await store.save(recorded,0);const reloaded=createAdaptiveDevStore(createNativeStorage(bridge,persisted));expect((await reloaded.read()).ledger).toEqual(recorded);expect(persisted['o8s-log']).toBe('{"real":"keep"}');
 reject=true;await expect(store.save(l,1)).rejects.toThrow(/disk/);expect((await store.read()).ledger).toEqual(recorded);
 reject=false;await expect(store.save(l,0)).rejects.toThrow(/changed/);expect((await store.read()).revision).toBe(1);
 const second=createAdaptiveDevStore(adapter),race=await Promise.allSettled([store.save(recorded,1),second.save(recorded,1)]);expect(race.map(x=>x.status)).toEqual(['fulfilled','rejected']);
});
it('fails closed on corrupted version, duplicate exercise, altered dose, foreign athlete or fabricated completed entries',()=>{
 const mutate=fn=>{let l=begin(plan());fn(l);return l;};
 for(const l of [mutate(l=>l.plans[0].version=2),mutate(l=>l.plans[0].weeks[0].sessions[0].blocks.push(l.plans[0].weeks[0].sessions[0].blocks[0])),mutate(l=>Object.values(l.sessions)[0].dose.blocks[0].sets=9),mutate(l=>l.plans[0].id='real-athlete'),mutate(l=>Object.values(l.sessions)[0].status='completed')])expect(()=>validateAdaptiveLedger(l,{syntheticOnly:true})).toThrow();
});
it('does not silently discard an invalid saved record',async()=>{const storage=createNativeStorage({write:async()=>{throw Error('must not write');}},{[ADAPTIVE_DEV_KEY]:'not json'});const store=createAdaptiveDevStore(storage);await expect(store.read()).rejects.toThrow();await expect(store.save(plan(),0)).rejects.toThrow();expect((await storage.get(ADAPTIVE_DEV_KEY)).value).toBe('not json');});
it('accepts every supported schedule frequency and priority with normal, reduced and recovery dose snapshots',()=>{
 const days=['mon','tue','wed','thu','fri','sat'];
 for(let n=1;n<=6;n++)for(const priority of ['balanced','strength','power','engine','physique']){
  const l=appendAdaptivePlan(emptyAdaptiveLedger(),{...input,days:days.slice(0,n),priority,minutes:60,equipment:['dumbbells','bench-adjustable','space','barbell','rack','rings','cable','medball','wall','bike']},{today:input.start,confirmed:true});
  for(const readiness of ['G','Y','R']){const x=beginAdaptiveSession(l,input.start,{today:input.start,readiness,cleared:true});expect(validateAdaptiveLedger(x,{syntheticOnly:true})).toBe(x);}
 }
});

it('writes the actual candidate athlete key atomically and rejects stale snapshots after restore, even at identical revision',async()=>{
 const {createAdaptiveAthleteStore}=await import('./adaptive-storage.js');
 const {ADAPTIVE_ATHLETE_KEY}=await import('./adaptive-backup-schema.js');
 let disk={'o8s-log':'{"legacy":"keep"}'},failNext=false;
 const bridge={async write({values={},remove=[]}){if(failNext){failNext=false;throw Error('interrupted');}disk={...disk,...values};for(const key of remove)delete disk[key];}};
 const native=createNativeStorage(bridge,disk),store=createAdaptiveAthleteStore(native);
 const candidate=appendAdaptivePlan(emptyAdaptiveLedger(),{...input,id:'fixture-athlete'}, {today:input.start,confirmed:true});
 const empty=await store.read();expect(empty.revision).toBe(0);
 await expect(store.save(plan(),empty)).rejects.toThrow(); // preview cannot become real history
 const first=await store.save(candidate,empty);expect(first.revision).toBe(1);
 const fresh=await createAdaptiveAthleteStore(createNativeStorage(bridge,disk)).read();expect(fresh.ledger).toEqual(candidate);
 const alternate=appendAdaptivePlan(emptyAdaptiveLedger(),{...input,id:'fixture-athlete',priority:'power'}, {today:input.start,confirmed:true});
 await native.setMany({[ADAPTIVE_ATHLETE_KEY]:JSON.stringify({schema:1,revision:1,ledger:alternate})});
 await expect(store.save(candidate,first)).rejects.toThrow(/changed/);
 expect((await store.read()).ledger).toEqual(alternate);
 const next=await store.read();failNext=true;await expect(store.save(candidate,next)).rejects.toThrow(/interrupted/);
 expect((await store.read()).ledger).toEqual(alternate);
 const race=await Promise.allSettled([store.save(candidate,next),store.save(alternate,next)]);expect(race.map(x=>x.status)).toEqual(['fulfilled','rejected']);
 expect(disk['o8s-log']).toBe('{"legacy":"keep"}');
 await native.setMany({[ADAPTIVE_ATHLETE_KEY]:'null'});expect((await store.read()).revision).toBe(0);
 await expect(store.save(candidate,next)).rejects.toThrow(/changed/);
 expect(()=>createAdaptiveAthleteStore({get:async()=>null,set:async()=>{}})).toThrow(/durable/);
});
