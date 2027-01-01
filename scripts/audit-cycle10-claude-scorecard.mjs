// CYCLE 10 SCORECARD (Claude). What the programme builder puts in a week, measured against the Cycle 10 targets and
// split by equipment, visit length, hard-sparring density, goal and experience. Invented athletes only. This script
// builds programmes and counts; it changes nothing in the app. Its counting code is its own and shares none with the app.
//
//   node scripts/audit-cycle10-claude-scorecard.mjs [out.json] [--baseline-root <checkout of an earlier commit>]
//   ENGINE_ROOT=<checkout> node scripts/audit-cycle10-claude-scorecard.mjs out.json      (measure another tree)
//
// The same 1,536 programmes as the Cycle 8 weekly-content count: 192 with no combat training ("trained") and 1,344
// with it ("fighters"), over two kits, four layouts, four goals, two experience levels and three visit lengths.
//
// With --baseline-root every programme is also built by the earlier tree and the two are compared week by week:
// a normal week counts as "less" if any loaded leg, press, pull or trunk sets, conditioning or easy minutes,
// explosive reps or heavy low-rep sets went down, or any single exercise lost sets.
//
// TIME USED (changed 1 January 2027, measurement only, agreed in review). Unused booked minutes are not a shortfall
// in themselves. The first figures, "time", are kept exactly as they were so earlier scorecards still compare: the
// median share of a non-easy visit used, and the programmes under 60%. They mix two different things, so every visit
// of a normal week is now also reported by what kind of day it is ("timeByKindOfVisit"):
//   easy days                          visits the plan labels easy. Short on purpose.
//   protected, next to hard combat     a non-easy visit on a hard combat day or the day before or after one. Short on
//                                      purpose: the recovery rules hold work back there.
//   clear-day lifting, hard visit      a visit the plan labels hard, with strength work, no combat that day, and a
//                                      full day clear of hard combat each side. The only visits where spare time is
//                                      room that could be used without touching a recovery rule or a visit's label.
//   clear-day lifting, moderate visit  the same day, but a visit the plan labels moderate (its weekly limit on hard
//                                      gym visits is reached, or it is a support visit). Short on purpose as well.
//   clear of hard combat, other combat a non-easy visit clear of hard combat, with light or moderate combat that day.
//   clear day, no lifting              a non-easy visit on such a day with no strength work in it.
//   no hard combat in the week         every non-easy visit of an athlete with no hard combat day.
// The 251 fighter programmes "under 60%" in the first figures are nearly all the second kind.
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const ARGS=process.argv.slice(2),OUT=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--baseline-root');
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const load=async r=>(await import(pathToFileURL(r+'/src/adaptive-prescription-core.js')));
const {createAdaptivePrescription:make,doseForReadiness}=await load(root);
const BASE_ROOT=ARGS.includes('--baseline-root')?resolve(ARGS[ARGS.indexOf('--baseline-root')+1]):null;
const makeBase=BASE_ROOT?(await load(BASE_ROOT)).createAdaptivePrescription:null;
const git=(r,...a)=>{try{return execFileSync('git',['-C',r,...a],{encoding:'utf8'}).trim();}catch{return null;}};

