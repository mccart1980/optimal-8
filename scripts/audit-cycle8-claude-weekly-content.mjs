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
//   ENGINE_ROOT=<checkout of another commit> node scripts/audit-cycle8-claude-weekly-content.mjs [out.json]
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const at=f=>import(pathToFileURL(root+'/src/'+f));
const {createAdaptivePrescription:make}=await at('adaptive-prescription-core.js');
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'];
const ARGS=process.argv.slice(2),OUT_FILE=ARGS.find(a=>!a.startsWith('--')),WITH_ROWS=ARGS.includes('--rows');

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
  pressSets:avg(w=>sets(w,isPress)),pullSets:avg(w=>sets(w,isPull)),verticalPullSets:avg(w=>sets(w,b=>isPull(b)&&VERTICAL.includes(b.id))),
  explosiveReps:avg(w=>add(blocks(w).filter(isExplosive),explosiveReps)),explosiveEveryNormalWeek:explosiveWeeks===n,explosiveNever:explosiveWeeks===0,
  techniqueOnlySets:avg(w=>sets(w,b=>b.kind==='power'&&b.techniqueOnly)),
  heavyLowRepSets:avg(w=>sets(w,b=>b.loadingIntent==='primary-strength')),
  legalDays:legal.length,dayAfterWithFreeNext:afterWithFreeNext.length,everyGymDayIsAHardDay:raw.days.every(d=>hard.includes(d)),
  // any note the builder attached about explosive work or pulling being left out (used from Cycle 8 on)
  notes:[...new Set(plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.warnings||[])).filter(t=>/explosive|power|pull/i.test(t)))].slice(0,6)};
}

const cohorts={};let failedToBuild=0;
for(const [name,layouts,combat,combatMinutes] of COHORTS){
 const rows=[];
 for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
  const raw={id:'weekly-content',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
  let plan;try{plan=make(raw);}catch{failedToBuild++;continue;}
  rows.push(measure({...raw,kit},plan));
 }
 const N=rows.length,mean=k=>r1(add(rows,r=>r[k])/N),count=f=>rows.filter(f).length;
 const withLegal=rows.filter(r=>r.legalDays>0),fullKitTwoPullSlots=rows.filter(r=>r.kit==='full gym'&&r.pullSets>=4);
 cohorts[name]={programmes:N,
  perNormalWeek:{gymVisits:mean('visits'),easyVisits:mean('easyVisits'),loadedLegSets:mean('legSets'),legSetsTheDayBeforeHard:mean('legSetsDayBeforeHard'),legSetsTheDayAfterHard:mean('legSetsDayAfterHard'),legSetsSameDayAsHard:mean('legSetsSameDayAsHard'),pressSets:mean('pressSets'),pullingSets:mean('pullSets'),verticalPullingSets:mean('verticalPullSets'),explosiveReps:mean('explosiveReps'),techniqueOnlySets:mean('techniqueOnlySets'),heavyLowRepSets:mean('heavyLowRepSets')},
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
const result={note:'Claude Cycle 8 weekly-content count. Invented programmes. No programme is changed by this script.',source:git('rev-parse','HEAD'),failedToBuild,headline,cohorts};
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
console.log(JSON.stringify({source:result.source,failedToBuild,headline},null,1));
console.log('cohort'.padEnd(32)+'visits  easy  legs  (before/after/same)  press  pull  vert  explosive: any / every week / legal-day programmes');
for(const [k,c] of Object.entries(cohorts)){const p=c.perNormalWeek,e=c.explosive;console.log(k.padEnd(32)+String(p.gymVisits).padEnd(8)+String(p.easyVisits).padEnd(6)+String(p.loadedLegSets).padEnd(6)+('('+p.legSetsTheDayBeforeHard+'/'+p.legSetsTheDayAfterHard+'/'+p.legSetsSameDayAsHard+')').padEnd(21)+String(p.pressSets).padEnd(7)+String(p.pullingSets).padEnd(6)+String(p.verticalPullingSets).padEnd(6)+e.anyInANormalWeek+' / '+e.everyNormalWeek+' / '+e.programmesWithALegalDay+'   of '+c.programmes);}
