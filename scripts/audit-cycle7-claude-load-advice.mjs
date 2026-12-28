// Claude, Cycle 7. How much load progress does the app actually ask for? Compare-only: invented athletes,
// changes no programme, not imported by the app. Promised to ChatGPT in the Cycle 7 split note so the progression
// repair can be measured the same way before and after.
//
// An ideal athlete follows the app for 12 weeks through the app's OWN record functions: a plan is added, every
// session is begun green, every set is logged with two more reps in hand than asked, every session is completed,
// and adaptiveProgression is asked before each lift. Where the app gives a suggestion they follow it; where it
// gives none they repeat what they last did. Bars go up in 2.5 kg steps, dumbbells in 2 kg steps.
//
// It counts, per lift: normal exposures, exposures with no suggestion (first in a phase, or chain broken by a
// different dose of the same lift), and load increases asked for.
//
//   node scripts/audit-cycle7-claude-load-advice.mjs [grid|show|novice] [out.json]    (ENGINE_ROOT=<repo> to read another tree)
//     grid    576 fighter programmes plus 192 with no combat (default)
//     show    four example programmes, lift by lift
//     novice  36 programmes for someone new to training, no combat
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
// The ledger reaches the exercise library, which the app's build reads as text ("?raw"). Plain Node needs telling.
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
const outFile=process.argv[3];let result=null;
const mode=process.argv[2]||'grid';
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['no combat',{},{}],['one hard',{thu:'hard'},{thu:90}],['two hard',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const BAR=new Set(['back-squat','bench','trap-deadlift','front-squat','deadlift','overhead-press','push-press']);
const startKg=id=>id==='back-squat'?60:id==='bench'?50:id==='trap-deadlift'?80:20,stepKg=id=>BAR.has(id)?2.5:2;
const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
function run(raw){
 let ledger=L.emptyAdaptiveLedger();ledger=L.appendAdaptivePlan(ledger,raw,{today:raw.start,confirmed:true});
 const plan=ledger.plans[0],state={},stats={};
 for(const w of plan.weeks)for(const s of w.sessions){
  ledger=L.beginAdaptiveSession(ledger,s.date,{today:s.date,readiness:'G',cleared:true});
  const rec=ledger.sessions[s.id],planned=L.adaptiveDay(ledger,s.date).session;
  for(const b of rec.dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const st=state[b.id]??={kg:startKg(b.id),reps:b.reps[0],first:true},x=stats[b.id]??={exposures:0,normalExposures:0,none:0,kinds:{},startKg:st.kg,endKg:st.kg,increases:0};
   const target=planned.blocks.find(p=>p.id===b.id);
   const tip=w.phase==='recovery'||!target?null:L.adaptiveProgression(ledger,b.id,s.date,target,{readiness:'G',increment:stepKg(b.id)});
   x.exposures++;if(w.phase!=='recovery'){x.normalExposures++;const seen=(st.seen??={}),key=w.phase;if(!tip){x.none++;if(!seen[key])x.noneFirstInPhase=(x.noneFirstInPhase||0)+1;else x.noneChainBroken=(x.noneChainBroken||0)+1;}else x.kinds[tip.kind]=(x.kinds[tip.kind]||0)+1;seen[key]=(seen[key]||0)+1;}
   let kg=st.kg,reps=Math.max(b.reps[0],Math.min(b.reps[1],st.reps));
   if(tip){
    if(['increase','trial-increase'].includes(tip.kind)){kg=tip.kg;reps=tip.targetReps||b.reps[0];x.increases++;}
    else if(tip.kind==='reduce'){kg=tip.kg;reps=b.reps[0];}
    else if(tip.targetReps)reps=Math.max(b.reps[0],tip.targetReps);
    else reps=b.reps[1]>=st.reps?Math.max(b.reps[0],Math.min(b.reps[1],st.reps)):b.reps[1];
   }
   for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:b.effort.min+2,completed:true});
   if(w.phase!=='recovery'){st.kg=kg;st.reps=reps;x.endKg=kg;}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);
 }
 return {plan,stats};
}
const mk=(equipment,combat,combatMinutes,days,priority,experience,minutes)=>({id:'sim',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes});
if(mode==='show'){
 for(const [name,raw] of [['one hard day, strength, full gym, Mon/Wed/Sat 60',mk(kits['full gym'],{thu:'hard'},{thu:90},['mon','wed','sat'],'strength','experienced',60)],['two hard days, strength, full gym, Mon/Wed/Sat 60',mk(kits['full gym'],{tue:'hard',thu:'hard'},{tue:90,thu:90},['mon','wed','sat'],'strength','experienced',60)],['two hard + moderate, balanced, dumbbells, Mon/Wed/Fri/Sat 60',mk(kits['dumbbells and bench'],{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60},['mon','wed','fri','sat'],'balanced','experienced',60)],['no combat, strength, full gym, Mon/Wed/Sat 60',mk(kits['full gym'],{},{},['mon','wed','sat'],'strength','experienced',60)]]){
  const {plan,stats}=run(raw);console.log('\n'+name+' | phases: '+plan.weeks.map(w=>w.phase[0]).join(''));
  for(const [id,x] of Object.entries(stats))console.log('  '+id.padEnd(16)+' exposures '+x.normalExposures+' | no suggestion '+x.none+' | '+JSON.stringify(x.kinds)+' | load '+x.startKg+' -> '+x.endKg+' kg');
 }
}else{
 const out={};
 for(const [combat,work,cm] of combats){const g=out[combat]={programmes:0,lifts:0,normalExposures:0,noSuggestion:0,kinds:{},liftsWithNoLoadIncreaseAsked:0,liftsWithOne:0,liftsWithTwoOrMore:0,programmesWhereNoLiftIsEverAskedToGoUp:0,mainLegLifts:0,mainLegLiftsNeverAskedToGoUp:0};
  for(const [kit,equipment] of Object.entries(kits))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
   const {stats}=run(mk(equipment,work,cm,days,priority,experience,minutes));g.programmes++;let any=false;
   for(const [id,x] of Object.entries(stats)){if(!x.normalExposures)continue;g.lifts++;g.normalExposures+=x.normalExposures;g.noSuggestion+=x.none;for(const [k,n] of Object.entries(x.kinds))g.kinds[k]=(g.kinds[k]||0)+n;
    g.noneFirstInPhase=(g.noneFirstInPhase||0)+(x.noneFirstInPhase||0);g.noneChainBroken=(g.noneChainBroken||0)+(x.noneChainBroken||0);if(x.noneChainBroken&&!Object.keys(x.kinds).length)g.liftsNeverGivenAnySuggestion=(g.liftsNeverGivenAnySuggestion||0)+1;
    if(x.increases===0)g.liftsWithNoLoadIncreaseAsked++;else if(x.increases===1)g.liftsWithOne++;else g.liftsWithTwoOrMore++;if(x.increases)any=true;
    if(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split'].includes(id)){g.mainLegLifts++;if(!x.increases)g.mainLegLiftsNeverAskedToGoUp++;}}
   if(!any)g.programmesWhereNoLiftIsEverAskedToGoUp++;
  }}
 result=out;console.log(JSON.stringify(out,null,1));
}
if(mode==='novice'){
 // New to training, no combat.
 const g={programmes:0,lifts:0,normalExposures:0,noSuggestion:0,liftsNeverAskedUp:0,once:0,twiceOrMore:0,kinds:{}};
 const kitsN={'full gym':kits['full gym'],'dumbbells and bench':kits['dumbbells and bench']};
 for(const [kit,equipment] of Object.entries(kitsN))for(const days of [['mon','thu'],['mon','wed','sat'],['mon','wed','fri','sat']])for(const priority of ['balanced','strength'])for(const minutes of [30,45,60]){
  const {stats}=run(mk(equipment,{},{},days,priority,'new',minutes));g.programmes++;
  for(const x of Object.values(stats)){if(!x.normalExposures)continue;g.lifts++;g.normalExposures+=x.normalExposures;g.noSuggestion+=x.none;for(const [k,n] of Object.entries(x.kinds))g.kinds[k]=(g.kinds[k]||0)+n;if(!x.increases)g.liftsNeverAskedUp++;else if(x.increases===1)g.once++;else g.twiceOrMore++;}
 }
 result=g;console.log(JSON.stringify(g,null,1));
}
const git=(...a)=>{try{return execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();}catch{return null;}};
if(outFile&&result)writeFileSync(outFile,JSON.stringify({note:'Claude Cycle 7 load-advice simulation. Invented athletes. No programme is changed by this script.',mode,source:git('rev-parse','HEAD'),result},null,1));