const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'],idx=d=>WEEKDAYS.indexOf(d);
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const MAIN=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const CONGESTED=[['mon','wed','sat'],['mon','wed','fri'],['wed','fri','sun'],['mon','wed','fri','sat']];
const COHORTS=[
 ['no combat',MAIN,{},{}],
 ['one hard day',MAIN,{thu:'hard'},{thu:90}],
 ['two hard days',MAIN,{tue:'hard',thu:'hard'},{tue:90,thu:90}],
 ['two hard + one moderate',MAIN,{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],
 ['two hard, moderate, two light',CONGESTED,{mon:'light',tue:'hard',wed:'light',thu:'hard',sat:'moderate'},{mon:45,tue:90,wed:45,thu:90,sat:60}],
 ['two hard, two moderate',CONGESTED,{mon:'moderate',tue:'hard',thu:'hard',sat:'moderate'},{mon:60,tue:90,thu:90,sat:60}],
 ['three hard (Mon Wed Fri)',CONGESTED,{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],
 ['three hard (Tue Thu Sat)',CONGESTED,{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}],
];
// ---- this script's own counting ----
const NOLOAD=['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'];
const add=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),r1=x=>Math.round(x*10)/10,median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor((s.length-1)/2)]:null;};
const circ=(a,b)=>{const g=Math.abs(idx(a)-idx(b));return Math.min(g,7-g);};
const isLeg=b=>b.kind==='strength'&&!b.unloaded&&!NOLOAD.includes(b.id)&&['squat','hinge'].includes(b.pattern);
const isPress=b=>b.kind==='strength'&&!b.unloaded&&!NOLOAD.includes(b.id)&&b.pattern==='push';
const isPull=b=>b.kind==='strength'&&b.pattern==='pull';
const isExplosive=b=>b.kind==='power'&&!b.techniqueOnly;
// heavy low-rep: a loaded main lift the plan marks as primary strength work, or any loaded strength lift whose top of range is five or under
const isHeavy=b=>b.kind==='strength'&&!b.unloaded&&!NOLOAD.includes(b.id)&&(b.loadingIntent==='primary-strength'||Array.isArray(b.reps)&&b.reps[1]<=5);
const quantities=w=>{const o={};const put=(k,n)=>{o[k]=(o[k]||0)+n;};
 for(const s of w.sessions)for(const b of s.blocks){
  if(isExplosive(b)){put('explosive reps',b.sets*b.reps[1]*(b.unilateral?2:1));continue;}
  if(b.sets){put('sets of '+b.id,b.sets);if(isLeg(b))put('loaded leg sets',b.sets);if(isPress(b))put('loaded press sets',b.sets);if(isPull(b))put('pull sets',b.sets);if(b.pattern==='trunk')put('trunk sets',b.sets);if(isHeavy(b))put('heavy low-rep sets',b.sets);}
  else put('minutes of '+b.kind,b.minutes||0);
 }return o;};
