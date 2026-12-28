// Compare only: exact frozen C6 functions; no production changes. Node wrapper
// exposes the same pure generator and actual record functions, no raw Vite import.
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const arg=(n,f)=>{const i=process.argv.indexOf(n);return i<0?f:process.argv[i+1];};
const ref=arg('--ref',null),out=arg('--out','cycle7-progression.json'),fixedOption=process.argv.includes('--fixed'),allCohorts=process.argv.includes('--all-cohorts'),shortGrid=process.argv.includes('--short-grid');
if(ref&&!/^[0-9a-f]{7,40}$/.test(ref))throw Error('Use an exact Git SHA.');
const git=(...a)=>execFileSync('git',a,{encoding:'utf8'});
const temp=mkdtempSync(join(tmpdir(),'cycle7-progression-'));
writeFileSync(join(temp,'package.json'),'{"type":"module"}');
for(const name of ['adaptive-ledger','adaptive-records','adaptive-plan-identity','adaptive-prescription-core','adaptive-schedule','adaptive-focus-delivery','adaptive-coaching-cues','adaptive-catalog'])writeFileSync(join(temp,name+'.js'),ref?git('show',ref+':src/'+name+'.js'):readFileSync('src/'+name+'.js','utf8'));
// The actual app wrapper validates the catalogue then calls these exact pure
// functions; CI covers the wrapper and the real UI. No record code replaced.
writeFileSync(join(temp,'adaptive-prescription.js'),"export {createAdaptivePrescription,doseForReadiness,suggestProgress} from './adaptive-prescription-core.js';");
const {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,adaptiveProgression,adaptiveProgressionAdvice,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession}=await import(pathToFileURL(join(temp,'adaptive-ledger.js')));
const {ADAPTIVE_CATALOG}=await import(pathToFileURL(join(temp,'adaptive-catalog.js')));
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const kits=[full,['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']];
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combat=[{thu:'hard'},{tue:'hard',thu:'hard'},{tue:'hard',thu:'hard',sat:'moderate'}];
const ex=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
const loaded=b=>b.sets&&b.reps&&['strength','accessory'].includes(b.kind)&&!b.unloaded&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id)&&b.effort?.method==='rir';
const main=b=>b.kind==='strength'&&['squat','hinge'].includes(b.pattern);
const defaultLoad=b=>ex.get(b.id)?.gear.includes('dumbbells')?20:b.id==='trap-deadlift'?80:b.id==='back-squat'?60:50;
const step=b=>ex.get(b.id)?.gear.includes('dumbbells')?2:2.5;
const blank=()=>({programmes:0,lifts:0,eligibleExposures:0,loadedExposures:0,priorCompatibleExposures:0,firstEver:0,phaseFirst:0,holdPolicy:0,noPrior:0,unrecommended:0,currentAdvice:0,firstGuidance:0,reviews:0,numericAdvice:0,noAdviceLifts:0,noLoadIncreaseLifts:0,mainLifts:0,mainNeverIncrease:0,programmesNeverIncrease:0,confirmedRepSteps:0,repProgressLifts:0,mainAnyProgression:0,mainFixedProgression:0,mainFixedLifts:0,tempoTrials:0,kinds:{}});
const rows=[];
function run(raw,g){
 let ledger=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true}),map=new Map(),prev=new Map(),previousSame=new Map(),programmeIncrease=0;
 const plan=ledger.plans[0];
 for(const w of plan.weeks)for(const sess of w.sessions){
  const s=adaptiveDay(ledger,sess.date).session;
  let l=beginAdaptiveSession(ledger,s.date,{today:s.date,readiness:'G',cleared:true});
  for(const b of s.blocks){
   if(b.sets){
    const tracked=loaded(b),past=prev.get(b.id),normal=w.phase!=='recovery',eligible=tracked&&normal&&b.progression==='double-progression',fixed=fixedOption&&raw.equipment.includes('dumbbells')&&!raw.equipment.includes('barbell')&&ex.get(b.id)?.gear.includes('dumbbells'),doseKey=JSON.stringify([b.id,b.variant,b.kind,b.sets,b.reps,b.restSeconds,b.effort,b.loadingIntent,s.kind]),same=previousSame.get(doseKey);
    let advice=null,weight=tracked?(past?.weight??defaultLoad(b)):b.unloaded?0:null,reps=b.reps?.[1]??null,rir=b.effort?.method==='rir'?Math.min(10,b.effort.min+2):null;
    if(tracked&&normal){let t=map.get(b.id);if(!t){t={advice:0,inc:0,rep:0,main:main(b),fixed};map.set(b.id,t)}g.loadedExposures++;
     if(eligible){g.eligibleExposures++;const details=adaptiveProgressionAdvice?.(ledger,b.id,s.date,b,{increment:fixed?null:step(b),fixedLoad:fixed});const a=details?.suggestion??(details?.context&&details.context!=='first-record'?{kind:'context-review',kg:null,reason:details.context}:adaptiveProgression(ledger,b.id,s.date,b,{increment:fixed?null:step(b),fixedLoad:fixed}));advice=a;if(details?.context==='first-record')g.firstGuidance++;if(a){if(a.kind==='context-review')g.reviews++;else g.numericAdvice++;g.currentAdvice++;t.advice++;g.kinds[a.kind]=(g.kinds[a.kind]||0)+1;if(['increase','trial-increase'].includes(a.kind)){weight=a.kg;reps=a.targetReps??b.reps[0];programmeIncrease++;t.inc++;}else if(Number.isFinite(a.kg)){weight=a.kg;reps=a.targetReps??reps;}}else{g.unrecommended++;if(!past)g.firstEver++;else if(past.phase!==w.phase)g.phaseFirst++;else g.noPrior++;}}
     else g.holdPolicy++;
    }
    // Ideal simulation repeats last actual reps if within prescribed band; no fabricated increase beyond recommendation.
    if(tracked&&past&&eligible&&(!advice||advice.kind==='context-review')&&past.reps!=null)reps=Math.max(b.reps[0],Math.min(reps,past.reps));
    for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,s.id,{exerciseId:b.id,index:i,kg:weight,reps,rir,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});
    if(tracked&&normal){
     const t=map.get(b.id);
     if(advice&&['reps','bridge-reps','fixed-reps'].includes(advice.kind)&&same&&same.weight===weight&&reps>same.reps){t.rep++;g.confirmedRepSteps++;}
     if(advice?.kind==='bridge-tempo')g.tempoTrials++;
     prev.set(b.id,{weight,reps,phase:w.phase});previousSame.set(doseKey,{weight,reps});
    }
   }else if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=logAdaptiveInterval(l,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
   else l=logAdaptiveBlock(l,s.id,{exerciseId:b.id,seconds:Math.max(1,b.minutes*60),completed:true});
  }
  ledger=completeAdaptiveSession(l,s.id);
 }
 g.programmes++;g.lifts+=map.size;g.noAdviceLifts+=[...map.values()].filter(t=>t.advice===0).length;g.noLoadIncreaseLifts+=[...map.values()].filter(t=>t.inc===0).length;g.mainLifts+=[...map.values()].filter(t=>t.main).length;g.mainNeverIncrease+=[...map.values()].filter(t=>t.main&&t.inc===0).length;g.programmesNeverIncrease+=+(programmeIncrease===0);g.repProgressLifts+=[...map.values()].filter(t=>t.rep>0).length;g.mainAnyProgression+=[...map.values()].filter(t=>t.main&&(t.inc>0||t.rep>0)).length;g.mainFixedProgression+=[...map.values()].filter(t=>t.fixed&&t.main&&t.rep>0).length;g.mainFixedLifts+=[...map.values()].filter(t=>t.fixed&&t.main).length;
}
const result={source:ref||git('rev-parse','HEAD').trim(),tree:git('rev-parse',(ref||'HEAD')+'^{tree}').trim(),worktreeDirty:ref?false:!!git('status','--short').trim(),fixedWeight:fixedOption,method:'Independent ideal synthetic athlete, exact actual ledger and record functions, no clinical outcome. Counts explicit hold-only separately from eligible double progression. Not expected to exactly match Claude local unpublished simulation.',groups:{}};
let n=0;
const cohorts=[...combat.map(c=>({label:JSON.stringify(c),c,experience:['some','experienced']})),...(allCohorts?[{label:'no-combat-trained',c:{},experience:['some','experienced']},{label:'no-combat-novice',c:{},experience:['new']}]:[])];
if(!shortGrid)for(const cohort of cohorts){const {c,label}=cohort,g=result.groups[label]=blank();for(const e of kits)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of cohort.experience)for(const minutes of [45,60,90]){
 run({id:'progression-'+(++n),version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment:e,combat:c,combatMinutes:Object.fromEntries(Object.entries(c).map(([k,v])=>[k,v==='hard'?90:60]))},g);
 } console.log(label,g);}
if(shortGrid){
 const W=['mon','tue','wed','thu','fri','sat','sun'];
 const calendars=[{tue:'hard',thu:'hard',sat:'moderate'},{tue:'hard',fri:'hard',sun:'moderate'},{fri:'hard',sun:'hard',tue:'moderate'},{mon:'hard',wed:'hard',fri:'moderate'}];
 for(const c of calendars){const g=result.groups[JSON.stringify(c)]=blank();
  for(const e of kits)for(let i=0;i<7;i++)for(let j=i+1;j<7;j++)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced']){
   const days=[W[i],W[j]],minutes={[days[0]]:30,[days[1]]:45};
   run({id:'progression-'+(++n),version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment:e,combat:c,combatMinutes:Object.fromEntries(Object.entries(c).map(([k,v])=>[k,v==='hard'?90:60]))},g);
  }
  console.log(JSON.stringify(c),g);
 }
}
writeFileSync(out,JSON.stringify(result,null,2));rmSync(temp,{recursive:true,force:true});
