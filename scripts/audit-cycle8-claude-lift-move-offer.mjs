// Claude, Cycle 8. Audit of the three-hard-day offer: "move lifting to a day after hard combat".
// Invented athletes only. Nothing is changed by this script.
//
// The owner approved this on 29 December 2026 as an OFFER the athlete accepts, never an automatic move. For every
// athlete in the grids below the script asks the app for its offer and builds the programme both ways, then
// RE-MEASURES the two programmes with separate code written here (none of the app's own counting is reused) and checks:
//
//   When there is NO offer
//    1. asking the builder for the move anyway returns exactly the programme the app builds without it
//   When there IS an offer
//    2. the athlete is under 65, not new to training, and has exactly three hard combat days
//    3. the same gym days, the same time on each day, the same combat days; the original programme is not altered
//    4. exactly one training visit moves, from a day between two hard days to a gym day that follows a hard day and
//       has no hard day after it
//    5. every visit in all 12 weeks fits inside its own day's time
//    6. no exercise has fewer sets or minutes in any week, none disappears, and no group total falls in any week
//    7. no extra hard gym visit; the same number of easy visits; the low-stress day is kept
//    8. no explosive work on a hard combat day or the day before or after one; no heavy low-rep block (Rule B)
//    9. spacing is no worse in any week: training visits on consecutive days, training visits and loaded sets the day
//       before a hard day, training visits and loaded sets between two hard days
//   10. in every normal week there are fewer loaded sets between two hard days
//   11. the numbers the offer states are the numbers measured here
//   12. every visit of the moved programme also builds as a normal (green), easier (amber) and recovery (red) session:
//       inside its time, the easier one with no explosive or interval work and no more sets than the normal one
//   13. the moved programme's profile is exactly the profile of the programme without the swap, so a build that has
//       never heard of the swap still opens the saved record
//
//   node scripts/audit-cycle8-claude-lift-move-offer.mjs [out.json]
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const at=f=>import(pathToFileURL(repo+'/src/'+f));
const {createAdaptivePrescription:make,doseForReadiness}=await at('adaptive-prescription-core.js');
const {liftAfterHardDayOffer}=await at('adaptive-availability-option.js');
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'],idx=d=>WEEKDAYS.indexOf(d),next=d=>WEEKDAYS[(idx(d)+1)%7],prev=d=>WEEKDAYS[(idx(d)+6)%7];
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],'bodyweight only':['space','outdoor-route']};
const add=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const NOLOAD=['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'];
const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
// This script's own grouping of every block the builder writes.
const group=b=>explosive(b)?'explosive reps':b.kind==='power'?'practice sets':b.kind==='strength'?(b.unloaded||NOLOAD.includes(b.id)?'bodyweight '+b.pattern+' sets':'loaded '+b.pattern+' sets'):b.kind==='accessory'?'smaller-muscle sets':b.kind==='hold'?(b.pattern==='trunk'?'trunk hold sets':'neck sets'):b.kind==='aerobic'?'easy cardio minutes':b.kind==='interval'?'hard conditioning minutes':b.kind==='mobility'?'mobility minutes':'other:'+b.kind;
const amount=b=>explosive(b)?b.sets*b.reps[1]*(b.unilateral?2:1):['aerobic','interval','mobility'].includes(b.kind)?b.minutes||0:b.sets||b.minutes||0;
const tally=(w,key)=>{const o={};for(const b of w.sessions.flatMap(s=>s.blocks))o[key(b)]=(o[key(b)]||0)+amount(b);return o;};
const loadedSet=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&!NOLOAD.includes(b.id);
const triples=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++)triples.push([WEEKDAYS[a],WEEKDAYS[b],WEEKDAYS[c]]);
const quads=[['mon','wed','fri','sat'],['mon','wed','fri','sun'],['tue','wed','fri','sun'],['mon','tue','thu','sat'],['wed','fri','sat','sun'],['mon','wed','thu','sat']];
const T={athletes:0,failedToBuild:0,offers:0,noOffer:0,byGroup:{},checks:{noOfferButTheBuilderMoved:0,offeredToSomeoneNotEligible:0,gymDaysTimeOrCombatChanged:0,originalAltered:0,notOneVisitMoved:0,movedToADayThatIsNotAfterAHardDayWithAFreeDayAfter:0,movedFromADayThatIsNotBetweenTwoHardDays:0,visitOverItsTime:0,exerciseLowerInAWeek:0,exerciseGone:0,groupLowerInAWeek:0,extraHardVisit:0,easyVisitsChanged:0,lowStressDayLost:0,explosiveNextToAHardDay:0,heavyLowRepBlock:0,moreTrainingVisitsOnConsecutiveDays:0,moreTrainingVisitsTheDayBeforeAHardDay:0,moreTrainingVisitsBetweenTwoHardDays:0,moreLoadedSetsTheDayBeforeAHardDay:0,moreLoadedSetsBetweenTwoHardDays:0,normalWeekWithoutFewerLoadedSetsBetweenTwoHardDays:0,statedNumbersWrong:0,builderAndOfferDisagree:0,movedPlanHasAProfileAnOlderBuildDoesNotKnow:0,greenVersionWrong:0,easierVersionFailsToBuild:0,easierVersionOverTime:0,easierVersionKeepsExplosiveOrIntervals:0,easierVersionAsksForMoreSets:0,recoveryVersionFailsOrOverTime:0},
 measured:{weeks:0,visits:0,easierVersionsBuilt:0,loadedSetsBetweenTwoHardDaysPerNormalWeek:{theApp:0,moved:0},loadedSetsTheDayBeforeAHardDayPerNormalWeek:{theApp:0,moved:0},loadedSetsAfterHardWithNoHardNextDayPerNormalWeek:{theApp:0,moved:0},normalWeeks:0},examples:[],noOfferReasons:{}};