function measure(raw,plan){
 const hard=WEEKDAYS.filter(d=>raw.combat[d]==='hard'),normal=plan.weeks.filter(w=>w.phase!=='recovery'),n=normal.length;
 const blocksOf=w=>w.sessions.flatMap(s=>s.blocks.map(b=>({...b,day:s.day})));
 const explosiveWeeks=normal.filter(w=>blocksOf(w).some(isExplosive)).length,heavyWeeks=normal.filter(w=>blocksOf(w).some(isHeavy)).length;
 // a day the explosive rule allows: not a hard combat day and not the day before or after one
 const explosiveDays=raw.days.filter(d=>!hard.some(h=>circ(h,d)<=1));
 // a day Rule B allows heavy work on: exactly one hard day in the week, no combat on the gym day, three clear days from the hard day
 const heavyDays=hard.length===1?raw.days.filter(d=>(raw.combat[d]||'none')==='none'&&circ(hard[0],d)>=3):hard.length===0?raw.days:[];
 // independent rule checks
 let heavyNearHard=0,explosiveNearHard=0,overTime=0,easedHeavy=0,easedExplosive=0,redLifting=0;
 for(const w of plan.weeks)for(const s of w.sessions){
  if(s.plannedMinutes>s.minutes)overTime++;
  for(const b of s.blocks){
   // Rule B, read from the owner's decision and written here on its own: with hard combat in the week a heavy primary
   // lift needs exactly one hard day, three clear days from it, no combat on the gym day or on the two days either
   // side of the hard day, a 90-minute hard visit outside a recovery week, and three minutes' rest.
   if(b.loadingIntent==='primary-strength'&&hard.length){const h=hard[0],quiet=[-2,-1,1,2].every(o=>(raw.combat[WEEKDAYS[(idx(h)+o+7)%7]]||'none')==='none');
    if(hard.length!==1||circ(h,s.day)<3||(raw.combat[s.day]||'none')!=='none'||!quiet||s.minutes!==90||s.stress!=='hard'||w.phase==='recovery'||b.restSeconds<180)heavyNearHard++;}
   if(isExplosive(b)&&hard.some(h=>circ(h,s.day)<=1))explosiveNearHard++;
  }
  // what the same day becomes on an amber and on a red morning
  try{const y=doseForReadiness(s,'Y',{equipment:raw.equipment}),r=doseForReadiness(s,'R',{equipment:raw.equipment});
   // on an amber day a heavy lift is held with four to five reps left and no progression: count one that is not
   easedHeavy+=y.blocks.filter(b=>isHeavy(b)&&!(b.effort?.method==='rir'&&b.effort.min>=4&&b.progression==='hold')).length;
   easedExplosive+=y.blocks.filter(isExplosive).length;redLifting+=r.blocks.filter(b=>b.kind==='strength'&&!b.unloaded||isExplosive(b)).length;}catch{}
 }
 const used=normal.flatMap(w=>w.sessions.filter(s=>s.stress!=='easy').map(s=>100*s.plannedMinutes/s.minutes));
 // every visit of a normal week, by the kind of day it is (this script's own reading of the calendar)
 const kinds={},shareOfKind={};
 for(const w of normal)for(const s of w.sessions){
  const onDay=raw.combat[s.day]||'none',nearHard=hard.some(h=>circ(h,s.day)<=1),lifts=s.blocks.some(b=>b.kind==='strength'||b.kind==='accessory');
  const kind=s.stress==='easy'?'easy days':!hard.length?'no hard combat in the week':nearHard?'protected, next to hard combat':onDay!=='none'?'clear of hard combat, other combat that day':!lifts?'clear day, no lifting':s.stress==='hard'?'clear-day lifting, hard visit':'clear-day lifting, moderate visit';
  const k=kinds[kind]??={visits:0,planned:0,booked:0,under60:0};k.visits++;k.planned+=s.plannedMinutes;k.booked+=s.minutes;if(100*s.plannedMinutes/s.minutes<60)k.under60++;
  (shareOfKind[kind]??=[]).push(100*s.plannedMinutes/s.minutes);
 }
 const perWeek=f=>r1(add(normal,w=>add(blocksOf(w).filter(f),b=>b.sets))/n);
 return {normalWeeks:n,explosiveWeeks,explosiveEveryNormalWeek:explosiveWeeks===n,anyExplosive:explosiveWeeks>0,heavyWeeks,heavyEveryNormalWeek:heavyWeeks===n,anyHeavy:heavyWeeks>0,
  hasExplosiveDay:explosiveDays.length>0,hasHeavyDay:heavyDays.length>0,minutesUsedPct:used.length?Math.round(median(used)):null,
  timeKinds:kinds,timeKindMedianPct:Object.fromEntries(Object.entries(shareOfKind).map(([k,v])=>[k,Math.round(median(v))])),
  setsPerWeek:r1(add(normal,w=>add(blocksOf(w),b=>b.sets||0))/n),legSets:perWeek(isLeg),pressSets:perWeek(isPress),pullSets:perWeek(isPull),heavySets:perWeek(isHeavy),
  explosiveReps:r1(add(normal,w=>add(blocksOf(w).filter(isExplosive),b=>b.sets*b.reps[1]*(b.unilateral?2:1)))/n),
  heavyNearHard,explosiveNearHard,overTime,easedHeavy,easedExplosive,redLifting};
}
const rows=[],failed=[];let compared=0;const less={},more={},lessExamples=[];
for(const [cohort,layouts,combat,combatMinutes] of COHORTS)for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'c10',version:1,start:'2027-01-04',age:30,priority,experience,equipment,minutes,days,combat,combatMinutes};
 let plan;try{plan=make(raw);}catch(e){failed.push({cohort,kit,days:days.join('+'),priority,experience,minutes,why:String(e.message).slice(0,120)});continue;}
 const row={cohort,group:cohort==='no combat'?'trained':'fighters',kit,layout:days.join('+'),goal:priority,experience,minutes,...measure(raw,plan)};rows.push(row);
 if(makeBase){let old;try{old=makeBase(raw);}catch{old=null;}
  if(old){compared++;let lost=null,gained=null;
   plan.weeks.forEach((w,i)=>{if(w.phase==='recovery')return;const a=quantities(old.weeks[i]),b=quantities(w);
    for(const k of Object.keys(a))if((b[k]||0)<a[k]){lost??={};lost[k]=(lost[k]||0)+1;}
    for(const k of Object.keys(b))if(b[k]>(a[k]||0)){gained??={};gained[k]=(gained[k]||0)+1;}});
   if(lost){for(const k of Object.keys(lost))less[k]=(less[k]||0)+1;if(lessExamples.length<8)lessExamples.push({who:[cohort,kit,days.join('+'),priority,experience,minutes].join(' / '),lostInWeeks:lost});row.less=true;}
   if(gained)for(const k of Object.keys(gained)){const key=/^sets of |^minutes of /.test(k)?null:k;if(key)more[key]=(more[key]||0)+1;}
   row.changed=!!(lost||gained);}}
}
const tally=rs=>{const day=rs.filter(r=>r.hasExplosiveDay),hv=rs.filter(r=>r.hasHeavyDay),c=f=>rs.filter(f).length;
 return {programmes:rs.length,
  explosive:{everyNormalWeek:c(r=>r.explosiveEveryNormalWeek),any:c(r=>r.anyExplosive),withADayTheRuleAllows:day.length,ofThoseEveryNormalWeek:day.filter(r=>r.explosiveEveryNormalWeek).length,repsPerNormalWeek:r1(add(rs,r=>r.explosiveReps)/Math.max(1,rs.length))},
  heavyLowRep:{everyNormalWeek:c(r=>r.heavyEveryNormalWeek),any:c(r=>r.anyHeavy),withADayRuleBAllows:hv.length,ofThoseAny:hv.filter(r=>r.anyHeavy).length,ofThoseEveryNormalWeek:hv.filter(r=>r.heavyEveryNormalWeek).length,setsPerNormalWeek:r1(add(rs,r=>r.heavySets)/Math.max(1,rs.length))},
  time:{medianShareOfANonEasyVisitUsedPct:median(rs.map(r=>r.minutesUsedPct).filter(x=>x!=null)),programmesUsingUnder60Pct:c(r=>r.minutesUsedPct!=null&&r.minutesUsedPct<60)},
  timeByKindOfVisit:Object.fromEntries(KINDS_OF_VISIT.filter(kind=>rs.some(r=>r.timeKinds[kind])).map(kind=>{
   const have=rs.filter(r=>r.timeKinds[kind]),t=have.reduce((n,r)=>{const k=r.timeKinds[kind];n.visits+=k.visits;n.planned+=k.planned;n.booked+=k.booked;n.under60+=k.under60;return n;},{visits:0,planned:0,booked:0,under60:0});
   return [kind,{programmesWithSuchAVisit:have.length,visitsInNormalWeeks:t.visits,shareOfTheBookedTimeUsedPct:r1(100*t.planned/t.booked),minutesFreePerVisit:r1((t.booked-t.planned)/t.visits),visitsUnder60Pct:t.under60,programmesWhoseMedianSuchVisitIsUnder60Pct:have.filter(r=>r.timeKindMedianPct[kind]<60).length}];})),
  perNormalWeek:{allSets:r1(add(rs,r=>r.setsPerWeek)/Math.max(1,rs.length)),loadedLegSets:r1(add(rs,r=>r.legSets)/Math.max(1,rs.length)),loadedPressSets:r1(add(rs,r=>r.pressSets)/Math.max(1,rs.length)),pullSets:r1(add(rs,r=>r.pullSets)/Math.max(1,rs.length))},
  ...(makeBase?{changedFromBaseline:c(r=>r.changed),withLessOfSomething:c(r=>r.less)}:{})};};
