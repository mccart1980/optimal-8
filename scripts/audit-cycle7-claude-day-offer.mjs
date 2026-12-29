// Claude, Cycle 7. Audit of the app's optional "try another gym day" offer (alternativeGymDay).
// Invented athletes only. Changes no programme. Not imported by the app.
//
// For every programme in three grids it asks the app's own function for its offer, then RE-MEASURES the two
// programmes with separate code written here, and checks that:
//   - nothing the offer calls protected falls in any normal week (loaded leg, pressing, trunk sets, explosive reps);
//   - there is no extra hard gym visit, the low-stress day is kept, and every session fits its time;
//   - every loss this script can find is one the offer states, with the same numbers (undisclosed must be 0);
//   - every gain the offer states is real.
//   - every exercise that has fewer sets in any week is on the offer's list of swaps, with the same numbers,
//     and no exercise vanishes from a week it was in.
// Squat-type and deadlift-type leg work are counted apart (ChatGPT's cross-audit finding).
//
// Run: node scripts/audit-cycle7-claude-day-offer.mjs [out.json]      (ENGINE_ROOT=<repo> to read another tree)
//
// Cycle 8, compare-only: --measure <switch>[,<switch>] asks what the offers WOULD be if the builder ran with one of its
// measuring switches (see fighterSparePower). The app never sets a switch, and the offer code has no way to pass one,
// so this copies src/ to a temporary folder, makes the switch the builder's default there, and reads that copy.
// Nothing in the repository is changed.
import {pathToFileURL} from 'node:url';
import {writeFileSync,readFileSync,cpSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const MEASURE_AT=process.argv.indexOf('--measure'),MEASURE=MEASURE_AT>0?process.argv[MEASURE_AT+1].split(',').filter(Boolean):[];
let root=repo;
if(MEASURE.length){
 root=mkdtempSync(join(tmpdir(),'day-offer-measure-'));cpSync(join(repo,'src'),join(root,'src'),{recursive:true});
 const file=join(root,'src','adaptive-prescription-core.js'),text=readFileSync(file,'utf8'),was='export function createAdaptivePrescription(raw,measure=null){';
 if(text.split(was).length!==2)throw Error('This builder has no measuring switches: they were removed once the owner had decided (29 December 2026). Run this option with ENGINE_ROOT pointing at a checkout of commit 3fb3326.');
 writeFileSync(file,text.replace(was,'export function createAdaptivePrescription(raw,measure='+JSON.stringify(Object.fromEntries(MEASURE.map(k=>k.includes('=')?[k.split('=')[0],Number(k.split('=')[1])]:[k,true])))+'){'));
}
const at=f=>import(pathToFileURL(root+'/src/'+f));
const {createAdaptivePrescription:make}=await at('adaptive-prescription-core.js');
const {WEEKDAYS,heavySportWindow}=await at('adaptive-schedule.js');
const {alternativeGymDay,alternativeFighterDay}=await at('adaptive-availability-option.js');
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const SPARRING={'one hard':[{thu:'hard'},{thu:90}],'two hard':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard + moderate':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const GRIDS={
 'main (576)':{layouts:[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']],combats:SPARRING},
 'two gym days (576)':{layouts:[['mon','sat'],['mon','fri'],['wed','sat'],['mon','wed']],combats:SPARRING},
 'congested fighters (768)':{layouts:[['mon','wed','sat'],['mon','wed','fri'],['wed','fri','sun'],['mon','wed','fri','sat']],combats:{
  'two hard, moderate, two light':[{mon:'light',tue:'hard',wed:'light',thu:'hard',sat:'moderate'},{mon:45,tue:90,wed:45,thu:90,sat:60}],
  'three hard':[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],
  'hard Tue Thu Sat':[{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}],
  'two hard, two moderate':[{mon:'moderate',tue:'hard',thu:'hard',sat:'moderate'},{mon:60,tue:90,thu:90,sat:60}]}}
};
// ---- separate measuring code (deliberately not shared with the app) ----
const NOLOAD=['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'];
const add=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),idx=d=>WEEKDAYS.indexOf(d);
const group=b=>{
 if(b.kind==='strength'){const bar=!b.unloaded&&!NOLOAD.includes(b.id);if(b.pattern==='pull')return 'pull';if(!bar)return 'bodyweight';return b.pattern==='push'?'press':['squat','hinge'].includes(b.pattern)?b.pattern:'other strength';}
 if(b.pattern==='trunk')return 'trunk';
 if(b.kind==='hold')return 'neck';
 if(b.kind==='accessory')return 'accessory';
 if(b.kind==='power')return b.techniqueOnly?'practice':'power';
 if(b.kind==='aerobic')return 'aerobic';
 if(b.kind==='interval')return 'intervals';
 if(b.kind==='mobility')return 'mobility';
 return 'unknown:'+b.kind+'/'+b.pattern;
};
const amount=b=>{const g=group(b);return g==='power'?b.sets*b.reps[1]*(b.unilateral?2:1):['aerobic','intervals','mobility'].includes(g)?b.minutes||0:b.sets||0;};
const weekOf=(w,hard,combat)=>{
 const groups={},fine={};
 for(const s of w.sessions)for(const b of s.blocks){const g=group(b);groups[g]=(groups[g]||0)+amount(b);const f=g+' · '+(b.kind==='accessory'||b.kind==='hold'?b.pattern:b.id);fine[f]=(fine[f]||0)+amount(b);}
 groups.easy=w.sessions.filter(s=>s.stress==='easy').length;
 return {groups,fine,
  dayBefore:add(w.sessions.filter(s=>hard.some(h=>(idx(h)-idx(s.day)+7)%7===1)),s=>add(s.blocks.filter(b=>['squat','hinge'].includes(group(b))),b=>b.sets)),
  hardVisits:w.sessions.filter(s=>s.stress==='hard').length,
  quietDay:WEEKDAYS.some(d=>!['hard','moderate'].includes(combat[d]||'none')&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'))};
};
const next1=(a,b)=>[0,1,6].includes(Math.abs(idx(a)-idx(b)));
const rulesHold=(p,hard)=>p.weeks.every(w=>w.sessions.every(s=>s.plannedMinutes<=s.minutes&&s.blocks.every(b=>(b.loadingIntent!=='primary-strength'||heavySportWindow(p.profile,s.day))&&(b.kind!=='power'||w.phase!=='recovery'&&!hard.some(h=>next1(h,s.day))))));
const PROTECTED=['squat','hinge','press','trunk','power'];
const out={};
for(const [gridName,{layouts,combats}] of Object.entries(GRIDS)){
 const G=out[gridName]={programmes:0,errors:0,byCombat:{}};
 for(const [combatName,[combat,combatMinutes]] of Object.entries(combats)){
  const hard=Object.keys(combat).filter(d=>combat[d]==='hard');
  const g=G.byCombat[combatName]={programmes:0,withLegWorkTheDayBeforeSparring:0,legSetsTheDayBefore:0,offered:0,offeredNothingLost:0,offeredWithAStatedLoss:0,clearsTheDayBeforeEveryWeek:0,legSetsTheDayBeforeAfterOffers:0,
   workingSetsGained:0,explosiveRepsGained:0,statedLosses:{},statedGains:{},moves:{},
   checks:{protectedWorkFell:0,extraHardVisit:0,quietDayLost:0,rulesBroken:0,lossNotStated:0,statedNumbersWrong:0,gainNotReal:0,unknownBlocks:0,placementWrong:0,originalChanged:0,exerciseFallNotStated:0,statedSwapWrong:0,exerciseVanishedFromAWeek:0},
   offersWithASwapBetweenExercises:0,swapsStated:{},
   olderOffer:{offered:0,newOfferAlso:0,newOfferNot:0},
   ifTheDayAfterSparringWereAllowed:{offered:0,legSetsTheDayBeforeAfterOffers:0},
   leftOutBecauseSomethingWouldGoDown:{programmes:0,whatWouldGoDown:{}},
   whenTheFirstDayIsRefused:{asked:0,anotherDayOffered:0,sameDayOfferedAgain:0}};
  for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
   const raw={id:'q',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
   G.programmes++;g.programmes++;
   let base;try{base=make(raw);}catch{G.errors++;continue;}
   const frozen=JSON.stringify(base),normal=p=>p.weeks.filter(w=>w.phase!=='recovery');
   const old=normal(base).map(w=>weekOf(w,hard,combat)),there=add(old,w=>w.dayBefore);
   if(there)g.withLegWorkTheDayBeforeSparring++;g.legSetsTheDayBefore+=there;
   const offer=alternativeGymDay(raw,base);
   if(JSON.stringify(base)!==frozen)g.checks.originalChanged++;
   const wide=alternativeGymDay(raw,base,{targets:'after'});
   if(wide){const w=g.ifTheDayAfterSparringWereAllowed;w.offered++;w.legSetsTheDayBeforeAfterOffers+=wide.placement.after;}else g.ifTheDayAfterSparringWereAllowed.legSetsTheDayBeforeAfterOffers+=there;
   if(!offer){const lossy=alternativeGymDay(raw,base,{losses:'stated'});if(lossy){const L=g.leftOutBecauseSomethingWouldGoDown;L.programmes++;for(const x of lossy.losses)L.whatWouldGoDown[x.label]=(L.whatWouldGoDown[x.label]||0)+1;}}
   if(offer){const R=g.whenTheFirstDayIsRefused,second=alternativeGymDay(raw,base,{exclude:[offer.to]});R.asked++;if(second){R.anotherDayOffered++;if(second.to===offer.to)R.sameDayOfferedAgain++;}}
   let older=null;try{older=alternativeFighterDay(raw,base);}catch{}
   if(older){g.olderOffer.offered++;g.olderOffer[offer?'newOfferAlso':'newOfferNot']++;}
   if(!offer){g.legSetsTheDayBeforeAfterOffers+=there;continue;}
   g.offered++;g[offer.nothingLost&&!offer.losses.length?'offeredNothingLost':'offeredWithAStatedLoss']++;
   const move=offer.from+' to '+offer.to;g.moves[move]=(g.moves[move]||0)+1;
   const plan=make({...raw,days:offer.days,minutes:offer.minutes}),now=normal(plan).map(w=>weekOf(w,hard,combat));
   const C=g.checks;
   if(!rulesHold(plan,hard))C.rulesBroken++;
   if(now.some((w,i)=>PROTECTED.some(k=>(w.groups[k]||0)<(old[i].groups[k]||0))))C.protectedWorkFell++;
   if(now.some((w,i)=>w.hardVisits>old[i].hardVisits))C.extraHardVisit++;
   if(now.some((w,i)=>old[i].quietDay&&!w.quietDay))C.quietDayLost++;
   const names=new Set([...old,...now].flatMap(w=>Object.keys(w.groups)));
   if([...names].some(n=>n.startsWith('unknown')||n==='other strength'))C.unknownBlocks++;
   for(const k of names){
    const was=add(old,w=>w.groups[k]||0),is=add(now,w=>w.groups[k]||0),down=now.filter((w,i)=>(w.groups[k]||0)<(old[i].groups[k]||0)).length;
    const lost=offer.losses.find(x=>x.key===k),won=offer.gains.find(x=>x.key===k);
    if(down&&!lost)C.lossNotStated++;
    if(lost&&(lost.before!==was||lost.after!==is||lost.weeks!==down))C.statedNumbersWrong++;
    if(won&&(won.before!==was||won.after!==is||is<=was||down))C.gainNotReal++;
   }
   // Exercise by exercise, with this script's own count: every exercise that has fewer sets (or minutes) in any week
   // must be on the offer's list of swaps with the same numbers, and none may vanish from a week it was in.
   const perExercise=w=>{const o={};for(const s of w.sessions)for(const b of s.blocks){const n=b.sets||b.minutes||0;if(n)o[b.id]=(o[b.id]||0)+n;}return o;};
   const exOld=normal(base).map(perExercise),exNow=normal(plan).map(perExercise),stated=new Map((offer.swaps?.down||[]).map(x=>[x.id,x]));
   if((offer.swaps?.down||[]).length)g.offersWithASwapBetweenExercises++;
   for(const id of new Set(exOld.flatMap(w=>Object.keys(w)))){
    const down=exNow.filter((w,i)=>(w[id]||0)<(exOld[i][id]||0)).length,was=add(exOld,w=>w[id]||0),is=add(exNow,w=>w[id]||0);
    if(exNow.some((w,i)=>exOld[i][id]>0&&!(w[id]>0)))C.exerciseVanishedFromAWeek++;
    if(down&&!stated.has(id))C.exerciseFallNotStated++;
    if(stated.has(id)&&(stated.get(id).before!==was||stated.get(id).after!==is||stated.get(id).weeks!==down))C.statedSwapWrong++;
   }
   for(const x of offer.swaps?.down||[])g.swapsStated[x.label]=(g.swapsStated[x.label]||0)+1;
   for(const x of offer.losses)g.statedLosses[x.label]=(g.statedLosses[x.label]||0)+1;
   for(const x of offer.gains)g.statedGains[x.label]=(g.statedGains[x.label]||0)+1;
   const after=add(now,w=>w.dayBefore);
   if(offer.placement.before!==there||offer.placement.after!==after)C.placementWrong++;
   g.legSetsTheDayBeforeAfterOffers+=after;if(after===0&&there>0)g.clearsTheDayBeforeEveryWeek++;
   g.workingSetsGained+=add(['squat','hinge','press','pull'],k=>add(now,w=>w.groups[k]||0)-add(old,w=>w.groups[k]||0));
   g.explosiveRepsGained+=add(now,w=>w.groups.power||0)-add(old,w=>w.groups.power||0);
  }
 }
 const T=G.total={programmes:0,withLegWorkTheDayBeforeSparring:0,legSetsTheDayBefore:0,offered:0,offeredNothingLost:0,offeredWithAStatedLoss:0,clearsTheDayBeforeEveryWeek:0,legSetsTheDayBeforeAfterOffers:0,workingSetsGained:0,explosiveRepsGained:0};
 for(const g of Object.values(G.byCombat))for(const k of Object.keys(T))T[k]+=g[k];
 T.checksFailed=add(Object.values(G.byCombat),g=>add(Object.values(g.checks),n=>n));
}
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const result={note:'Claude Cycle 7 audit of the optional gym-day offer. Invented athletes. No programme is changed by this script.',source:git('rev-parse','HEAD'),compareOnlySwitches:MEASURE.length?MEASURE:'none: this is what the app offers',grids:out};
const OUT_FILE=process.argv.slice(2).find((a,i,all)=>!a.startsWith('--')&&all[i-1]!=='--measure');
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
for(const [n,G] of Object.entries(out))console.log(n,JSON.stringify(G.total));