const bump=(dim,key,offered)=>{const g=(T.byGroup[dim]??={})[key]??={athletes:0,offers:0};g.athletes++;if(offered)g.offers++;};
function audit(raw,tags){
 T.athletes++;
 let base,moved,offer;try{base=make(raw);}catch{T.failedToBuild++;return;}
 const frozen=JSON.stringify(base);
 try{offer=liftAfterHardDayOffer(raw,base);moved=make({...raw,liftAfterHardDay:true});}catch{T.failedToBuild++;return;}
 const C=T.checks,hard=WEEKDAYS.filter(d=>raw.combat[d]==='hard'),between=d=>hard.includes(prev(d))&&hard.includes(next(d)),beforeHard=d=>hard.includes(next(d)),target=d=>!hard.includes(d)&&hard.includes(prev(d))&&!hard.includes(next(d));
 if(JSON.stringify(base)!==frozen)C.originalAltered++;
 for(const [dim,key] of Object.entries(tags))bump(dim,key,!!offer);
 if(!offer){T.noOffer++;
  if(JSON.stringify(moved)!==frozen)C.noOfferButTheBuilderMoved++;
  const why=raw.age>=65?'65 or older':raw.experience==='new'?'new to training':hard.length!==3?'not exactly three hard days':!raw.days.some(target)?'no gym day after a hard day with a free day after it':!raw.days.some(between)?'no gym day between two hard days':'the move would not be clean, or a check failed';
  T.noOfferReasons[why]=(T.noOfferReasons[why]||0)+1;return;}
 T.offers++;
 // The choice is recorded on the plan itself. (Trees up to 859a3ee kept it in the profile, which an older build refuses.)
 if((moved.liftAfterHardDay??moved.profile.liftAfterHardDay)!==true)C.builderAndOfferDisagree++;
 if(JSON.stringify(moved.profile)!==JSON.stringify(base.profile))C.movedPlanHasAProfileAnOlderBuildDoesNotKnow++;
 if(raw.age>=65||raw.experience==='new'||hard.length!==3)C.offeredToSomeoneNotEligible++;
 const p=base.profile,q=moved.profile;
 if(p.days.join()!==q.days.join()||p.days.some(d=>p.minutes[d]!==q.minutes[d])||WEEKDAYS.some(d=>p.combat[d]!==q.combat[d])||base.weeks.length!==moved.weeks.length)C.gymDaysTimeOrCombatChanged++;
 const training=w=>w.sessions.filter(s=>s.stress!=='easy').map(s=>s.day),consecutive=t=>t.filter(d=>t.includes(next(d))).length,setsOn=(w,f)=>add(w.sessions.filter(s=>f(s.day)),s=>add(s.blocks.filter(loadedSet),b=>b.sets||0));
 const lowStress=w=>WEEKDAYS.some(d=>!['hard','moderate'].includes(raw.combat[d]||'none')&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'));
 let sumBetween=[0,0],sumBefore=[0,0],normal=0;
 moved.weeks.forEach((b,i)=>{const a=base.weeks[i];T.measured.weeks++;
  if(i===0){
   const from=training(a).filter(d=>!training(b).includes(d)),to=training(b).filter(d=>!training(a).includes(d));
   if(from.length!==1||to.length!==1)C.notOneVisitMoved++;
   else{if(!target(to[0])||!raw.days.includes(to[0]))C.movedToADayThatIsNotAfterAHardDayWithAFreeDayAfter++;if(!between(from[0]))C.movedFromADayThatIsNotBetweenTwoHardDays++;if(offer.from!==from[0]||offer.to!==to[0])C.statedNumbersWrong++;}
  }
  for(const s of b.sessions){T.measured.visits++;
   if(s.plannedMinutes>s.minutes||s.minutes!==p.minutes[s.day])C.visitOverItsTime++;
   if(s.blocks.some(explosive)&&hard.some(h=>[0,1,6].includes(Math.abs(idx(h)-idx(s.day)))))C.explosiveNextToAHardDay++;
   if(s.blocks.some(x=>x.loadingIntent==='primary-strength'||x.kind==='strength'&&!x.unloaded&&!NOLOAD.includes(x.id)&&Array.isArray(x.reps)&&x.reps[1]<=5))C.heavyLowRepBlock++;
   // 12: the same visit as the athlete would actually be given it on a green, an amber and a red day
   try{const g=doseForReadiness(s,'G',{equipment:raw.equipment});if(g.actualDose!=='normal'||JSON.stringify(g.blocks)!==JSON.stringify(s.blocks))C.greenVersionWrong++;}catch{C.greenVersionWrong++;}
   try{const y=doseForReadiness(s,'Y',{equipment:raw.equipment});T.measured.easierVersionsBuilt++;
    if(y.plannedMinutes>s.minutes)C.easierVersionOverTime++;
    if(y.blocks.some(x=>['power','interval'].includes(x.kind)))C.easierVersionKeepsExplosiveOrIntervals++;
    if(add(y.blocks,x=>x.sets||0)>add(s.blocks,x=>x.sets||0))C.easierVersionAsksForMoreSets++;
   }catch{C.easierVersionFailsToBuild++;}
   try{const r=doseForReadiness(s,'R',{equipment:raw.equipment});if(r.plannedMinutes>s.minutes)C.recoveryVersionFailsOrOverTime++;}catch{C.recoveryVersionFailsOrOverTime++;}
  }
  const exA=tally(a,x=>x.id),exB=tally(b,x=>x.id),grA=tally(a,group),grB=tally(b,group);
  for(const id of Object.keys(exA)){if(!(exB[id]>0))C.exerciseGone++;else if(exB[id]<exA[id])C.exerciseLowerInAWeek++;}
  for(const g of Object.keys(grA))if((grB[g]||0)<grA[g])C.groupLowerInAWeek++;
  if(b.sessions.filter(s=>s.stress==='hard').length>a.sessions.filter(s=>s.stress==='hard').length)C.extraHardVisit++;
  if(b.sessions.filter(s=>s.stress==='easy').length!==a.sessions.filter(s=>s.stress==='easy').length)C.easyVisitsChanged++;
  if(lowStress(a)&&!lowStress(b))C.lowStressDayLost++;
  if(consecutive(training(b))>consecutive(training(a)))C.moreTrainingVisitsOnConsecutiveDays++;
  if(training(b).filter(beforeHard).length>training(a).filter(beforeHard).length)C.moreTrainingVisitsTheDayBeforeAHardDay++;
  if(training(b).filter(between).length>training(a).filter(between).length)C.moreTrainingVisitsBetweenTwoHardDays++;
  if(setsOn(b,beforeHard)>setsOn(a,beforeHard))C.moreLoadedSetsTheDayBeforeAHardDay++;
  if(setsOn(b,between)>setsOn(a,between))C.moreLoadedSetsBetweenTwoHardDays++;
  if(a.phase!=='recovery'){normal++;
   if(!(setsOn(b,between)<setsOn(a,between)))C.normalWeekWithoutFewerLoadedSetsBetweenTwoHardDays++;
   sumBetween[0]+=setsOn(a,between);sumBetween[1]+=setsOn(b,between);sumBefore[0]+=setsOn(a,beforeHard);sumBefore[1]+=setsOn(b,beforeHard);
   T.measured.loadedSetsAfterHardWithNoHardNextDayPerNormalWeek.theApp+=setsOn(a,target);T.measured.loadedSetsAfterHardWithNoHardNextDayPerNormalWeek.moved+=setsOn(b,target);
  }
 });
 if(offer.normalWeeks!==normal||offer.betweenHardDays.before!==sumBetween[0]||offer.betweenHardDays.after!==sumBetween[1]||offer.dayBeforeHardDay.before!==sumBefore[0]||offer.dayBeforeHardDay.after!==sumBefore[1]||offer.losses.length||offer.swaps.down.length)C.statedNumbersWrong++;
 const M=T.measured;
 const comparison=M.matchedDateReadiness??={};
 for(const [label,amber] of [['allGreen',[]],['originAmber',[offer.from]],['destinationAmber',[offer.to]],['bothAmber',[offer.from,offer.to]]]){
  const delivered=plan=>add(plan.weeks.filter(w=>w.phase!=='recovery'),w=>add(w.sessions,s=>{
   const dose=doseForReadiness(s,amber.includes(s.day)?'Y':'G',{equipment:raw.equipment});
   return add(dose.blocks.filter(loadedSet),b=>b.sets||0);
  }));
  const original=delivered(base),alternative=delivered(moved),bucket=comparison[label]??={original:0,alternative:0,lower:0,same:0,higher:0};
  bucket.original+=original;bucket.alternative+=alternative;bucket[alternative<original?'lower':alternative>original?'higher':'same']++;
 }
 M.normalWeeks+=normal;M.loadedSetsBetweenTwoHardDaysPerNormalWeek.theApp+=sumBetween[0];M.loadedSetsBetweenTwoHardDaysPerNormalWeek.moved+=sumBetween[1];M.loadedSetsTheDayBeforeAHardDayPerNormalWeek.theApp+=sumBefore[0];M.loadedSetsTheDayBeforeAHardDayPerNormalWeek.moved+=sumBefore[1];
 if(T.examples.length<6&&(T.examples.length<2||tags.time!=='the same time every day'&&!T.examples.some(e=>e.time===tags.time)))T.examples.push({hardDays:hard.join('+'),gymDays:raw.days.join('+'),minutes:typeof raw.minutes==='object'?raw.days.map(d=>raw.minutes[d]).join('/'):raw.minutes,goal:raw.priority,kit:tags.kit,time:tags.time,theApp:base.weeks[0].sessions.map(s=>s.day+' '+s.kind+' ('+s.stress+') '+s.plannedMinutes+' of '+s.minutes+' min').join(', '),moved:moved.weeks[0].sessions.map(s=>s.day+' '+s.kind+' ('+s.stress+') '+s.plannedMinutes+' of '+s.minutes+' min').join(', '),stated:{from:offer.from,to:offer.to,loadedSetsBetweenTwoHardDays:offer.betweenHardDays,loadedSetsTheDayBeforeAHardDay:offer.dayBeforeHardDay}});
}
const person=(days,combatDays,extra={})=>({id:'lift-move',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes:60,priority:'balanced',experience:'some',equipment:KITS['full gym'],combat:Object.fromEntries(combatDays.map(d=>[d,'hard'])),combatMinutes:Object.fromEntries(combatDays.map(d=>[d,90])),...extra});
// Most calendars have no gym day between two hard days, or none after a hard day with a free day following: there can be
// no offer, and the only thing to check is that the builder leaves the programme alone. One in five of those is run.
let skipped=0,turn=0;
const run=(raw,tags)=>{const hard=WEEKDAYS.filter(d=>raw.combat[d]==='hard'),possible=raw.days.some(d=>!hard.includes(d)&&hard.includes(prev(d))&&!hard.includes(next(d)))&&raw.days.some(d=>hard.includes(prev(d))&&hard.includes(next(d)));
 if(!possible&&turn++%5){skipped++;return;}audit(raw,tags);};
// Grid 1. Every three-hard-day pattern with every three-gym-day layout: four goals at 30 and 60 minutes, and 45 and 90 for one goal.
for(const hard of triples)for(const days of triples)for(const [priority,minutes] of [...['balanced','strength','power','engine'].flatMap(g=>[[g,30],[g,60]]),['balanced',45],['balanced',90],['strength',90]])
 run(person(days,hard,{priority,minutes}),{grid:'every three-day calendar',time:'the same time every day',kit:'full gym',experience:'some',goal:priority,minutes:minutes+' minutes'});
// Grid 2. Unequal visit lengths: every three-day calendar with every way of giving the three days 30, 60 and 90 or 45, 60 and 90
// minutes, and two short days with one long one.
const orders=t=>[...new Set([[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]].map(o=>o.map(i=>t[i]).join()))].map(x=>x.split(',').map(Number));
for(const hard of triples)for(const days of triples)for(const lengths of [[30,60,90],[45,60,90],[30,30,60],[45,45,90]])for(const order of orders(lengths))
 run(person(days,hard,{minutes:Object.fromEntries(days.map((d,i)=>[d,order[i]]))}),{grid:'unequal visit lengths',time:'a different time on different days',kit:'full gym',experience:'some',goal:'balanced',lengths:lengths.join('/')});
// Grid 3. Kit and experience limits, older athletes, a physique goal, and four gym days.
for(const hard of triples)for(const days of [...triples.filter((_,i)=>i%3===0),...quads])for(const [kit,equipment] of Object.entries(KITS))for(const [experience,age] of [['some',30],['experienced',30],['new',30],['some',66]])for(const priority of ['balanced','physique'])
 run(person(days,hard,{equipment,experience,age,priority,physiqueFocus:priority==='physique'?['upper']:[]}),{grid:'kit, experience and age',time:'the same time every day',kit,experience,goal:priority,age:age>=65?'65 or older':'under 65',gymDays:days.length+' gym days'});
// Grid 4. Other combat on top of the three hard days, unknown combat length, and four hard days.
for(const hard of triples)for(const days of triples.filter((_,i)=>i%2===0)){
 const free=WEEKDAYS.filter(d=>!hard.includes(d)),h=Object.fromEntries(hard.map(d=>[d,'hard'])),m=Object.fromEntries(hard.map(d=>[d,90])),tags={grid:'other combat as well',time:'the same time every day',kit:'full gym',experience:'some',goal:'balanced'};
 run({...person(days,hard),combat:{...h,[free[0]]:'moderate'},combatMinutes:{...m,[free[0]]:60}},{...tags,also:'a moderate combat day too'});
 run({...person(days,hard),combat:{...h,[free[1]]:'light'},combatMinutes:{...m,[free[1]]:45}},{...tags,also:'a light combat day too'});
 run({...person(days,hard),combatMinutes:Object.fromEntries(hard.map(d=>[d,null]))},{...tags,also:'combat length unknown'});
 run(person(days,[...hard,free[2]]),{...tags,also:'four hard days'});
}
const per=x=>({theApp:Math.round(10*x.theApp/Math.max(1,T.measured.normalWeeks))/10,moved:Math.round(10*x.moved/Math.max(1,T.measured.normalWeeks))/10});
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const result={note:'Claude Cycle 8 audit of the three-hard-day offer (move lifting to a day after hard combat). Invented athletes. No programme is changed by this script.',source:git('rev-parse','HEAD'),athletes:T.athletes,notRunBecauseNoOfferIsPossibleOnThatCalendar:skipped,failedToBuild:T.failedToBuild,offers:T.offers,noOffer:T.noOffer,checksFailed:add(Object.values(T.checks),n=>n),checks:T.checks,
 whyNoOffer:T.noOfferReasons,forTheOffers:{weeksCompared:T.measured.weeks,visitsChecked:T.measured.visits,easierVersionsBuilt:T.measured.easierVersionsBuilt,matchedDateReadiness:T.measured.matchedDateReadiness,loadedSetsBetweenTwoHardDaysPerNormalWeek:per(T.measured.loadedSetsBetweenTwoHardDaysPerNormalWeek),loadedSetsTheDayBeforeAHardDayPerNormalWeek:per(T.measured.loadedSetsTheDayBeforeAHardDayPerNormalWeek),loadedSetsAfterHardWithNoHardNextDayPerNormalWeek:per(T.measured.loadedSetsAfterHardWithNoHardNextDayPerNormalWeek)},
 byGroup:T.byGroup,examples:T.examples};
const OUT_FILE=process.argv.slice(2).find(a=>!a.startsWith('--'));
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
console.log(JSON.stringify({source:result.source,athletes:T.athletes,failedToBuild:T.failedToBuild,offers:T.offers,checksFailed:result.checksFailed,failed:Object.fromEntries(Object.entries(T.checks).filter(([,n])=>n)),whyNoOffer:T.noOfferReasons,forTheOffers:result.forTheOffers},null,1));