const KINDS_OF_VISIT=['easy days','protected, next to hard combat','clear-day lifting, hard visit','clear-day lifting, moderate visit','clear of hard combat, other combat that day','clear day, no lifting','no hard combat in the week'];
const split=(rs,key)=>Object.fromEntries([...new Set(rs.map(r=>r[key]))].map(v=>[String(v),tally(rs.filter(r=>r[key]===v))]));
const section=rs=>({all:tally(rs),byEquipment:split(rs,'kit'),byVisitLength:split(rs,'minutes'),byHardSparDensity:split(rs,'cohort'),byGoal:split(rs,'goal'),byExperience:split(rs,'experience')});
const sum=k=>add(rows,r=>r[k]);
const result={note:'Claude Cycle 10 scorecard. Invented programmes. No programme is changed by this script.',source:git(root,'rev-parse','HEAD'),baseline:BASE_ROOT?git(BASE_ROOT,'rev-parse','HEAD'):null,built:rows.length,failedToBuild:failed.length,
 ruleChecks:{heavyPrimaryLiftOutsideRuleB:sum('heavyNearHard'),explosiveBlockOnOrNextToAHardCombatDay:sum('explosiveNearHard'),visitsOverTheirTime:sum('overTime'),
  byReadiness:{note:'What the same sessions become when the morning check is amber or red. Heavy and explosive work exist only in the green dose.',onAnAmberDay_heavyLiftsNotHeldWithFourOrMoreLeft:sum('easedHeavy'),onAnAmberDay_explosiveBlocks:sum('easedExplosive'),onARedDay_loadedLiftsOrExplosiveBlocks:sum('redLifting')}},
 ...(makeBase?{comparedWithBaseline:{programmes:compared,programmesChanged:rows.filter(r=>r.changed).length,programmesWithLessOfSomething:rows.filter(r=>r.less).length,whatWentDown_programmes:less,whatWentUp_programmes:more,examplesOfLess:lessExamples}}:{}),
 trained:section(rows.filter(r=>r.group==='trained')),fighters:section(rows.filter(r=>r.group==='fighters')),failed:failed.slice(0,10)};
