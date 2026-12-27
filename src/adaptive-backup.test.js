import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,beginAdaptiveSession,logAdaptiveSet} from './adaptive-ledger.js';
import {parseFighterBackup} from './backup-check.js';
import {createNativeStorage} from './native-storage.js';
import {createNativeBackupDevice} from './native-backup-device.js';
import {ADAPTIVE_ATHLETE_KEY,validateAdaptiveBackup} from './adaptive-backup-schema.js';
import {ADAPTIVE_DEV_KEY} from './adaptive-storage.js';
const make=(id='athlete-fixture')=>{const start='2026-12-28',p=appendAdaptivePlan(emptyAdaptiveLedger(),{id,version:1,start,age:30,days:['mon','thu'],minutes:45,priority:'strength',experience:'some',equipment:['dumbbells','bench-adjustable','space'],combat:{}},{today:start,confirmed:true});const l=beginAdaptiveSession(p,start,{today:start,readiness:'G',cleared:true}),s=Object.values(l.sessions)[0],b=s.dose.blocks.find(x=>x.sets);return {schema:1,revision:1,ledger:logAdaptiveSet(l,s.id,{exerciseId:b.id,index:0,reps:8,kg:20,rir:3,completed:true})};};
it('validates the optional adaptive backup with actual dated exercise ledger and rejects development preview data',()=>{
 const real=make(),snapshot={st:{},done:{},log:{},adaptiveLedger:real};expect(parseFighterBackup(JSON.stringify(snapshot))).toEqual(snapshot);
 expect(()=>parseFighterBackup(JSON.stringify({...snapshot,adaptiveLedger:make('synthetic-preview')}))).toThrow();
 expect(()=>validateAdaptiveBackup({schema:1,revision:1,ledger:{schema:1,plans:[],sessions:{forged:{}}}})).toThrow();
 expect(parseFighterBackup(JSON.stringify({st:{},done:{},log:{}}))).toEqual({st:{},done:{},log:{}});
});
it('native account backup restores real candidate ledger atomically with existing records and excludes the fictional preview',async()=>{
 const actual=make(),data={'o8s-settings':'{}','o8s-done':'{}','o8s-log':'{"before":{}}',[ADAPTIVE_ATHLETE_KEY]:JSON.stringify(actual),[ADAPTIVE_DEV_KEY]:JSON.stringify(make('synthetic-preview'))};let disk={...data},fail=false;
 const bridge={async write({values={},remove=[]}){if(fail)throw Error('disk full');disk={...disk,...values};for(const k of remove)delete disk[k];}};
 const storage=createNativeStorage(bridge,disk),device=createNativeBackupDevice(storage);const snap=await device.snapshot();expect(snap.adaptiveLedger).toEqual(actual);expect(JSON.stringify(snap)).not.toContain('synthetic-preview');expect(device.isTrainingChange([ADAPTIVE_ATHLETE_KEY])).toBe(true);expect(device.isTrainingChange([ADAPTIVE_DEV_KEY])).toBe(false);
 fail=true;const before=JSON.stringify(disk);await expect(device.restoreAtomically({st:{},done:{},log:{}},{revision:2},snap)).rejects.toThrow(/disk/);expect(JSON.stringify(disk)).toBe(before);
 fail=false;await device.restoreAtomically({st:{},done:{},log:{}},{revision:2},snap);expect(await storage.get(ADAPTIVE_ATHLETE_KEY)).toBeNull();expect(await device.readSafety()).toEqual(snap);expect(await storage.get(ADAPTIVE_DEV_KEY)).toBeTruthy();
 await device.restoreAtomically(snap,{revision:3},await device.snapshot());expect((await device.snapshot()).adaptiveLedger).toEqual(actual);expect((await device.snapshot()).log).toEqual({before:{}});
});


it('remembers actual equipment increments privately across backup, rejects forged preference keys and invalid numbers',async()=>{
 const {rememberAdaptiveLoadStep,clearAdaptiveLoadStep,loadStepKey}=await import('./adaptive-load-steps.js');
 const original=make(),ledger=rememberAdaptiveLoadStep(original.ledger,'goblet',1.25);
 expect(ledger.loadSteps).toEqual({dumbbells:1.25});expect(loadStepKey('incline-db')).toBe('dumbbells');
 const withStep={...original,ledger};expect(validateAdaptiveBackup(withStep)).toBeTruthy();
 expect(parseFighterBackup(JSON.stringify({st:{},done:{},log:{},adaptiveLedger:withStep})).adaptiveLedger).toEqual(withStep);
 expect(original.ledger.loadSteps).toBeUndefined();expect(clearAdaptiveLoadStep(ledger,'chest-row').loadSteps).toEqual({});
 for(const steps of [{dumbbells:-1},{dumbbells:1.234},{arbitrary:2.5}])expect(()=>validateAdaptiveBackup({...original,ledger:{...original.ledger,loadSteps:steps}})).toThrow();
});

it('validates a newly generated high-volume physique relief ledger through the actual native backup schema',async()=>{
 const {emptyAdaptiveLedger,appendAdaptivePlan}=await import('./adaptive-ledger.js');
 const {validateAdaptiveLedger}=await import('./adaptive-backup-schema.js');
 const raw={id:'relief-native',version:1,start:'2026-12-28',age:30,days:['mon','tue','wed','thu','fri','sat'],minutes:90,experience:'experienced',equipment:['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','space','landing-ready','legcurl','neck-ready'],combat:{},priority:'physique'};
 const l=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});
 expect(()=>validateAdaptiveLedger(l,{excludeSynthetic:true})).not.toThrow();
 const p=l.plans[0],c=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0);
 expect([c(p.weeks[2]),c(p.weeks[3])]).toEqual([94,47]);
 const reviewed=appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,equipment:[...raw.equipment,'overhead-press-ready']},{today:raw.start,confirmed:true});
 expect(()=>validateAdaptiveLedger(reviewed,{excludeSynthetic:true})).not.toThrow();
 expect([c(reviewed.plans[0].weeks[2]),c(reviewed.plans[0].weeks[3])]).toEqual([96,48]);
});

it('validates the new taught push press capability on actual generated plans and rejects missing technique or experience in imported snapshots',async()=>{
 const {emptyAdaptiveLedger,appendAdaptivePlan}=await import('./adaptive-ledger.js');
 const {validateAdaptiveLedger}=await import('./adaptive-backup-schema.js');
 const raw={id:'press-native',version:1,start:'2026-12-28',age:30,days:['mon','wed','fri'],minutes:60,experience:'experienced',equipment:['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready'],combat:{},priority:'power'};
 const l=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});
 expect(()=>validateAdaptiveLedger(l,{excludeSynthetic:true})).not.toThrow();
 const noTick=structuredClone(l);noTick.plans[0].equipment=noTick.plans[0].equipment.filter(e=>e!=='push-press-ready');expect(()=>validateAdaptiveLedger(noTick,{excludeSynthetic:true})).toThrow();
 const noExperience=structuredClone(l);noExperience.plans[0].profile.experience='some';expect(()=>validateAdaptiveLedger(noExperience,{excludeSynthetic:true})).toThrow();
});
