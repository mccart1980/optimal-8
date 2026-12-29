// Compare-only: invented athlete backups, not imported by the app.
// Exercise actual plan creation, JSON export/import, dated workout selection,
// and a workout started using Cycle 7's own ledger, then reopened on Cycle 8.
// Pass a checked-out Cycle 7 directory and an optional JSON output filename.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const [baseArg,out]=process.argv.slice(2);
if(!baseArg)throw Error('Pass the Cycle 7 checkout directory.');
const base=resolve(baseArg);
const sha=root=>execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(sha(base),'90f2062660863e7717c9dcfbc84f0157febc6822');
const mod=(root,name)=>import(pathToFileURL(root+'/src/'+name));
const [newL,oldL,newBackup,oldBackup,newCore,offer]=await Promise.all([
 mod(repo,'adaptive-ledger.js'),mod(base,'adaptive-ledger.js'),mod(repo,'adaptive-backup-schema.js'),mod(base,'adaptive-backup-schema.js'),
 mod(repo,'adaptive-prescription-core.js'),mod(repo,'adaptive-availability-option.js')]);
const days=['mon','tue','wed','thu','fri','sat','sun'],prev=d=>days[(days.indexOf(d)+6)%7],next=d=>days[(days.indexOf(d)+1)%7];
const combos=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++)combos.push([days[a],days[b],days[c]]);
const kits=[['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']];
const json=x=>JSON.parse(JSON.stringify(x));
const result={source:sha(repo),baseline:sha(base),candidateProfiles:0,acceptedSwaps:0,oldBackupAccepted:0,newBackupAccepted:0,allSessionsIdentical:0,oldWorkoutStarted:0,oldSetLogged:0,oldProfilePlacementRejected:0,newBackupWithOldWorkoutAccepted:0,errors:[]};
for(const hard of combos)for(const gym of combos){
 if(!gym.some(d=>!hard.includes(d)&&hard.includes(prev(d))&&!hard.includes(next(d)))||!gym.some(d=>hard.includes(prev(d))&&hard.includes(next(d))))continue;
 for(const equipment of kits)for(const minutes of [30,45,60,90])for(const priority of ['balanced','strength','power','engine']){
  const raw={id:'athlete-local',version:1,start:'2026-12-28',age:30,days:gym,minutes,equipment,priority,experience:'some',combat:Object.fromEntries(hard.map(d=>[d,'hard'])),combatMinutes:Object.fromEntries(hard.map(d=>[d,90]))};
  result.candidateProfiles++;
  const ordinary=newCore.createAdaptivePrescription(raw),choice=offer.liftAfterHardDayOffer(raw,ordinary);
  if(!choice)continue;
  result.acceptedSwaps++;
  try{
   const ledger=newL.appendAdaptivePlan(newL.emptyAdaptiveLedger(),{...raw,liftAfterHardDay:true},{today:raw.start,confirmed:true});
   const saved=ledger.plans[0];
   assert.equal(saved.liftAfterHardDay,true);assert.deepEqual(saved.profile,ordinary.profile);
   const backup={schema:1,revision:1,ledger};
   const before=JSON.stringify(backup);
   const restored=newBackup.validateAdaptiveBackup(json(backup));result.newBackupAccepted++;
   assert.equal(JSON.stringify(restored),before);
   const old=oldBackup.validateAdaptiveBackup(json(backup));result.oldBackupAccepted++;
   assert.equal(JSON.stringify(old),before);
   // Deliberately restore the old field placement: Cycle 7 must refuse it.
   const wrong=json(backup);wrong.ledger.plans[0].profile.liftAfterHardDay=true;delete wrong.ledger.plans[0].liftAfterHardDay;
   assert.throws(()=>oldBackup.validateAdaptiveBackup(wrong),/Invalid adaptive workout records/);result.oldProfilePlacementRejected++;
   for(const week of saved.weeks)for(const s of week.sessions){
    assert.deepEqual(oldL.adaptiveDay(old.ledger,s.date).session,s);
    assert.deepEqual(newL.adaptiveDay(restored.ledger,s.date).session,s);
   }
   result.allSessionsIdentical++;
   // Exercise the actual old workout start and new backup read, not just profile equality.
   const date=saved.weeks[0].sessions.find(s=>s.day===choice.to).date;
   const oldStarted=oldL.beginAdaptiveSession(old.ledger,date,{today:date,readiness:'G',cleared:true});
   const record=Object.values(oldStarted.sessions)[0];assert.equal(record.date,date);
   assert.deepEqual(record.dose.blocks,oldL.adaptiveDay(old.ledger,date).session.blocks);
   result.oldWorkoutStarted++;
   const b=record.dose.blocks.find(x=>x.sets&&x.reps&&!x.unloaded);assert.ok(b);
   const logged=oldL.logAdaptiveSet(oldStarted,record.id,{exerciseId:b.id,index:0,kg:20,reps:b.reps[0],rir:4,completed:true});result.oldSetLogged++;
   const oldResaved=oldBackup.validateAdaptiveBackup(json({schema:1,revision:2,ledger:logged}));assert.deepEqual(oldResaved.ledger,logged);
   const returned=newBackup.validateAdaptiveBackup(json(oldResaved));
   assert.deepEqual(returned.ledger,logged);assert.equal(returned.ledger.plans[0].liftAfterHardDay,true);
   result.newBackupWithOldWorkoutAccepted++;
  }catch(e){result.errors.push({hard,gym,minutes,priority,kit:equipment[0],reason:e.message.slice(0,300)});}
 }
}
console.log(JSON.stringify(result,null,2));if(out)writeFileSync(out,JSON.stringify(result,null,2)+'\n');
if(!result.acceptedSwaps||result.errors.length)process.exitCode=1;
