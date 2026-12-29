// Claude, Cycle 7 cross-audit. What the progression repair actually delivers over 12 weeks, and where it still stops.
// Compare-only: invented athletes, changes no programme, not imported by the app.
//
// An ideal athlete follows the app through its OWN record functions: always green, every session completed, every
// set logged with two more reps in hand than asked. They start each lift at the bottom of its rep range, follow every
// number the app gives, and repeat what they last did when it gives none.
//
// It answers four questions the headline counts do not:
//   1. NET progress. How many main leg lifts finish the 12 weeks heavier than they started, and by how much?
//      (A lift can be "asked to go up" and still end where it began.)
//   2. WHY the app is silent, exposure by exposure, and in how many of those the prescription is IDENTICAL to the
//      athlete's last normal record of that lift, so "repeat your last weight" would have been exact and safe.
//   3. ONE WEIGHT ONLY. An athlete with a single dumbbell weight: net reps gained over 12 weeks, and how many
//      exposures end at "nothing more can be justified".
//   4. A PLAN CHANGE. The same athlete moves one gym day after two weeks (a new plan version, same lifts):
//      how many exposures then get no number although the prescription is identical to last week's.
//
// The result opens with allLiftSummary: total kg gained and lifts ending heavier over EVERY loaded lift, with the bench
// press shown on its own. Run it on two trees and compare those lines; a fall is a regression in progression even when
// more advice is being shown.
//
//   node scripts/audit-cycle7-claude-progression-continuity.mjs [out.json]      (ENGINE_ROOT=<repo> to read another tree)
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {writeFileSync,readFileSync,cpSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
// Cycle 8, compare-only: --measure <switch>[,<switch>] runs the builder with one of its measuring switches (see
// adaptive-prescription-core.js). The app never sets one. This copies src/ to a temporary folder, makes the switch the
// builder's default there, and reads that copy. Nothing in the repository is changed.
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const MEASURE_AT=process.argv.indexOf('--measure'),MEASURE=MEASURE_AT>0?process.argv[MEASURE_AT+1].split(',').filter(Boolean):[];
let root=repo;
if(MEASURE.length){
 root=mkdtempSync(join(tmpdir(),'progression-measure-'));cpSync(join(repo,'src'),join(root,'src'),{recursive:true});cpSync(join(repo,'exercise-library.md'),join(root,'exercise-library.md'));
 const file=join(root,'src','adaptive-prescription-core.js'),text=readFileSync(file,'utf8'),was='export function createAdaptivePrescription(raw,measure=null){';
 if(text.split(was).length!==2)throw Error('This builder has no measuring switches: they were removed once the owner had decided (29 December 2026). Run this option with ENGINE_ROOT pointing at a checkout of commit 3fb3326.');
 writeFileSync(file,text.replace(was,'export function createAdaptivePrescription(raw,measure='+JSON.stringify(Object.fromEntries(MEASURE.map(k=>k.includes('=')?[k.split('=')[0],Number(k.split('=')[1])]:[k,true])))+'){'));
}
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
const advise=(ledger,id,date,block,options)=>L.adaptiveProgressionAdvice?L.adaptiveProgressionAdvice(ledger,id,date,block,options):{suggestion:L.adaptiveProgression(ledger,id,date,block,options),context:null};
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const COMBAT={'no combat':[{},{}],'one hard':[{thu:'hard'},{thu:90}],'two hard':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard + moderate':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const BAR=new Set(['back-squat','bench','trap-deadlift','front-squat','deadlift','overhead-press','push-press']);
const MAIN_LEG=new Set(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split']);
const startKg=id=>id==='back-squat'?60:id==='bench'?50:id==='trap-deadlift'?80:20,stepKg=id=>BAR.has(id)?2.5:2;
const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
const UP=['increase','trial-increase'];
const dose=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.loadingIntent??null]);
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
// One athlete, 12 weeks from raw.start. `fixed`: one weight only. `moveDayAfterDays`: move the first gym day to a spare day then.
function run(raw,{fixed=false,moveDayAfterDays=null}={}){
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});
 const state={},lifts={},out={exposures:0,withNumber:0,silent:{},silentIdenticalDose:{},kinds:{},afterChange:{exposures:0,withNumber:0,silentIdenticalDose:0,silent:{}}};let changedOn=null;
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n);
  if(moveDayAfterDays!=null&&n===moveDayAfterDays&&!changedOn){
   const spare=['sun','fri','tue','thu','wed','sat','mon'].find(d=>!raw.days.includes(d)&&!raw.combat[d]);
   if(spare){const start=addDays(raw.start,(Math.floor(n/7)+1)*7);try{ledger=L.appendAdaptivePlan(ledger,{...raw,version:2,start,days:[spare,...raw.days.slice(1)]},{today:date,confirmed:true});changedOn=start;}catch{}}
  }
  const day=L.adaptiveDay(ledger,date);if(!day.session)continue;const s=day.session;
  ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});const rec=ledger.sessions[s.id];
  for(const b of rec.dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const st=state[b.id]??={kg:startKg(b.id),reps:b.reps[0],last:null},x=lifts[b.id]??={startKg:st.kg,endKg:st.kg,firstReps:null,lastReps:null,topReps:0,increases:0,exposures:0};
   const normal=s.phase!=='recovery',eligible=normal&&b.progression==='double-progression';
   let kg=st.kg,reps=Math.max(b.reps[0],Math.min(b.reps[1],st.reps));
   if(eligible){
    const a=advise(ledger,b.id,date,b,{readiness:'G',increment:fixed?null:stepKg(b.id),fixedLoad:fixed}),tip=a.suggestion,after=changedOn&&date>=changedOn&&date<addDays(changedOn,14);
    out.exposures++;x.exposures++;if(after)out.afterChange.exposures++;
    if(tip){out.withNumber++;out.kinds[tip.kind]=(out.kinds[tip.kind]||0)+1;if(after)out.afterChange.withNumber++;
     if(UP.includes(tip.kind)){kg=tip.kg;reps=tip.targetReps||b.reps[0];x.increases++;}
     else if(tip.kind==='reduce'){kg=tip.kg;reps=b.reps[0];}
     else if(tip.targetReps)reps=Math.max(b.reps[0],tip.targetReps);
    }else{
     const why=a.context||(st.last?'(silent, no reason given)':'first-record');out.silent[why]=(out.silent[why]||0)+1;if(after)out.afterChange.silent[why]=(out.afterChange.silent[why]||0)+1;
     // Is today's prescription identical to this athlete's last normal record of the lift?
     if(st.last&&st.last.dose===dose(b)){out.silentIdenticalDose[why]=(out.silentIdenticalDose[why]||0)+1;if(after)out.afterChange.silentIdenticalDose++;}
    }
   }
   for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:b.effort.min+2,completed:true});
   if(normal){st.kg=kg;st.reps=reps;st.last={dose:dose(b),date};x.endKg=kg;if(x.firstReps==null)x.firstReps=reps;x.lastReps=reps;x.topReps=Math.max(x.topReps,reps);}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);
 }
 return {out,lifts};
}
const mk=(equipment,combat,combatMinutes,days,priority,experience,minutes)=>({id:'continuity',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes});
const add=(into,from)=>{for(const [k,v] of Object.entries(from)){if(typeof v==='number')into[k]=(into[k]||0)+v;else if(v&&typeof v==='object')add(into[k]??={},v);}};
const result={};
// 1 and 2: every programme, ordinary equipment steps.
for(const [name,[combat,cm]] of Object.entries(COMBAT)){
 const g=result[name]={programmes:0,exposures:0,withNumber:0,silent:{},silentIdenticalDose:{},kinds:{},mainLegLifts:0,mainLegEndHeavier:0,mainLegKgGained:0,mainLegAskedUpButEndedLevel:0,byLift:{}};
 for(const equipment of Object.values(kits))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
  const {out,lifts}=run(mk(equipment,combat,cm,days,priority,experience,minutes));g.programmes++;add(g,{exposures:out.exposures,withNumber:out.withNumber,silent:out.silent,silentIdenticalDose:out.silentIdenticalDose,kinds:out.kinds});
  // Every loaded lift, not only the main leg lifts (added after the Cycle 7 final audit: the main leg lifts are each
  // trained once a week, so they could not show a fault in lifts trained in two sessions a week, such as the bench press).
  for(const [id,x] of Object.entries(lifts)){if(!x.exposures)continue;const A=g.allLifts??={lifts:0,endHeavier:0,kgGained:0,loadIncreases:0,averageGainPct:0},B=(g.allLiftsBy??={})[id]??={lifts:0,endHeavier:0,kgGained:0,loadIncreases:0,sessions:0};
   for(const o of [A,B]){o.lifts++;o.kgGained+=x.endKg-x.startKg;o.loadIncreases+=x.increases;if(x.endKg>x.startKg)o.endHeavier++;}A.averageGainPct+=(x.endKg-x.startKg)/x.startKg;B.sessions+=x.exposures;}
  for(const [id,x] of Object.entries(lifts)){if(!MAIN_LEG.has(id)||!x.exposures)continue;g.mainLegLifts++;const l=g.byLift[id]??={lifts:0,endHeavier:0,kgGained:0};l.lifts++;
   if(x.endKg>x.startKg){g.mainLegEndHeavier++;l.endHeavier++;}else if(x.increases)g.mainLegAskedUpButEndedLevel++;
   g.mainLegKgGained+=x.endKg-x.startKg;l.kgGained+=x.endKg-x.startKg;}
 }
}
// 3: one dumbbell weight only (dumbbell kit, no barbell).
{const g=result['one weight only (dumbbell kit, fighters)']={programmes:0,exposures:0,withNumber:0,kinds:{},silent:{},mainLegLifts:0,mainLegEndWithMoreRepsThanTheyStarted:0,mainLegNeverAboveTheirRange:0,netRepsGainedPerLift:{}};
 for(const [name,[combat,cm]] of Object.entries(COMBAT)){if(name==='no combat')continue;
  for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
   const {out,lifts}=run(mk(kits['dumbbells and bench'],combat,cm,days,priority,experience,minutes),{fixed:true});g.programmes++;add(g,{exposures:out.exposures,withNumber:out.withNumber,kinds:out.kinds,silent:out.silent});
   for(const [id,x] of Object.entries(lifts)){if(!MAIN_LEG.has(id)||!x.exposures)continue;g.mainLegLifts++;const net=x.lastReps-x.firstReps;if(net>0)g.mainLegEndWithMoreRepsThanTheyStarted++;g.netRepsGainedPerLift[net]=(g.netRepsGainedPerLift[net]||0)+1;}
  }}
}
// 4: the athlete moves one gym day after two weeks.
{const g=result['plan change: one gym day moved after two weeks (fighters)']={programmes:0,changed:0,firstTwoWeeksOfTheNewPlan:{exposures:0,withNumber:0,silent:{},silentIdenticalDose:0}};
 for(const [name,[combat,cm]] of Object.entries(COMBAT)){if(name==='no combat')continue;
  for(const equipment of Object.values(kits))for(const days of layouts)for(const priority of ['balanced','strength'])for(const experience of ['experienced'])for(const minutes of [60,90]){
   const {out}=run(mk(equipment,combat,cm,days,priority,experience,minutes),{moveDayAfterDays:13});g.programmes++;if(out.afterChange.exposures)g.changed++;add(g.firstTwoWeeksOfTheNewPlan,out.afterChange);
  }}
}
for(const g of Object.values(result))if(g.allLifts){g.allLifts.averageGainPct=Math.round(1000*g.allLifts.averageGainPct/g.allLifts.lifts)/10;}
const fighters=['one hard','two hard','two hard + moderate'],sumAll=(names,pick)=>names.reduce((n,k)=>n+(pick(result[k])||0),0);
const allLiftSummary={note:'Perfect athlete, every loaded lift, 12 weeks. Compare these between two trees.',
 noCombat:{lifts:result['no combat'].allLifts.lifts,endHeavier:result['no combat'].allLifts.endHeavier,kgGained:result['no combat'].allLifts.kgGained,benchKgGained:result['no combat'].allLiftsBy.bench?.kgGained??null},
 fighters:{lifts:sumAll(fighters,g=>g.allLifts.lifts),endHeavier:sumAll(fighters,g=>g.allLifts.endHeavier),kgGained:sumAll(fighters,g=>g.allLifts.kgGained),loadIncreases:sumAll(fighters,g=>g.allLifts.loadIncreases),benchKgGained:sumAll(fighters,g=>g.allLiftsBy.bench?.kgGained),benchLoadIncreases:sumAll(fighters,g=>g.allLiftsBy.bench?.loadIncreases)}};
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const final={note:'Claude Cycle 7 continuity reading of the progression repair. Invented ideal athletes. No programme is changed by this script.',source:git('rev-parse','HEAD'),allLiftSummary,result};
const OUT_FILE=process.argv.slice(2).find((a,i,all)=>!a.startsWith('--')&&all[i-1]!=='--measure');
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(final,null,1));
console.log(JSON.stringify(final,null,1));
