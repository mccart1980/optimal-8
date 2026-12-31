import {it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {WEEKDAYS} from './adaptive-schedule.js';
import {exerciseAvailable,ADAPTIVE_CATALOG} from './adaptive-catalog.js';
import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
import legacy from '../accounts-dev/adaptive-backup-fixture.json';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession,adaptiveProgression} from './adaptive-ledger.js';
const gear=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','bike','medball','wall','space'];
const input=(over={})=>({id:'strength-fixture',version:1,start:'2026-12-28',age:30,days:['mon','tue','thu','sat'],minutes:60,priority:'strength',experience:'experienced',equipment:gear,combat:{},...over});
const patterns=['squat','hinge','push','pull','trunk'];
const sets=w=>Object.fromEntries(patterns.map(p=>[p,w.sessions.flatMap(s=>s.blocks).filter(b=>b.pattern===p).reduce((n,b)=>n+(b.sets||0),0)]));
const actualVisits=w=>w.sessions.filter(s=>s.blocks.some(b=>b.kind==='strength'));
const check=(p)=>{for(const w of p.weeks)for(const s of w.sessions){
 expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);expect(s.plannedMinutes).toBe(s.warmUpMinutes+s.setupBufferMinutes+s.coolDownMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0));
 for(const b of s.blocks){expect(exerciseAvailable(ADAPTIVE_CATALOG.find(e=>e.id===b.id),p.equipment)).toBe(true);if(b.sets){expect(b.restSeconds).toBeGreaterThanOrEqual(60);const work=b.holdSeconds?b.holdSeconds*2:b.distanceM?60:b.reps[1]*4*(b.unilateral?2:1);expect(b.minutes*60).toBeGreaterThanOrEqual(b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*work+(b.sets-1)*b.restSeconds);}}
 if(w.phase==='recovery')expect(s.blocks.filter(b=>b.effort.method==='rir').every(b=>b.effort.min>=4&&b.progression==='hold')).toBe(true);
 if(s.blocks.some(b=>b.kind==='strength'))expect(s.blocks.some(b=>b.pattern==='trunk')).toBe(true);
 const i=s.blocks.findIndex(b=>b.kind==='aerobic');if(i>=0)expect(s.blocks.slice(i+1).every(b=>!b.sets)).toBe(true);
}};
it('experienced 4x60 uses three actual strength exposures and 6x90 adds controlled support; novice and some experience receive different loading',()=>{
 const p4=createAdaptivePrescription(input()),p6=createAdaptivePrescription(input({days:WEEKDAYS.slice(0,6),minutes:90}));
 const n4=createAdaptivePrescription(input({experience:'new'})),n6=createAdaptivePrescription(input({experience:'new',days:WEEKDAYS.slice(0,6),minutes:90}));
 const some=createAdaptivePrescription(input({experience:'some'}));
 for(const p of [p4,p6,n4,n6,some])check(p);
 expect(sets(p4.weeks[0])).toEqual({squat:7,hinge:7,push:8,pull:8,trunk:5});
 // Cycle 10: the two hard 90-minute visits each take one lower-body supporting lift in their spare time (two sets each).
 expect(sets(p6.weeks[0])).toEqual({squat:9,hinge:9,push:10,pull:10,trunk:8});
 expect(sets(p6.weeks[4]).squat).toBeGreaterThan(sets(p6.weeks[0]).squat);
 expect(sets(n4.weeks[0])).toEqual({squat:4,hinge:4,push:4,pull:4,trunk:4});expect(sets(n6.weeks[0])).toEqual(sets(n4.weeks[0]));
 for(const [p,count] of [[p4,3],[p6,4],[n4,2],[n6,2],[some,3]])for(const w of p.weeks.filter(w=>w.phase!=='recovery'))expect(actualVisits(w)).toHaveLength(count);
 expect(p6.weeks[0].sessions.find(s=>s.kind==='strength-support').blocks.filter(b=>b.effort.method==='rir').every(b=>b.effort.min>=4&&b.sets<=2&&b.progression==='hold')).toBe(true);
 expect(focusDelivery(p4).text).toMatch(/Actual strength visits: 3/);expect(focusDelivery(p6).text).toMatch(/Actual strength visits: 4/);
});
it('trained heavy primary and moderate secondary are distinct actual exposures, with lower compound reps and 180s rest, no heavy rows or forced testing',()=>{
 const p=createAdaptivePrescription(input()),build=p.weeks[4],foundation=p.weeks[0],consolidate=p.weeks[8],recover=p.weeks[3];check(p);
 const heavy=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.loadingIntent==='primary-strength');
 expect(heavy(foundation).every(b=>b.reps[0]===5&&b.effort.min===3&&b.restSeconds===180)).toBe(true);
 expect(heavy(build).map(b=>b.id).sort()).toEqual(['back-squat','bench','trap-deadlift']);
 expect(heavy(build).every(b=>b.reps[0]===4&&b.reps[1]===6&&b.effort.min===2&&b.restSeconds>=180&&b.rampPrep.reduce((n,r)=>n+r.seconds,0)>=300)).toBe(true);
 expect(heavy(consolidate).every(b=>b.reps[0]===3&&b.reps[1]===5)).toBe(true);expect(heavy(recover)).toHaveLength(0);expect(Object.values(sets(recover)).every((n,i)=>n<Object.values(sets(build))[i])).toBe(true);
 const a=build.sessions.find(s=>s.kind==='full-body-a'),c=build.sessions.find(s=>s.kind==='full-body-c');expect(c.stress).toBe('moderate');
 for(const id of ['back-squat','bench']){const main=a.blocks.find(b=>b.id===id),secondary=c.blocks.find(b=>b.id===id);expect(secondary.loadingIntent).toBe('secondary-strength');expect(secondary.reps[0]).toBeGreaterThan(main.reps[0]);expect(secondary.effort.min).toBeGreaterThan(main.effort.min);}
 expect(build.sessions.flatMap(s=>s.blocks).filter(b=>b.pattern==='pull').every(b=>b.reps[0]>=6&&b.restSeconds<180)).toBe(true);
 const some=createAdaptivePrescription(input({experience:'some'}));expect(some.weeks[4].sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength').every(b=>b.reps[0]>=5&&b.effort.min>=3&&b.loadingIntent!=='primary-strength')).toBe(true);
 const novice=createAdaptivePrescription(input({experience:'new'}));expect(novice.weeks[4].sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='strength').every(b=>b.reps[0]>=8&&b.effort.min>=3&&b.loadingIntent!=='primary-strength')).toBe(true);
});
it('withholds extra trained strength roles and heavy loading under demanding combat, limited time or unsupported equipment',()=>{
 for(const overrides of [{combat:{tue:'hard'}},{combat:Object.fromEntries(WEEKDAYS.map(d=>[d,'moderate']))},{minutes:30},{equipment:[]}]){
  const p=createAdaptivePrescription(input({...overrides,days:WEEKDAYS.slice(0,6)}));check(p);
  expect(p.weeks.every(w=>w.sessions.flatMap(s=>s.blocks).every(b=>b.loadingIntent!=='primary-strength'))).toBe(true);
  if(overrides.combat||overrides.minutes)expect(p.weeks.every(w=>w.sessions.every(s=>!['full-body-c','strength-support'].includes(s.kind)))).toBe(true);
 }
});
it('compares repeated trained exposure only across successful distinct-role records, never bypasses a missed secondary set',()=>{
 const raw=input(),start=raw.start;let l=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
 const first=l.plans[0].weeks[0].sessions,main=first.find(s=>s.kind==='full-body-a'),c=first.find(s=>s.kind==='full-body-c'),next=l.plans[0].weeks[1].sessions.find(s=>s.kind==='full-body-a'),block=next.blocks.find(b=>b.id==='bench');
 const done=(ledger,s,miss=false)=>{let out=beginAdaptiveSession(ledger,s.date,{today:s.date,readiness:'G',cleared:true});for(const b of s.blocks){if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:80,reps:b.reps?(miss&&b.id==='bench'?b.reps[0]-1:b.reps[1]):null,rir:4,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}else out=logAdaptiveBlock(out,s.id,{exerciseId:b.id,seconds:60,completed:true});}return completeAdaptiveSession(out,s.id);};
 l=done(l,main);
 // A third planned bench exposure cannot be silently treated as completed.
 const missing=done(l,c);expect(adaptiveProgression(missing,'bench',next.date,block,{increment:2.5})).toBeNull();
 l=done(l,first.find(s=>s.kind==='full-body-b'));const successful=done(l,c),missed=done(l,c,true);
 expect(adaptiveProgression(successful,'bench',next.date,block,{increment:2.5})).toEqual({kind:'increase',kg:82.5});
 expect(adaptiveProgression(missed,'bench',next.date,block,{increment:2.5})).toBeNull();
 expect(validateAdaptiveBackup({schema:1,revision:1,ledger:successful})).toBeTruthy();expect(validateAdaptiveBackup(legacy)).toEqual(legacy);
});

it('offers a controlled vertical press on a suitable long strength or support visit only when pain-free overhead ability is confirmed',()=>{
 const equipment=['barbell','rack','bench-flat','dumbbells','overhead-press-ready','barbell-technique-ready','space','bike'];
 const p=createAdaptivePrescription(input({days:WEEKDAYS.slice(0,6),minutes:90,equipment}));
 const found=p.weeks[0].sessions.flatMap(s=>s.blocks).filter(b=>b.id==='overhead-press');expect(found.length).toBeGreaterThanOrEqual(1);
 expect(found.every(b=>b.sets<=2&&b.effort.min>=3&&b.loadingIntent!=='primary-strength'&&b.restSeconds>=90)).toBe(true);
 for(const w of p.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(s.minutes);
 const noReady=createAdaptivePrescription(input({days:WEEKDAYS.slice(0,6),minutes:90,equipment:equipment.filter(g=>g!=='overhead-press-ready')}));
 expect(noReady.weeks.flatMap(w=>w.sessions).flatMap(s=>s.blocks).every(b=>b.id!=='overhead-press')).toBe(true);
});