if(OUT)writeFileSync(OUT,JSON.stringify({...result,rows},null,1));
const brief=s=>({programmes:s.all.programmes,explosive:s.all.explosive,heavyLowRep:s.all.heavyLowRep,time:s.all.time,timeByKindOfVisit:s.all.timeByKindOfVisit,...(makeBase?{changed:s.all.changedFromBaseline,less:s.all.withLessOfSomething}:{})});
console.log(JSON.stringify({source:result.source,baseline:result.baseline,built:result.built,failedToBuild:result.failedToBuild,ruleChecks:result.ruleChecks,comparedWithBaseline:result.comparedWithBaseline?{...result.comparedWithBaseline,examplesOfLess:result.comparedWithBaseline.examplesOfLess.slice(0,3)}:undefined,trained:brief(result.trained),fighters:brief(result.fighters)},null,1));
process.exit(result.ruleChecks.heavyPrimaryLiftOutsideRuleB||result.ruleChecks.explosiveBlockOnOrNextToAHardCombatDay||result.ruleChecks.visitsOverTheirTime||result.ruleChecks.byReadiness.onAnAmberDay_explosiveBlocks||result.ruleChecks.byReadiness.onAnAmberDay_heavyLiftsNotHeldWithFourOrMoreLeft||result.ruleChecks.byReadiness.onARedDay_loadedLiftsOrExplosiveBlocks?1:0);
