// Claude, Cycle 9. Compare-only: changes no programme, is not imported by the app.
//
// The offer to move a gym visit that falls ON a hard sparring day (hardDayVisitOffer). Every offer is rebuilt and checked
// here from the finished programmes, not from what the offer says about itself:
//   - only for a visit on a hard sparring day, to a day with no gym visit and no combat, never the day before hard sparring;
//   - a day next to hard sparring only when the week has no free day clear of it;
//   - squat, deadlift, pressing, pulling, trunk and explosive totals not lower in ANY of the 12 weeks, no exercise with
//     sets lost, and at least one more strength set in every normal week;
//   - no loaded lifting on a hard sparring day, no explosive work on or next to one, no heavy low-rep work anywhere near;
//   - no more leg sets on the day before hard sparring, a low-stress day kept if there was one, no visit over its time;
//   - a visit becomes a hard one only on a day clear of hard sparring, and the offer says so.
//
//   node scripts/audit-cycle9-claude-sparring-day-offer.mjs [out.json]      (ENGINE_ROOT=<checkout> to read another tree)
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),OUT=process.argv[2];
const mod=n=>import(pathToFileURL(repo+'/src/'+n));
const {createAdaptivePrescription:make}=await mod('adaptive-prescription-core.js'),{hardDayVisitOffer,alternativeGymDay,gymDayTargets}=await mod('adaptive-availability-option.js');
const W=['mon','tue','wed','thu','fri','sat','sun'],gap=(from,to)=>(W.indexOf(to)-W.indexOf(from)+7)%7,near=(a,b)=>[0,1,6].includes(gap(a,b));
const KITS={'no kit':['space','outdoor-route'],'no kit, can jump':['space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells only':['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],
 'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready']};
const COMBAT={'one hard day':[{thu:'hard'},{thu:90}],'two hard days':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard and one moderate':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],'three hard (Mon Wed Fri)':[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],'three hard (Tue Thu Sat)':[{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]};
const LAYOUTS=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++){LAYOUTS.push([W[a],W[b]]);for(let c=b+1;c<7;c++)LAYOUTS.push([W[a],W[b],W[c]]);}
const NOLOAD=['pushup','knee-pushup','lunge','bodyweight-squat','unloaded-hip-hinge','ring-row','pullup'],loaded=b=>b.kind==='strength'&&!b.unloaded&&!NOLOAD.includes(b.id),explosive=b=>b.kind==='power'&&!b.techniqueOnly;
const blocks=w=>w.sessions.flatMap(s=>s.blocks),sum=(w,f,v=b=>b.sets||0)=>blocks(w).filter(f).reduce((n,b)=>n+v(b),0);
const PROTECTED={squat:w=>sum(w,b=>loaded(b)&&b.pattern==='squat'),deadlift:w=>sum(w,b=>loaded(b)&&b.pattern==='hinge'),press:w=>sum(w,b=>loaded(b)&&b.pattern==='push'),pull:w=>sum(w,b=>b.kind==='strength'&&b.pattern==='pull'),bodyweight:w=>sum(w,b=>b.kind==='strength'&&!loaded(b)&&b.pattern!=='pull'),trunk:w=>sum(w,b=>b.pattern==='trunk'),explosive:w=>sum(w,explosive,b=>b.sets*b.reps[1]*(b.unilateral?2:1))};
const strength=w=>sum(w,b=>b.kind==='strength');
const R={note:'Claude, Cycle 9: the offer to move a gym visit off a hard sparring day. Invented athletes only.',source:execFileSync('git',['-C',repo,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),athletes:0,withAVisitOnAHardDay:0,offers:0,checksFailed:0,checks:{},strengthSetsPerNormalWeek:{now:0,ifAccepted:0},toAClearDay:0,toTheDayAfterAHardDay:0,becomesAHardVisit:0,screenPrecedence:{helperEligible:0,olderOfferFirst:0,newOfferFirst:0,newFirstClear:0,newFirstDayAfter:0},byGroup:{},examples:[]};
const NAMES=['notFromAHardDay','toADayWithGymOrCombat','toTheDayBeforeHardSparring','besideHardSparringThoughAClearDayWasFree','protectedWorkLowerInAWeek','anExerciseLostSets','underOneExtraStrengthSetInAWeek','loadedLiftingOnAHardDay','explosiveOnOrNextToAHardDay','heavyLowRepWork','moreLegSetsTheDayBeforeHardSparring','theLowStressDayWasLost','visitOverItsTime','becameHardNextToHardSparring','becameHardAndDidNotSaySo'];
for(const n of NAMES)R.checks[n]=0;
let raised={now:0,then:0};
for(const [cw,[combat,combatMinutes]] of Object.entries(COMBAT))for(const days of LAYOUTS)for(const minutes of [30,45,60])for(const [kit,equipment] of Object.entries(KITS))for(const priority of ['strength','power','balanced'])for(const experience of ['some','experienced']){
 const hard=W.filter(d=>combat[d]==='hard');R.athletes++;if(!days.some(d=>hard.includes(d)))continue;R.withAVisitOnAHardDay++;
 const raw={id:'w',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes},own=make(raw),o=hardDayVisitOffer(raw,own);
 for(const g of [cw,days.length+' gym days','kit: '+kit,minutes+' min']){const G=R.byGroup[g]??={withAVisitOnAHardDay:0,offers:0};G.withAVisitOnAHardDay++;if(o)G.offers++;}
 if(!o)continue;R.offers++;R.screenPrecedence.helperEligible++;
 // The actual screen first tries the older no-loss alternative and only
 // then this helper. These are eligible first offers, never acceptance.
 const older=gymDayTargets(raw,own).length?alternativeGymDay(raw,own,{exclude:[]}):null;
 if(older)R.screenPrecedence.olderOfferFirst++;else{R.screenPrecedence.newOfferFirst++;if(hard.every(h=>!near(o.to,h)))R.screenPrecedence.newFirstClear++;else R.screenPrecedence.newFirstDayAfter++;}
 const moved=make({...raw,days:o.days,minutes:o.minutes}),bad=new Set(),before=d=>hard.some(h=>gap(d,h)===1),clearTo=hard.every(h=>!near(o.to,h));
 if(clearTo)R.toAClearDay++;else R.toTheDayAfterAHardDay++;
 if(!hard.includes(o.from))bad.add('notFromAHardDay');
 if(days.includes(o.to)||(combat[o.to]||'none')!=='none')bad.add('toADayWithGymOrCombat');
 if(before(o.to))bad.add('toTheDayBeforeHardSparring');
 if(!clearTo&&W.some(d=>!days.includes(d)&&(combat[d]||'none')==='none'&&hard.every(h=>!near(d,h))))bad.add('besideHardSparringThoughAClearDayWasFree');
 let becameHard=false;
 moved.weeks.forEach((w,i)=>{const v=own.weeks[i],normal=w.phase!=='recovery';
  for(const f of Object.values(PROTECTED))if(f(w)<f(v))bad.add('protectedWorkLowerInAWeek');
  for(const b of blocks(v))if(b.sets&&sum(w,x=>x.id===b.id)<sum(v,x=>x.id===b.id))bad.add('anExerciseLostSets');
  if(normal&&strength(w)<strength(v)+1)bad.add('underOneExtraStrengthSetInAWeek');
  for(const s of w.sessions){if(hard.includes(s.day)&&s.blocks.some(loaded))bad.add('loadedLiftingOnAHardDay');if(hard.some(h=>near(s.day,h))&&s.blocks.some(explosive))bad.add('explosiveOnOrNextToAHardDay');if(s.blocks.some(b=>b.loadingIntent==='primary-strength')&&!own.weeks[i].sessions.some(z=>z.blocks.some(b=>b.loadingIntent==='primary-strength')))bad.add('heavyLowRepWork');if(s.plannedMinutes>s.minutes)bad.add('visitOverItsTime');
   if(s.day===o.to&&s.stress==='hard'){becameHard=true;if(!clearTo)bad.add('becameHardNextToHardSparring');}}
  const legs=x=>x.sessions.filter(s=>before(s.day)).flatMap(s=>s.blocks).filter(b=>loaded(b)&&['squat','hinge'].includes(b.pattern)).reduce((n,b)=>n+b.sets,0);if(legs(w)>legs(v))bad.add('moreLegSetsTheDayBeforeHardSparring');
  const calm=x=>W.some(d=>!['hard','moderate'].includes(combat[d])&&(!x.sessions.some(s=>s.day===d)||x.sessions.find(s=>s.day===d).stress==='easy'));if(calm(v)&&!calm(w))bad.add('theLowStressDayWasLost');
 });
 if(becameHard){R.becomesAHardVisit++;if(!o.becomesHard)bad.add('becameHardAndDidNotSaySo');}
 const avg=p=>{const n=p.weeks.filter(w=>w.phase!=='recovery');return n.reduce((s,w)=>s+strength(w),0)/n.length;};raised.now+=avg(own);raised.then+=avg(moved);
 for(const b of bad)R.checks[b]++;if(bad.size){R.checksFailed++;if(R.examples.length<8)R.examples.push({cw,days,minutes,kit,priority,experience,from:o.from,to:o.to,failed:[...bad]});}
}
R.strengthSetsPerNormalWeek={now:Math.round(10*raised.now/R.offers)/10,ifAccepted:Math.round(10*raised.then/R.offers)/10};
console.log(JSON.stringify(R,null,1));if(OUT)writeFileSync(OUT,JSON.stringify(R,null,1)+'\n');
if(R.checksFailed)process.exitCode=1;
