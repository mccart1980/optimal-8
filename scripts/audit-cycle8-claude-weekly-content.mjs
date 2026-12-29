// Claude, Cycle 8. What does a normal training week actually contain? Compare-only: this script builds programmes
// with the app's own builder, counts what is in them with its own separate counting code, and changes nothing.
//
// It exists because the Cycle 7 scores were argued from progression advice and gym-day offers, and nobody had counted
// the training itself. The first run (on 90f2062) showed that most fighter programmes had no explosive work, that
// fighters with three hard combat days had none at all, and that vertical pulling was nearly absent for everyone.
//
// Cohorts: 192 programmes each = 2 kits x 4 gym-day layouts x 4 goals x 2 experience levels x 3 session lengths.
//   main grid:      no combat, one hard day, two hard days, two hard + one moderate
//   congested grid: two hard + moderate + two light, three hard (Mon Wed Fri), three hard (Tue Thu Sat),
//                   two hard + two moderate
//
// Words used here
//   normal week        any week that is not a recovery week (9 of the 12)
//   loaded leg sets    squat-type and deadlift-type strength sets done with weight
//   pulling sets       every strength set whose pattern is "pull" (rows, pulldowns, pull-ups, ring rows)
//   vertical pulling   pulldowns and pull-ups
//   explosive work     jumps and throws that are NOT technique-only practice; counted in reps
//   legal day          a gym day that is not a hard combat day and not the day before or after one. This is the
//                      builder's own spacing rule for explosive work, restated here so the two can be compared.
//
//   node scripts/audit-cycle8-claude-weekly-content.mjs [out.json] [--rows]
//   node scripts/audit-cycle8-claude-weekly-content.mjs [out.json] --three-hard-pathways     (see the end of this file)
//   node scripts/audit-cycle8-claude-weekly-content.mjs [out.json] --three-hard-wide
//        every three-hard-day pattern x every three-gym-day layout x four goals x 30 and 60 minutes (9,800 calendars),
//        the app's own layout against the one built under liftAfterLastHardDay, with the week-by-week proof
//   node scripts/audit-cycle8-claude-weekly-content.mjs [out.json] --compare <earlier out.json made with --rows>
//        adds, programme by programme, every measure that went down or up against the earlier file
//   ENGINE_ROOT=<checkout of another commit> node scripts/audit-cycle8-claude-weekly-content.mjs [out.json]
import {pathToFileURL} from 'node:url';
import {writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const at=f=>import(pathToFileURL(root+'/src/'+f));
const {createAdaptivePrescription:make,doseForReadiness}=await at('adaptive-prescription-core.js');
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'];
const ARGS=process.argv.slice(2),COMPARE=ARGS.includes('--compare')?ARGS[ARGS.indexOf('--compare')+1]:null,OUT_FILE=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--compare'&&ARGS[i-1]!=='--explosive-allowance'&&ARGS[i-1]!=='--baseline-root'),WITH_ROWS=ARGS.includes('--rows');
// Compare-only switches. They ask the builder what it WOULD produce under a rule that is not in the app:
//   --neck-outside-allowance               the gentle neck hold is not counted when explosive work asks for room
//   --explosive-outside-allowance          the two explosive sets do not count against the weekly set allowance
//   --explosive-before-optional-accessory  an optional single accessory set (calf raise, face pull, leg curl) may give way
//   --explosive-before-easy-top-up         a short easy top-up (10 minutes or less) may give way, never for an engine goal
//   --throws-next-to-hard                  no gym day clear of hard combat: six throws, never a jump, the day before or after
//   --vertical-pull-on-deadlift-day        the deadlift-day visit takes a pulldown (or pull-ups) in place of its row
//   --explosive-for-every-goal             the chosen goal no longer keeps an athlete out of explosive work
//   --explosive-allowance 2|4              a separate capped allowance: that many explosive sets outside the weekly set limit
//   --lift-after-last-hard-day             three hard days: the builder itself lays the week out with lifting off the day between two hard days
// Under any switch the builder still refuses a week in which loaded leg, press, pulling, trunk or neck sets fall.
const SWITCHES={'--explosive-for-every-goal':'explosiveForEveryGoal','--neck-outside-allowance':'neckOutsideAllowance','--explosive-outside-allowance':'explosiveOutsideAllowance','--explosive-before-optional-accessory':'explosiveBeforeOptionalAccessory','--explosive-before-easy-top-up':'explosiveBeforeEasyTopUp','--throws-next-to-hard':'throwsNextToHard','--vertical-pull-on-deadlift-day':'verticalPullOnDeadliftDay','--lift-after-last-hard-day':'liftAfterLastHardDay'};
const MEASURE=Object.fromEntries(Object.entries(SWITCHES).filter(([flag])=>ARGS.includes(flag)).map(([,key])=>[key,true]));
// --explosive-allowance 2|4: a separate capped allowance of that many explosive sets a week (six or twelve reps).
if(ARGS.includes('--explosive-allowance'))MEASURE.explosiveAllowance=Number(ARGS[ARGS.indexOf('--explosive-allowance')+1]);
const MEASURING=Object.keys(MEASURE).length>0;
// The measured-only switches were taken out of the app's builder once the owner had decided (29 December 2026): the
// two-set explosive allowance and the three-hard-day lifting offer are now the app's own behaviour, the rest were not
// approved. The switch options above therefore only work on a tree that still has them: the last one is commit 3fb3326.
//   git worktree add /tmp/with-switches 3fb3326 && ENGINE_ROOT=/tmp/with-switches node scripts/audit-cycle8-claude-weekly-content.mjs out.json --explosive-allowance 4
const HAS_SWITCHES=/createAdaptivePrescription\(raw,measure/.test(readFileSync(root+'/src/adaptive-prescription-core.js','utf8'));
if(MEASURING&&!HAS_SWITCHES){console.error('The measured-only switches are not in this tree. Run this option with ENGINE_ROOT pointing at a checkout of commit 3fb3326 (see the comment at the top of the options).');process.exit(2);}
// The three-hard-day lifting move: a measuring switch on the older trees, the athlete's accepted choice in the app now.
const moveLift=raw=>HAS_SWITCHES?make(raw,{liftAfterLastHardDay:true}):make({...raw,liftAfterHardDay:true});
// --baseline-root <checkout>: every week of every programme of an athlete with combat training is also built by the
// builder in that checkout, and the two are compared week by week (the same proof as for a switch).
const BASE_ROOT=ARGS.includes('--baseline-root')?resolve(ARGS[ARGS.indexOf('--baseline-root')+1]):null;
const makeBase=BASE_ROOT?(await import(pathToFileURL(BASE_ROOT+'/src/adaptive-prescription-core.js'))).createAdaptivePrescription:null;

const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const MAIN_LAYOUTS=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const CONGESTED_LAYOUTS=[['mon','wed','sat'],['mon','wed','fri'],['wed','fri','sun'],['mon','wed','fri','sat']];
const COHORTS=[
 ['no combat',MAIN_LAYOUTS,{},{}],
 ['one hard day',MAIN_LAYOUTS,{thu:'hard'},{thu:90}],
 ['two hard days',MAIN_LAYOUTS,{tue:'hard',thu:'hard'},{tue:90,thu:90}],
 ['two hard + one moderate',MAIN_LAYOUTS,{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],
 ['two hard, moderate, two light',CONGESTED_LAYOUTS,{mon:'light',tue:'hard',wed:'light',thu:'hard',sat:'moderate'},{mon:45,tue:90,wed:45,thu:90,sat:60}],
 ['two hard, two moderate',CONGESTED_LAYOUTS,{mon:'moderate',tue:'hard',thu:'hard',sat:'moderate'},{mon:60,tue:90,thu:90,sat:60}],
 ['three hard (Mon Wed Fri)',CONGESTED_LAYOUTS,{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],
 ['three hard (Tue Thu Sat)',CONGESTED_LAYOUTS,{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}],
];

// ---- separate counting code (deliberately not shared with the app) ----
const NOLOAD=['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'];
const VERTICAL=['pulldown','pullup'];
const add=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),idx=d=>WEEKDAYS.indexOf(d),r1=x=>Math.round(x*10)/10;
const isLeg=b=>b.kind==='strength'&&!b.unloaded&&!NOLOAD.includes(b.id)&&['squat','hinge'].includes(b.pattern);
const isPress=b=>b.kind==='strength'&&!b.unloaded&&!NOLOAD.includes(b.id)&&b.pattern==='push';
const isPull=b=>b.kind==='strength'&&b.pattern==='pull';
const isExplosive=b=>b.kind==='power'&&!b.techniqueOnly;
const explosiveReps=b=>b.sets*b.reps[1]*(b.unilateral?2:1);
// days between a hard combat day h and a gym day d, going forward from d: 0 same day, 1 d is the day before, 6 the day after
const gap=(h,d)=>(idx(h)-idx(d)+7)%7;

function measure(raw,plan){
 const hard=WEEKDAYS.filter(d=>raw.combat[d]==='hard'),weeks=plan.weeks.filter(w=>w.phase!=='recovery'),n=weeks.length;
 const blocks=w=>w.sessions.flatMap(s=>s.blocks.map(b=>({...b,day:s.day})));
 const avg=f=>add(weeks,f)/n,sets=(w,test)=>add(blocks(w).filter(test),b=>b.sets);
 const near=(d,g)=>hard.some(h=>gap(h,d)===g);
 const legal=raw.days.filter(d=>!hard.some(h=>[0,1,6].includes(gap(h,d))));
 // the day after a hard day whose own next day is not hard: the last-hard-day-then-a-free-day slot
 const afterWithFreeNext=raw.days.filter(d=>near(d,6)&&!near(d,0)&&!near(d,1));
 const explosiveWeeks=weeks.filter(w=>blocks(w).some(isExplosive)).length;
 return {kit:raw.kit,layout:raw.days.join('+'),goal:raw.priority,experience:raw.experience,minutes:raw.minutes,
  visits:avg(w=>w.sessions.length),easyVisits:avg(w=>w.sessions.filter(s=>s.stress==='easy').length),
  legSets:avg(w=>sets(w,isLeg)),legSetsDayBeforeHard:avg(w=>sets(w,b=>isLeg(b)&&near(b.day,1))),legSetsDayAfterHard:avg(w=>sets(w,b=>isLeg(b)&&near(b.day,6))),legSetsSameDayAsHard:avg(w=>sets(w,b=>isLeg(b)&&near(b.day,0))),
  // between two hard days: the day after one and the day before the next. After the last hard day: the day after one, with the following day free of hard combat.
  legSetsBetweenTwoHardDays:avg(w=>sets(w,b=>isLeg(b)&&near(b.day,6)&&near(b.day,1))),legSetsAfterHardWithNextDayFree:avg(w=>sets(w,b=>isLeg(b)&&afterWithFreeNext.includes(b.day))),
  explosiveRepsDayBeforeHard:avg(w=>add(blocks(w).filter(b=>isExplosive(b)&&near(b.day,1)),explosiveReps)),explosiveRepsDayAfterHard:avg(w=>add(blocks(w).filter(b=>isExplosive(b)&&near(b.day,6)),explosiveReps)),explosiveRepsSameDayAsHard:avg(w=>add(blocks(w).filter(b=>isExplosive(b)&&near(b.day,0)),explosiveReps)),
  pressSets:avg(w=>sets(w,isPress)),pullSets:avg(w=>sets(w,isPull)),verticalPullSets:avg(w=>sets(w,b=>isPull(b)&&VERTICAL.includes(b.id))),
  explosiveReps:avg(w=>add(blocks(w).filter(isExplosive),explosiveReps)),explosiveEveryNormalWeek:explosiveWeeks===n,explosiveNever:explosiveWeeks===0,
  techniqueOnlySets:avg(w=>sets(w,b=>b.kind==='power'&&b.techniqueOnly)),
  // what could be asked to make room for something else: counted so that nothing moves unseen
  smallerMuscleSets:avg(w=>sets(w,b=>b.kind==='accessory')),trunkSets:avg(w=>sets(w,b=>b.pattern==='trunk')),neckSets:avg(w=>sets(w,b=>b.pattern==='neck')),
  conditioningMinutes:avg(w=>add(blocks(w).filter(b=>['aerobic','interval'].includes(b.kind)),b=>b.minutes||0)),allSets:avg(w=>add(blocks(w),b=>b.sets||0)),
  heavyLowRepSets:avg(w=>sets(w,b=>b.loadingIntent==='primary-strength')),
  legalDays:legal.length,dayAfterWithFreeNext:afterWithFreeNext.length,everyGymDayIsAHardDay:raw.days.every(d=>hard.includes(d)),
  // any note the builder attached about explosive work or pulling being left out (used from Cycle 8 on)
  notes:[...new Set(plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.warnings||[])).filter(t=>/explosive|power|pull/i.test(t)))].slice(0,6)};
}

// ---- Week-by-week proof, used by the pathway measures below and by every run made with a switch. ----
// Week-by-week proof for a calendar the builder laid out under the switch, against the app's own calendar.
const layoutOf=pl=>pl.weeks.map(w=>w.sessions.map(s=>s.day+':'+s.kind+':'+s.stress).join(',')).join('|');
const mainOf=w=>{const b=w.sessions.flatMap(s=>s.blocks),n=f=>add(b.filter(f),x=>x.sets||0),loaded=x=>x.kind==='strength'&&!x.unloaded;return {squat:n(x=>loaded(x)&&x.pattern==='squat'),hinge:n(x=>loaded(x)&&x.pattern==='hinge'),press:n(x=>x.kind==='strength'&&x.pattern==='push'),pull:n(x=>x.kind==='strength'&&x.pattern==='pull'),trunk:n(x=>x.pattern==='trunk'),neck:n(x=>x.pattern==='neck'),explosiveReps:add(b.filter(isExplosive),explosiveReps),smallerMuscle:n(x=>x.kind==='accessory'),heavyLowRepSets:n(x=>loaded(x)&&Array.isArray(x.reps)&&x.reps[1]<=5),conditioningMinutes:add(b.filter(x=>['conditioning','aerobic'].includes(x.kind)||x.id==='easy-base'),x=>x.minutes||0)};};
const proof=(raw,app,sw,P)=>{
 const hard=WEEKDAYS.filter(d=>raw.combat[d]==='hard'),nearHard=d=>hard.some(h=>[0,1,6].includes(gap(h,d)));
 sw.weeks.forEach((w,i)=>{P.weeks++;
  const was=mainOf(app.weeks[i]),is=mainOf(w),allSets=x=>add(x.sessions.flatMap(q=>q.blocks),b=>b.sets||0),more=allSets(w)-allSets(app.weeks[i]);
  P.setsAddedInAWeek[more]=(P.setsAddedInAWeek[more]||0)+1;if(w.phase!=='recovery'&&hard.length){P.explosiveRepsInANormalWeek[is.explosiveReps]=(P.explosiveRepsInANormalWeek[is.explosiveReps]||0)+1;}
  for(const q of w.sessions)for(const b of q.blocks.filter(isExplosive)){if(b.id==='broad-jump'&&(raw.combat[q.day]||'none')!=='none'&&!app.weeks[i].sessions.find(z=>z.day===q.day)?.blocks.some(z=>z.id==='broad-jump'))P.jumpsAddedOnACombatDay++;}
  for(const k of Object.keys(was))if(is[k]<was[k]-1e-9)P.weeksWithLess[k]=(P.weeksWithLess[k]||0)+1;
  if(w.sessions.filter(s=>s.stress==='easy').length!==app.weeks[i].sessions.filter(s=>s.stress==='easy').length)P.weeksWithADifferentNumberOfEasyVisits++;
  const training=w.sessions.filter(s=>s.stress!=='easy').map(s=>idx(s.day)).sort((a,b)=>a-b),before=app.weeks[i].sessions.filter(s=>s.stress!=='easy').map(s=>idx(s.day)).sort((a,b)=>a-b),consecutive=t=>t.filter((d,k)=>t.some((e,j)=>j!==k&&[1,6].includes(Math.abs(d-e)))).length;
  if(consecutive(training)>consecutive(before))P.weeksWithMoreTrainingVisitsOnConsecutiveDays++;
  for(const s of w.sessions){P.visits++;
   if(s.plannedMinutes>s.minutes)P.visitsOverTheirTime++;
   if(s.stress==='hard'&&nearHard(s.day))P.hardGymVisitsOnOrNextToAHardCombatDay++;
   if(s.blocks.some(b=>isExplosive(b))&&nearHard(s.day))P.explosiveWorkOnOrNextToAHardCombatDay++;
   if(s.blocks.some(b=>b.kind==='strength'&&!b.unloaded&&Array.isArray(b.reps)&&b.reps[1]<=5&&b.loadingIntent==='primary-strength'))P.heavyLowRepBlocks++;
   if(hard.includes(s.day)&&s.blocks.some(b=>b.kind==='strength'&&!b.unloaded))P.loadedLiftingOnAHardCombatDay++;
   // The amber and red versions of the visit: they must exist, fit the time, and never ask for more than the normal visit.
   for(const status of ['Y','R']){
    try{const easier=doseForReadiness(s,status,{equipment:raw.equipment}),sets=b=>add(b,x=>x.sets||0);
     if(!easier||!Array.isArray(easier.blocks))P.easierVersionMissing++;
     else{if(sets(easier.blocks)>sets(s.blocks))P.easierVersionAsksForMoreSets++;if((easier.plannedMinutes??0)>s.minutes)P.easierVersionOverTime++;if(easier.blocks.some(b=>isExplosive(b)))P.easierVersionKeepsExplosiveWork++;}
    }catch{P.easierVersionFailsToBuild++;}
   }
  }
 });
};
const newProof=()=>({weeks:0,visits:0,setsAddedInAWeek:{},explosiveRepsInANormalWeek:{},jumpsAddedOnACombatDay:0,visitsOverTheirTime:0,hardGymVisitsOnOrNextToAHardCombatDay:0,explosiveWorkOnOrNextToAHardCombatDay:0,heavyLowRepBlocks:0,loadedLiftingOnAHardCombatDay:0,weeksWithLess:{},weeksWithADifferentNumberOfEasyVisits:0,weeksWithMoreTrainingVisitsOnConsecutiveDays:0,easierVersionMissing:0,easierVersionFailsToBuild:0,easierVersionAsksForMoreSets:0,easierVersionOverTime:0,easierVersionKeepsExplosiveWork:0});

// ---- F3(i), wide. ChatGPT's wider audit found the first relocation switch moved visits it should not have. This mode
// repeats that audit: 35 three-hard-day patterns x 35 three-gym-day layouts x 4 goals x 30 and 60 minutes. ----
if(ARGS.includes('--three-hard-wide')){
 const triples=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++)triples.push([WEEKDAYS[a],WEEKDAYS[b],WEEKDAYS[c]]);
 const prev=d=>WEEKDAYS[(idx(d)+6)%7],next=d=>WEEKDAYS[(idx(d)+1)%7];
 const R={calendars:0,failedToBuild:0,changed:0,changedWithNoDayAfterAHardDayWithAFreeDayAfter:0,programmesWithMoreTrainingVisitsOnConsecutiveDays:0,programmesWithMoreTrainingVisitsTheDayBeforeAHardDay:0,programmesWithFewerTrainingVisitsBetweenTwoHardDays:0,programmesWhereAVisitChangedKindOrEffort:0,legSetsPerNormalWeek:{},examples:[]},P=newProof(),before=[],after=[];
 for(const hardDays of triples)for(const days of triples)for(const priority of ['balanced','strength','power','engine'])for(const minutes of [30,60]){
  const combat=Object.fromEntries(hardDays.map(d=>[d,'hard'])),raw={id:'weekly-content',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience:'some',equipment:KITS['full gym'],combat,combatMinutes:Object.fromEntries(hardDays.map(d=>[d,90])),kit:'full gym'};
  R.calendars++;let app,sw;try{app=make(raw);sw=moveLift(raw);}catch{R.failedToBuild++;continue;}
  if(layoutOf(app)===layoutOf(sw))continue;
  R.changed++;
  if(!days.some(d=>!hardDays.includes(d)&&hardDays.includes(prev(d))&&!hardDays.includes(next(d))))R.changedWithNoDayAfterAHardDayWithAFreeDayAfter++;
  const tr=w=>w.sessions.filter(s=>s.stress!=='easy').map(s=>s.day),pairs=t=>t.filter(d=>t.includes(next(d))).length,between=t=>t.filter(d=>hardDays.includes(prev(d))&&hardDays.includes(next(d))).length,dayBefore=t=>t.filter(d=>hardDays.includes(next(d))).length,shape=w=>w.sessions.map(s=>s.kind+'/'+s.stress).sort().join('|');
  if(sw.weeks.some((w,i)=>pairs(tr(w))>pairs(tr(app.weeks[i]))))R.programmesWithMoreTrainingVisitsOnConsecutiveDays++;
  if(sw.weeks.some((w,i)=>dayBefore(tr(w))>dayBefore(tr(app.weeks[i]))))R.programmesWithMoreTrainingVisitsTheDayBeforeAHardDay++;
  if(sw.weeks.every((w,i)=>between(tr(w))<=between(tr(app.weeks[i])))&&sw.weeks.some((w,i)=>between(tr(w))<between(tr(app.weeks[i]))))R.programmesWithFewerTrainingVisitsBetweenTwoHardDays++;
  if(sw.weeks.some((w,i)=>shape(w)!==shape(app.weeks[i])))R.programmesWhereAVisitChangedKindOrEffort++;
  proof(raw,app,sw,P);before.push(measure(raw,app));after.push(measure(raw,sw));
  if(R.examples.length<3)R.examples.push({hardDays:hardDays.join('+'),gymDays:days.join('+'),goal:priority,minutes,theApp:app.weeks[0].sessions.map(s=>s.day+' '+s.kind+' ('+s.stress+')').join(', '),underTheSwitch:sw.weeks[0].sessions.map(s=>s.day+' '+s.kind+' ('+s.stress+')').join(', ')});
 }
 const mean=(rows,k)=>rows.length?r1(add(rows,r=>r[k])/rows.length):null;
 for(const k of ['legSets','legSetsDayBeforeHard','legSetsBetweenTwoHardDays','legSetsAfterHardWithNextDayFree','pressSets','pullSets','trunkSets','allSets'])R.legSetsPerNormalWeek[k]={theApp:mean(before,k),underTheSwitch:mean(after,k)};
 const gitHead=(()=>{try{return execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{return null;}})();
 const result={note:'Claude Cycle 8, F3(i), wide audit after ChatGPT\'s challenge. Every three-hard-day pattern with every three-gym-day layout. Measured only; not in the app.',source:gitHead,...R,forTheChangedProgrammesPerNormalWeek:R.legSetsPerNormalWeek,weekByWeekProofForTheChangedProgrammes:P};
 delete result.legSetsPerNormalWeek;
 if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
 console.log(JSON.stringify(result,null,1));
 process.exit(0);
}
// ---- F3: three hard combat days a week. Three pathways, each measured on its own. None is in the app. ----
// (i)   Lifting on the day after the LAST hard day, when the day after that is free of hard combat, instead of on a day
//       that sits between two hard days. The builder lays the calendar out itself under its measuring switch
//       (liftAfterLastHardDay), every week is rebuilt, and the result is checked week by week: time, spacing from hard
//       combat, the amber and red versions of every visit, and that no main work is lost in any single week.
//       (The first version of this measure exchanged two visits by hand. It is kept alongside as a cross-check.)
// (ii)  Six medicine-ball throws, never a jump, on a lifting visit the day before or after a hard day. This is the
//       builder's own measuring switch (throwsNextToHard), with and without the weekly set allowance in the way.
// (iii) Lifting after sparring on the same day, for the athlete whose every gym day is a hard combat day. Measured by
//       taking the moderate lifting visit the builder gives the SAME athlete when the last gym day is one day later,
//       and counting it on the last hard day in place of the easy visit there.
// (iii) re-arranges visits the builder already made, so its set counts are the builder's. What it cannot show is
// anything the builder would add or withhold because of the new position. (i) and (ii) are built by the builder itself.
if(ARGS.includes('--three-hard-pathways')){
 const KEYS=['easyVisits','legSets','legSetsDayBeforeHard','legSetsDayAfterHard','legSetsSameDayAsHard','legSetsBetweenTwoHardDays','legSetsAfterHardWithNextDayFree','pressSets','pullSets','trunkSets','explosiveReps','explosiveRepsDayBeforeHard','explosiveRepsDayAfterHard','allSets'];
 const table=rows=>rows.length?Object.fromEntries(KEYS.map(k=>[k,r1(add(rows,r=>r[k])/rows.length)])):null;
 const lower=(before,after)=>{const out={};before.forEach((b,i)=>{for(const k of ['legSets','pressSets','pullSets','trunkSets','neckSets','smallerMuscleSets','conditioningMinutes'])if(after[i][k]<b[k]-1e-9)out[k]=(out[k]||0)+1;});return Object.keys(out).length?out:'nothing, in any programme';};
 const exchange=(plan,a,b)=>({...plan,weeks:plan.weeks.map(w=>{const A=w.sessions.find(s=>s.day===a),B=w.sessions.find(s=>s.day===b);return {...w,sessions:w.sessions.map(s=>s===A?{...B,day:a}:s===B?{...A,day:b}:s)};})});
 const out={};
 for(const [name,layouts,combat,combatMinutes] of COHORTS.filter(c=>c[0].startsWith('three hard'))){
  const hard=WEEKDAYS.filter(d=>combat[d]==='hard'),near=(d,g)=>hard.some(h=>gap(h,d)===g),next=d=>WEEKDAYS[(idx(d)+1)%7],prev=d=>WEEKDAYS[(idx(d)+6)%7];
  const built=[],one={has:[],already:[],before:[],after:[],byHand:[],changedWithoutThatDay:0,proof:newProof(),appProof:newProof()},two={before:[],after:[],afterOutside:[]},three={before:[],after:[]};
  for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
   const raw={id:'weekly-content',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes,kit},plan=make(raw),row=measure(raw,plan);
   built.push(row);
   // (i)
   const target=days.find(d=>near(d,6)&&!near(d,0)&&!near(d,1));
   const switched=moveLift(raw),moved=layoutOf(switched)!==layoutOf(plan);
   if(moved&&!target)one.changedWithoutThatDay++;
   if(target){one.has.push(row);
    if(moved){one.before.push(row);one.after.push(measure(raw,switched));proof(raw,plan,switched,one.proof);proof(raw,plan,plan,one.appProof);
     const donor=prev(prev(target));if(days.includes(donor)&&plan.weeks.every(w=>w.sessions.some(s=>s.day===donor)))one.byHand.push(measure(raw,exchange(plan,donor,target)));}
    else if(row.legSetsAfterHardWithNextDayFree>0)one.already.push(row);
   }
   // (ii)
   if(HAS_SWITCHES){two.before.push(row);two.after.push(measure(raw,make(raw,{throwsNextToHard:true})));two.afterOutside.push(measure(raw,make(raw,{throwsNextToHard:true,explosiveOutsideAllowance:true})));}
   // (iii)
   if(days.every(d=>hard.includes(d))){
    const last=[...days].sort((a,b)=>idx(a)-idx(b)).at(-1),later=next(last);
    if(!hard.includes(later)){
     const standIn=make({...raw,days:days.map(d=>d===last?later:d)});
     const moved={...plan,weeks:plan.weeks.map((w,i)=>{const from=standIn.weeks[i].sessions.find(s=>s.day===later);return {...w,sessions:w.sessions.map(s=>s.day===last&&from?{...from,day:last}:s)};})};
     three.before.push(row);three.after.push(measure(raw,moved));
    }
   }
  }
  const gets=rows=>({everyNormalWeek:rows.filter(r=>r.explosiveEveryNormalWeek).length,someWeeks:rows.filter(r=>!r.explosiveEveryNormalWeek&&!r.explosiveNever).length,never:rows.filter(r=>r.explosiveNever).length});
  out[name]={programmes:built.length,asBuilt:{...table(built),noLoadedLegWork:built.filter(r=>r.legSets===0).length,everyVisitEasy:built.filter(r=>r.easyVisits===r.visits).length,explosive:gets(built)},
   'pathway i: lift the day after the last hard day':{howMeasured:'the builder lays out and rebuilds every week under its measuring switch',programmesWithThatDay:one.has.length,alreadyLiftThere:one.already.length,wouldChange:one.before.length,changedWithoutThatDay:one.changedWithoutThatDay,forThoseThatChange:{before:table(one.before),after:table(one.after),afterWhenTheTwoVisitsAreExchangedByHand:table(one.byHand)},lowerAfterPerNormalWeek:one.before.length?lower(one.before,one.after):null,
    weekByWeekProof:one.before.length?{note:'Every week of every changed programme, recovery weeks included. weeksWithLess counts weeks in which a main measure is below the same week of the app\u2019s own calendar. The second block applies the same checks to the app\u2019s own calendar for the same programmes.',builtUnderTheSwitch:one.proof,theAppsOwnCalendar:one.appProof}:null},
   'pathway ii: six throws next to a hard day':!HAS_SWITCHES?'not approved and not in the app: its measuring switch was removed. Evidence: docs/evidence/cycle8-claude-three-hard-pathways-3fb3326.json':{programmes:two.before.length,withAMedicineBallAndWall:two.before.filter(r=>r.kit==='full gym').length,
    insideTheWeeklySetAllowance:{explosive:gets(two.after),perNormalWeek:table(two.after),lowerAfter:lower(two.before,two.after)},
    outsideTheWeeklySetAllowance:{explosive:gets(two.afterOutside),perNormalWeek:table(two.afterOutside),lowerAfter:lower(two.before,two.afterOutside)}},
   'pathway iii: lift after sparring on the same day':{programmesWithEveryGymDayOnAHardDay:three.before.length,forThose:{before:table(three.before),after:table(three.after)},lowerAfter:three.before.length?lower(three.before,three.after):null}};
 }
 const gitHead=(()=>{try{return execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{return null;}})();
 const result={note:'Claude Cycle 8, F3. Three hard combat days a week: three pathways, measured only. None is in the app; each needs the owner\'s decision. Per normal week, averaged over the programmes named.',source:gitHead,threeHardDayPathways:out};
 if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
 console.log(JSON.stringify(result,null,1));
 process.exit(0);
}

const cohorts={},allRows={},PROOF=newProof();let failedToBuild=0;
for(const [name,layouts,combat,combatMinutes] of COHORTS){
 const rows=allRows[name]=[];
 for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
  const raw={id:'weekly-content',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
  let plan;try{plan=MEASURING?make(raw,MEASURE):make(raw);}catch{failedToBuild++;continue;}
  if((MEASURING||makeBase)&&Object.keys(combat).length){const app=makeBase?makeBase(raw):make(raw);proof(raw,app,plan,PROOF);if(JSON.stringify(app.weeks)!==JSON.stringify(plan.weeks))PROOF.programmesChanged=(PROOF.programmesChanged||0)+1;}
  rows.push(measure({...raw,kit},plan));
 }
 const N=rows.length,mean=k=>r1(add(rows,r=>r[k])/N),count=f=>rows.filter(f).length;
 const withLegal=rows.filter(r=>r.legalDays>0),fullKitTwoPullSlots=rows.filter(r=>r.kit==='full gym'&&r.pullSets>=4);
 cohorts[name]={programmes:N,
  perNormalWeek:{gymVisits:mean('visits'),easyVisits:mean('easyVisits'),loadedLegSets:mean('legSets'),legSetsTheDayBeforeHard:mean('legSetsDayBeforeHard'),legSetsTheDayAfterHard:mean('legSetsDayAfterHard'),legSetsSameDayAsHard:mean('legSetsSameDayAsHard'),pressSets:mean('pressSets'),pullingSets:mean('pullSets'),verticalPullingSets:mean('verticalPullSets'),explosiveReps:mean('explosiveReps'),techniqueOnlySets:mean('techniqueOnlySets'),heavyLowRepSets:mean('heavyLowRepSets'),smallerMuscleSets:mean('smallerMuscleSets'),trunkSets:mean('trunkSets'),neckSets:mean('neckSets'),conditioningMinutes:mean('conditioningMinutes'),allSets:mean('allSets')},
  explosive:{anyInANormalWeek:count(r=>!r.explosiveNever),everyNormalWeek:count(r=>r.explosiveEveryNormalWeek),never:count(r=>r.explosiveNever),
   programmesWithALegalDay:withLegal.length,ofThoseEveryNormalWeek:withLegal.filter(r=>r.explosiveEveryNormalWeek).length,ofThoseNever:withLegal.filter(r=>r.explosiveNever).length,
   programmesWithNoLegalDay:N-withLegal.length,
   everyNormalWeekByGoal:Object.fromEntries(['balanced','strength','power','engine'].map(g=>[g,count(r=>r.goal===g&&r.explosiveEveryNormalWeek)+' of '+count(r=>r.goal===g)]))},
  pulling:{noPullingAtAll:count(r=>r.pullSets===0),under4SetsAWeek:count(r=>r.pullSets<4),anyVerticalPulling:count(r=>r.verticalPullSets>0),
   fullKitWithTwoOrMorePullSlots:fullKitTwoPullSlots.length,ofThoseWithVerticalPulling:fullKitTwoPullSlots.filter(r=>r.verticalPullSets>0).length},
  legs:{noLoadedLegWork:count(r=>r.legSets===0),under4SetsAWeek:count(r=>r.legSets<4),under6SetsAWeek:count(r=>r.legSets<6)},
  visits:{everyVisitEasy:count(r=>r.easyVisits===r.visits),halfOrMoreEasy:count(r=>r.easyVisits*2>=r.visits)},
  threeHardDaySlots:{aDayAfterHardWithTheNextDayFree:count(r=>r.legalDays===0&&r.dayAfterWithFreeNext>0),everyGymDayIsAHardDay:count(r=>r.everyGymDayIsAHardDay)},
  ...(WITH_ROWS?{rows}:{})};
}
const fighters=Object.entries(cohorts).filter(([k])=>k!=='no combat').map(([,v])=>v),sum=f=>add(fighters,f);
const headline={fighterProgrammes:sum(c=>c.programmes),
 withALegalDayForExplosiveWork:sum(c=>c.explosive.programmesWithALegalDay),ofThoseExplosiveEveryNormalWeek:sum(c=>c.explosive.ofThoseEveryNormalWeek),ofThoseNoExplosiveWorkAtAll:sum(c=>c.explosive.ofThoseNever),
 withNoLegalDay:sum(c=>c.explosive.programmesWithNoLegalDay),ofThoseWithAnyExplosiveWork:sum(c=>c.explosive.anyInANormalWeek-(c.explosive.programmesWithALegalDay-c.explosive.ofThoseNever)),
 fullKitWithTwoOrMorePullSlots:sum(c=>c.pulling.fullKitWithTwoOrMorePullSlots),ofThoseWithVerticalPulling:sum(c=>c.pulling.ofThoseWithVerticalPulling),
 noCombatWithNoVerticalPulling:cohorts['no combat'].programmes-cohorts['no combat'].pulling.anyVerticalPulling};
const git=(...a)=>{try{return execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();}catch{return null;}};
// Programme by programme against an earlier run: how many programmes have each measure lower, and how many higher.
let comparedWith=null;
if(COMPARE){
 const earlier=JSON.parse(readFileSync(COMPARE,'utf8')),KEYS=['legSets','pressSets','pullSets','trunkSets','neckSets','conditioningMinutes','smallerMuscleSets','explosiveReps','allSets','verticalPullSets','techniqueOnlySets','legSetsDayBeforeHard','easyVisits'];
 const down={},up={};let matched=0;
 for(const [name,rows] of Object.entries(allRows)){
  const old=earlier.cohorts?.[name]?.rows;if(!old)throw Error('The earlier file has no rows for "'+name+'". Make it with --rows.');
  rows.forEach((now,i)=>{const was=old[i];if(['kit','layout','goal','experience','minutes'].some(k=>was[k]!==now[k]))throw Error('The two runs do not list the same programmes.');matched++;
   for(const k of KEYS){if(was[k]==null)continue;const d=now[k]-was[k];
    if(d<-1e-9){const t=down[k]??={programmes:0,totalPerNormalWeek:0,example:name+' | '+now.kit+' | '+now.layout+' | '+now.goal+' | '+now.experience+' | '+now.minutes+' min: '+r1(was[k])+' to '+r1(now[k])};t.programmes++;t.totalPerNormalWeek=r1(t.totalPerNormalWeek+d);}
    if(d>1e-9){const t=up[k]??={programmes:0,totalPerNormalWeek:0};t.programmes++;t.totalPerNormalWeek=r1(t.totalPerNormalWeek+d);}}});
 }
 comparedWith={earlierSource:earlier.source,earlierSwitches:earlier.compareOnlySwitches,programmesCompared:matched,wentDown:Object.keys(down).length?down:'nothing, in any programme',wentUp:Object.keys(up).length?up:'nothing'};
}
const result={note:'Claude Cycle 8 weekly-content count. Invented programmes. No programme is changed by this script.',source:git('rev-parse','HEAD'),compareOnlySwitches:MEASURING?Object.entries(MEASURE).map(([k,v])=>v===true?k:k+'='+v):'none: this is what the app builds',failedToBuild,headline,...(comparedWith?{comparedWith}:{}),...(MEASURING||makeBase?{weekByWeekProofForAthletesWithCombat:{baseline:makeBase?BASE_ROOT:'the same tree without the switch',note:'Every week of every programme of an athlete with combat training, built with the switch, against the same week of the app\u2019s own build. weeksWithLess counts weeks in which a measure is below the app\u2019s week.',...PROOF}}:{}),cohorts};
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
console.log(JSON.stringify({source:result.source,failedToBuild,headline,...(comparedWith?{comparedWith}:{}),...(MEASURING||makeBase?{weekByWeekProof:PROOF}:{})},null,1));
console.log('cohort'.padEnd(32)+'visits  easy  legs  (before/after/same)  press  pull  vert  explosive: any / every week / legal-day programmes');
for(const [k,c] of Object.entries(cohorts)){const p=c.perNormalWeek,e=c.explosive;console.log(k.padEnd(32)+String(p.gymVisits).padEnd(8)+String(p.easyVisits).padEnd(6)+String(p.loadedLegSets).padEnd(6)+('('+p.legSetsTheDayBeforeHard+'/'+p.legSetsTheDayAfterHard+'/'+p.legSetsSameDayAsHard+')').padEnd(21)+String(p.pressSets).padEnd(7)+String(p.pullingSets).padEnd(6)+String(p.verticalPullingSets).padEnd(6)+e.anyInANormalWeek+' / '+e.everyNormalWeek+' / '+e.programmesWithALegalDay+'   of '+c.programmes);}
