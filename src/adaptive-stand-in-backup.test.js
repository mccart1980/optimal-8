import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession} from './adaptive-ledger.js';
import {swapAdaptiveBlockToday} from './adaptive-records.js';
import {parseFighterBackup} from './backup-check.js';
import {createNativeStorage} from './native-storage.js';
import {createNativeBackupDevice} from './native-backup-device.js';
import {ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {kitSwapFor} from './adaptive-kit-swap.js';
import {standInNotes,firstFormRecords} from './adaptive-stand-in-store.js';

/* A STAND-IN DAY THROUGH EXPORT, BACKUP AND RESTORE (owner's instruction, 1 January 2027, 22:10; Claude). Invented
   athlete. The phone's real storage and the real device backup are used. Export and backup carry the saved copy as it
   is, so what leaves the phone is the form every build can open; restoring it gives back exactly the same records. */
const start='2026-12-28',kit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'athlete-fixture',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment:kit,combat:{}},{today:start,confirmed:true});
const plan=base.plans[0],mon=plan.weeks[0].sessions[0],id=mon.id,to=kitSwapFor(plan,start,'back-squat',30);
const done=(()=>{let l=swapAdaptiveBlockToday(beginAdaptiveSession(base,start,{today:start,readiness:'G',cleared:true}),id,'back-squat',to);
 for(const b of l.sessions[id].dose.blocks){if(b.sets)for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:b.unloaded||b.kind==='core'?null:b.id===to.id?24:60,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});else l=logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});}
 return completeAdaptiveSession(l,id);})();
const canon=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
const phoneWith=data=>{let disk={...data},fail=false;const bridge={async write({values={},remove=[]}){if(fail)throw Error('disk full');disk={...disk,...values};for(const k of remove)delete disk[k];}};
 return {storage:createNativeStorage(bridge,disk),disk:()=>disk,failing:x=>{fail=x;}};};
const empty={'o8s-settings':'{}','o8s-done':'{}','o8s-log':'{}'};

it('saved on the phone’s own storage, a stand-in day is the planned day with a note, and reads back exactly',async()=>{
 const p=phoneWith(empty),store=createAdaptiveAthleteStore(p.storage);await store.save(done,await store.read());
 const text=JSON.parse((await p.storage.get(ADAPTIVE_ATHLETE_KEY)).value);
 expect(standInNotes(text.ledger)).toEqual([id]);expect(firstFormRecords(text.ledger)).toEqual([]);
 expect(text.ledger.sessions[id].dose.blocks.map(b=>b.id)).toEqual(mon.blocks.map(b=>b.id));
 expect(canon((await store.read()).ledger)).toBe(canon(done));
});
it('the device backup and the export file carry that saved copy as it is; restored to a clean phone it is the same records',async()=>{
 const p=phoneWith(empty),store=createAdaptiveAthleteStore(p.storage);await store.save(done,await store.read());
 const text=(await p.storage.get(ADAPTIVE_ATHLETE_KEY)).value,device=createNativeBackupDevice(p.storage),snap=await device.snapshot();
 expect(snap.adaptiveLedger).toEqual(JSON.parse(text));                       // the saved form leaves the phone, not the form in memory
 const exported=JSON.stringify(snap);expect(parseFighterBackup(exported).adaptiveLedger).toEqual(JSON.parse(text));   // and the export check accepts it
 const clean=phoneWith(empty),device2=createNativeBackupDevice(clean.storage);
 await device2.restoreAtomically(JSON.parse(exported),{revision:1},{st:{},done:{},log:{}});
 expect((await clean.storage.get(ADAPTIVE_ATHLETE_KEY)).value).toBe(text);   // byte for byte
 const back=await createAdaptiveAthleteStore(clean.storage).read();
 expect(canon(back.ledger)).toBe(canon(done));expect(adaptiveDay(back.ledger,start).session.id).toBe(id);
 expect(back.ledger.sessions[id]).toMatchObject({status:'completed',swaps:[{from:'back-squat',to:to.id}]});
});
it('a restore that fails part-way changes nothing on the phone',async()=>{
 const p=phoneWith(empty),store=createAdaptiveAthleteStore(p.storage);await store.save(done,await store.read());
 const device=createNativeBackupDevice(p.storage),snap=await device.snapshot(),before=JSON.stringify(p.disk());
 p.failing(true);await expect(device.restoreAtomically({st:{},done:{},log:{}},{revision:2},snap)).rejects.toThrow(/disk/);
 expect(JSON.stringify(p.disk())).toBe(before);p.failing(false);
 expect(canon((await createAdaptiveAthleteStore(p.storage).read()).ledger)).toBe(canon(done));
});
it('a save that fails on the phone’s storage leaves the saved copy whole',async()=>{
 const p=phoneWith(empty),store=createAdaptiveAthleteStore(p.storage);const first=await store.save(base,await store.read()),before=JSON.stringify(p.disk());
 p.failing(true);await expect(store.save(done,first)).rejects.toThrow();p.failing(false);
 expect(JSON.stringify(p.disk())).toBe(before);expect(canon((await store.read()).ledger)).toBe(canon(base));
});
