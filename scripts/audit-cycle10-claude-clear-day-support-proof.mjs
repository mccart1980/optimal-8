// CYCLE 10 (7), CANDIDATE: SPARE TIME ON A FIGHTER'S CLEAR DAY. THE EXACT PROOF (Claude). Invented athletes only.
// Builds nothing into the app and changes nothing.
//
//   node scripts/audit-cycle10-claude-clear-day-support-proof.mjs [out.json] --baseline-root <checkout WITHOUT the candidate> [--switch-on]
//
// OWNER'S DECISION D (1 January 2027): the rule is the athlete's own switch ("clear-day-support" among their choices),
// off unless they turn it on. So this proof is run twice:
//   without --switch-on   this tree is asked for the same athletes as the baseline. Nothing may differ: 0 changed.
//   with    --switch-on   this tree is asked for each athlete WITH the switch, the baseline without it. The claim
//                         below must hold, and outside the weeks the only extra difference is the switch itself in
//                         the athlete's list of choices.
//
// Every one of the 1,536 programmes of the Cycle 10 scorecard is built twice, by this tree and by the baseline, and the
// two are compared block by block, in every week, in every visit. The claim being proved:
//   a week either is identical in every block, or has one or two supporting lifts more, of two sets each (four sets at
//   most), each in a 90-minute visit that both builds label hard, on a day with no combat, with a full day clear of
//   hard combat each side; and nothing else in that week differs; and the week then has no more lifting sets than the
//   same athlete's whole programme with no combat at all.
// So: nothing removed or shortened, no heavy lift and no jump or throw added or moved, the label kept, no visit over
// its time, nothing on or next to a hard combat day, nothing in a recovery week, nothing for an athlete with no hard
// combat. It also counts who is helped and what it costs: sets and minutes added, time used, pulling sets.
// Its reading is its own and shares no code with the app.
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const ARGS=process.argv.slice(2),OUT=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--baseline-root'),SWITCH='clear-day-support',SWITCH_ON=ARGS.includes('--switch-on');
if(!ARGS.includes('--baseline-root')){console.error('Give --baseline-root <checkout>.');process.exit(2);}
const root=resolve(new URL('..',import.meta.url).pathname),BASE=resolve(ARGS[ARGS.indexOf('--baseline-root')+1]);
const load=async r=>(await import(pathToFileURL(r+'/src/adaptive-prescription-core.js')));
const make=(await load(root)).createAdaptivePrescription,makeBase=(await load(BASE)).createAdaptivePrescription,ease=(await load(root)).doseForReadiness;
// --rotations: a second population, asked for in review. Gym visits on 2 to 6 days a week, and the combat week turned
// through all seven weekdays against them, so a hard combat day falls on, next to and clear of every gym day.
const ROTATIONS=ARGS.includes('--rotations');
const git=(r,...a)=>{try{return execFileSync('git',['-C',r,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'],idx=d=>WEEKDAYS.indexOf(d),circ=(a,b)=>{const g=Math.abs(idx(a)-idx(b));return Math.min(g,7-g);};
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
const J=x=>JSON.stringify(x),sets=w=>w.sessions.reduce((n,s)=>n+s.blocks.reduce((m,b)=>m+(b.sets||0),0),0);
const explosive=b=>b.kind==='power'&&!b.techniqueOnly,heavy=b=>b.loadingIntent==='primary-strength';
const SUPPORT=['pulldown','face-pull','one-arm-row','floor-calf'],PULLS=['pulldown','face-pull','one-arm-row'];
const pullSets=w=>w.sessions.reduce((n,s)=>n+s.blocks.filter(b=>b.pattern==='pull'||b.id==='face-pull').reduce((m,b)=>m+(b.sets||0),0),0);
const bump=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};
const T={population:ROTATIONS?'gym visits on 2 to 6 days, the combat week turned through all seven weekdays':'the 1,536 scorecard programmes',easedDoses:{},programmes:0,failedToBuild:0,identical:0,changed:0,weeks:0,weeksIdentical:0,weeksChanged:0,addedLifts:{},liftsAddedInAChangedWeek:{},setsAddedInAChangedWeek:{},minutesAddedInAChangedWeek:{},visitLabelOfTheAddedLift:{},combatOnThatDay:{},daysFromTheNearestHardCombatDay:{},
 programmesWhoseSummaryLineCountsMoreSets:0,liftingSetsBelowTheSameAthleteWithoutCombat_afterTheChange:{},liftingSets:{before:0,after:0,sameAthleteWithoutCombat:0},fighterProgrammes:0,fighterProgrammesAt90Minutes:0,changedByCombatWeek:{},changedByKit:{},changedByVisitLength:{},changedByGoal:{},changedByExperience:{},fighterProgrammesAt90ByCombatWeek:{},
 onTheChangedVisits:{visits:0,minutesPlannedBefore:0,minutesPlannedAfter:0,minutesBooked:0},inTheChangedWeeks:{weeks:0,setsBefore:0,setsAfter:0,pullingSetsBefore:0,pullingSetsAfter:0,explosiveRepsBefore:0,explosiveRepsAfter:0,heavySetsBefore:0,heavySetsAfter:0,hardVisitsBefore:0,hardVisitsAfter:0}};
const breaks=[],fail=(what,where,extra={})=>{if(breaks.length<60)breaks.push({what,...where,...extra});};
const reps=w=>w.sessions.flatMap(s=>s.blocks).filter(explosive).reduce((n,b)=>n+b.sets*b.reps[1]*(b.unilateral?2:1),0),heavySets=w=>w.sessions.flatMap(s=>s.blocks).filter(heavy).reduce((n,b)=>n+b.sets,0);
const turn=(o,k)=>Object.fromEntries(Object.entries(o).map(([d,v])=>[WEEKDAYS[(idx(d)+k)%7],v]));
const ROT_LAYOUTS=[['mon','sat'],['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','fri','sat'],['mon','tue','wed','thu','fri','sat']];
const ROT_WEEKS=[['one hard day',{thu:'hard'},{thu:90}],['two hard days',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + one moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],['three hard',{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}]];
function* population(){
 if(!ROTATIONS){for(const [cohort,layouts,combat,combatMinutes] of COHORTS)for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90])yield {cohort,kit,equipment,days,priority,experience,minutes,combat,combatMinutes};return;}
 for(const [label,c,cm] of ROT_WEEKS)for(let k=0;k<7;k++)for(const [kit,equipment] of Object.entries(KITS))for(const days of ROT_LAYOUTS)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [60,90])
  yield {cohort:label+', '+days.length+' gym days',rotation:k,kit,equipment,days,priority,experience,minutes,combat:turn(c,k),combatMinutes:turn(cm,k)};
}
for(const {cohort,kit,equipment,days,priority,experience,minutes,combat,combatMinutes} of population()){
 const raw={id:'proof',version:1,start:'2027-01-04',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
 let a,b,free;try{a=make(SWITCH_ON?{...raw,equipment:[...raw.equipment,SWITCH]}:raw);b=makeBase(raw);free=makeBase({...raw,combat:{},combatMinutes:{}});}catch{T.failedToBuild++;continue;}
 T.programmes++;const who={cohort,kit,days:days.join('+'),priority,experience,minutes};let programmeChanged=false;
 const hard=WEEKDAYS.filter(d=>combat[d]==='hard');
 if(hard.length){T.fighterProgrammes++;if(minutes===90){T.fighterProgrammesAt90Minutes++;bump(T.fighterProgrammesAt90ByCombatWeek,cohort);}}
 if(a.weeks.length!==b.weeks.length){fail('a different number of weeks',who);continue;}
 for(const [wi,w] of a.weeks.entries()){
  const v=b.weeks[wi],where={...who,week:w.week};T.weeks++;
  if(w.phase!==v.phase||w.sessions.length!==v.sessions.length){fail('the week has another phase or another number of visits',where);continue;}
  if(J(w.sessions)===J(v.sessions)){T.weeksIdentical++;continue;}
  T.weeksChanged++;programmeChanged=true;const added=[];let minutesMore=0;
  for(const [si,s] of w.sessions.entries()){
   const t=v.sessions[si],at={...where,day:s.day};
   // the visit keeps its day, its kind and its label in both builds
   for(const k of ['id','date','day','kind','stress','focus','minutes','warmUpMinutes','coolDownMinutes','setupBufferMinutes','adjustment'])if(J(s[k])!==J(t[k]))fail('the visit\u2019s '+k+' differs',at,{now:s[k],was:t[k]});
   const mine=s.blocks.filter(x=>!t.blocks.some(y=>y.id===x.id)),gone=t.blocks.filter(y=>!s.blocks.some(x=>x.id===y.id));
   for(const y of gone)fail('a block was removed',at,{id:y.id});
   // every block the baseline had is there, identical in every field, in the same order
   const kept=s.blocks.filter(x=>t.blocks.some(y=>y.id===x.id));
   if(J(kept)!==J(t.blocks))for(const [i,y] of t.blocks.entries()){const x=kept[i];if(J(x)!==J(y))fail('a block the baseline had is not identical',at,{id:y.id,fields:Object.keys({...x,...y}).filter(k=>J(x?.[k])!==J(y[k]))});}
   for(const x of mine){
    added.push({x,s});minutesMore+=x.minutes;
    if(!SUPPORT.includes(x.id))fail('the added lift is not one of the four supporting lifts',at,{id:x.id});
    if(explosive(x)||x.kind==='power')fail('the added block is explosive work',at,{id:x.id});
    if(heavy(x))fail('the added lift is a heavy reserve-based lift',at,{id:x.id});
    if(['squat','hinge'].includes(x.pattern))fail('the added lift is a squat or deadlift pattern',at,{id:x.id,pattern:x.pattern});
    if(x.sets!==2)fail('the added lift is not two sets',at,{id:x.id,sets:x.sets});
    if(x.effort?.method!=='rir'||!(x.effort.min>=3&&x.effort.max>=4))fail('the added lift does not leave three to four reps in reserve',at,{id:x.id,effort:x.effort});
    if(s.minutes!==90)fail('the visit is not a 90-minute visit',at,{minutes:s.minutes});
    if(!(s.stress==='hard'&&t.stress==='hard'))fail('the visit is not labelled hard in both builds',at,{now:s.stress,was:t.stress});
    if(!/^full-body-[abc]$/.test(s.kind))fail('the visit is not a full-body lifting visit',at,{kind:s.kind});
    if(!hard.length)fail('the athlete has no hard combat day',at);
    if(hard.some(d=>circ(d,s.day)<2))fail('the added lift is on or next to a hard combat day',at);
    if(combat[s.day]&&combat[s.day]!=='none')fail('the added lift is on a day with combat training',at,{combat:combat[s.day]});
    // after every lift the baseline had, and before any cardio
    const i=s.blocks.indexOf(x),cardio=s.blocks.findIndex(z=>['aerobic','interval'].includes(z.kind));
    if(cardio>=0&&i>cardio)fail('the added lift is after the cardio',at,{id:x.id});
    bump(T.addedLifts,x.id);bump(T.visitLabelOfTheAddedLift,s.kind+' / '+s.stress);bump(T.combatOnThatDay,combat[s.day]||'none');
    bump(T.daysFromTheNearestHardCombatDay,hard.length?Math.min(...hard.map(d=>circ(d,s.day))):'no hard day');
   }
   if(mine.length){
    if(s.plannedMinutes>s.minutes)fail('the visit is over its time',at,{planned:s.plannedMinutes,minutes:s.minutes});
    if(s.plannedMinutes!==t.plannedMinutes+mine.reduce((n,x)=>n+x.minutes,0))fail('the visit grew by something other than the added lifts',at,{now:s.plannedMinutes,was:t.plannedMinutes});
    const fresh=s.warnings.filter(z=>!t.warnings.includes(z)),lost=t.warnings.filter(z=>!s.warnings.includes(z));
    if(fresh.length!==1||!/^A clear day with time to spare: (one supporting lift fits|two supporting lifts fit) with full rest, because you chose this option\./.test(fresh[0]))fail('the visit\u2019s notes changed in another way',at,{fresh});
    if(lost.length)fail('a note on the visit was removed',at,{lost});
    // what the added lifts become on an eased day (this tree's own easing): on amber and on a return, one set with four
    // or more in reserve and no progression; on a red day, when ill and on a medical hold, not there at all
    try{const o={equipment:[...equipment,SWITCH]};
     for(const [label,dose] of [['amber',ease(s,'Y',o)],['a return after a break',ease(s,'G',{...o,returningAfterBreak:true})]])for(const x of mine){const e=dose.blocks.find(z=>z.id===x.id);T.easedDoses[label]=(T.easedDoses[label]||0)+1;
      if(!e||e.sets!==1||e.effort?.method!=='rir'||!(e.effort.min>=4)||e.progression!=='hold')fail('on '+label+' the added lift is not one set with four or more in reserve and no progression',at,{id:x.id,sets:e?.sets,effort:e?.effort,progression:e?.progression});}
     for(const [label,dose] of [['red',ease(s,'R',o)],['ill',ease(s,'ill',o)],['a medical hold',ease(s,'G',{...o,medicalHold:true})]])for(const x of mine){T.easedDoses[label]=(T.easedDoses[label]||0)+1;if(dose.blocks.some(z=>z.id===x.id))fail('on '+label+' the added lift is still there',at,{id:x.id});}
    }catch(e){fail('the eased versions of the visit could not be built',at,{why:String(e.message).slice(0,100)});}
    const V=T.onTheChangedVisits;V.visits++;V.minutesPlannedBefore+=t.plannedMinutes;V.minutesPlannedAfter+=s.plannedMinutes;V.minutesBooked+=s.minutes;
   }else if(J(s)!==J(t))fail('a visit with no added lift differs',at);
  }
  const more=sets(w)-sets(v);bump(T.liftsAddedInAChangedWeek,added.length);bump(T.setsAddedInAChangedWeek,more);bump(T.minutesAddedInAChangedWeek,minutesMore);
  if(added.length<1||added.length>2)fail('a changed week does not have one or two added lifts',where,{added:added.map(z=>z.x.id)});
  if(more!==2*added.length||more>4)fail('a changed week gained other than two sets a lift, or more than four sets',where,{more});
  if(new Set(added.map(z=>z.x.id)).size!==added.length)fail('the same lift was added twice in a week',where);
  if(added.some(z=>v.sessions.some(q=>q.blocks.some(y=>y.id===z.x.id))))fail('a lift the week already had was added again',where);
  if(added.some(z=>z.x.id==='pulldown')&&v.sessions.some(q=>q.blocks.some(y=>y.id==='pullup')))fail('a pulldown was added to a week that had pull-ups',where);
  if(w.phase==='recovery')fail('a recovery week was changed',where);
  if(experience==='new')fail('a new athlete\u2019s week was changed',where);
  if(J(w.sessions.flatMap(s=>s.blocks.filter(heavy).map(x=>[s.day,x])))!==J(v.sessions.flatMap(s=>s.blocks.filter(heavy).map(x=>[s.day,x]))))fail('a heavy reserve-based lift differs',where);
  if(J(w.sessions.flatMap(s=>s.blocks.filter(explosive).map(x=>[s.day,x])))!==J(v.sessions.flatMap(s=>s.blocks.filter(explosive).map(x=>[s.day,x]))))fail('explosive work differs',where);
  // never more lifting in the week than the SAME athlete's whole programme with no combat at all (built by the baseline)
  const lift=x=>x.sessions.flatMap(q=>q.blocks).filter(z=>['strength','accessory'].includes(z.kind)).reduce((n,z)=>n+(z.sets||0),0),room=lift(free.weeks[wi])-lift(w);
  if(room<0)fail('the week has more lifting sets than the same athlete\u2019s programme without combat',where,{now:lift(w),withoutCombat:lift(free.weeks[wi])});
  bump(T.liftingSetsBelowTheSameAthleteWithoutCombat_afterTheChange,room>=8?'8 or more':String(room));T.liftingSets.before+=lift(v);T.liftingSets.after+=lift(w);T.liftingSets.sameAthleteWithoutCombat+=lift(free.weeks[wi]);
  const W=T.inTheChangedWeeks;W.weeks++;W.setsBefore+=sets(v);W.setsAfter+=sets(w);W.pullingSetsBefore+=pullSets(v);W.pullingSetsAfter+=pullSets(w);W.explosiveRepsBefore+=reps(v);W.explosiveRepsAfter+=reps(w);W.heavySetsBefore+=heavySets(v);W.heavySetsAfter+=heavySets(w);
  W.hardVisitsBefore+=v.sessions.filter(s=>s.stress==='hard').length;W.hardVisitsAfter+=w.sessions.filter(s=>s.stress==='hard').length;
 }
 // Outside the weeks nothing may differ, with one exception: the plan's own summary line counts the strength and
 // accessory sets of an ordinary week, and for the strength goal the weekly pulling sets, so those two numbers go up by
 // what was added. Every other word and every other number of every plan-level note must be the same (the squat,
 // deadlift-pattern and pressing counts among them).
 // (with --switch-on) the switch itself sits in the athlete's list of choices, wherever the plan repeats that list
 const noSwitch=x=>JSON.parse(JSON.stringify(x,(k,v)=>Array.isArray(v)&&v.includes(SWITCH)?v.filter(q=>q!==SWITCH):v));
 const level=x0=>{const x=SWITCH_ON?noSwitch({...x0,weeks:null}):x0;return {...x,weeks:null,warnings:(x.warnings||[]).map(z=>z.replace(/\d+(?:\u2013\d+)? strength\/accessory sets/,'N strength/accessory sets').replace(/, pull \d+(?:\u2013\d+)? sets/,', pull N sets'))};};
 if(J(level(a))!==J(level(b)))fail('the plan differs outside its weeks',who,{fields:Object.keys({...a,...b}).filter(k=>k!=='weeks'&&J(level(a)[k])!==J(level(b)[k]))});
 else if(J(a.warnings)!==J(b.warnings)){T.programmesWhoseSummaryLineCountsMoreSets++;if(!programmeChanged)fail('the summary line changed in a programme with no changed week',who);}
 if(programmeChanged){T.changed++;for(const [axis,key] of [['changedByCombatWeek',cohort],['changedByKit',kit],['changedByVisitLength',String(minutes)],['changedByGoal',priority],['changedByExperience',experience]])bump(T[axis],key);
  if(!hard.length)fail('a programme with no hard combat was changed',who);if(minutes!==90)fail('a programme with visits under 90 minutes was changed',who);}
 else T.identical++;
}
const V=T.onTheChangedVisits,W=T.inTheChangedWeeks,r1=x=>Math.round(x*10)/10;
const perWeek={changedVisits_minutesPlanned_before:r1(V.minutesPlannedBefore/V.visits),changedVisits_minutesPlanned_after:r1(V.minutesPlannedAfter/V.visits),changedVisits_shareOfTheBookedTimeUsed_beforePct:r1(100*V.minutesPlannedBefore/V.minutesBooked),changedVisits_shareOfTheBookedTimeUsed_afterPct:r1(100*V.minutesPlannedAfter/V.minutesBooked),
 changedWeeks_liftingSets_before:r1(T.liftingSets.before/W.weeks),changedWeeks_liftingSets_after:r1(T.liftingSets.after/W.weeks),changedWeeks_liftingSets_sameAthleteWithoutCombat:r1(T.liftingSets.sameAthleteWithoutCombat/W.weeks),changedWeeks_sets_before:r1(W.setsBefore/W.weeks),changedWeeks_sets_after:r1(W.setsAfter/W.weeks),changedWeeks_pullingSets_before:r1(W.pullingSetsBefore/W.weeks),changedWeeks_pullingSets_after:r1(W.pullingSetsAfter/W.weeks),changedWeeks_explosiveReps_before:r1(W.explosiveRepsBefore/W.weeks),changedWeeks_explosiveReps_after:r1(W.explosiveRepsAfter/W.weeks),changedWeeks_heavySets_before:r1(W.heavySetsBefore/W.weeks),changedWeeks_heavySets_after:r1(W.heavySetsAfter/W.weeks),changedWeeks_hardVisits_before:r1(W.hardVisitsBefore/W.weeks),changedWeeks_hardVisits_after:r1(W.hardVisitsAfter/W.weeks)};
const result={switchOn:SWITCH_ON,note:'Cycle 10 (7) candidate, exact proof: spare time on a fighter\u2019s clear day. Every programme built by this tree and by the baseline, compared block by block in every week and visit. Invented athletes.',thisTree:git(root,'rev-parse','HEAD'),thisTreeHasUncommittedChanges:!!git(root,'status','--porcelain'),baseline:git(BASE,'rev-parse','HEAD'),
 claim:'A week is either identical in every block, or has one or two supporting lifts more, two sets each, four sets at most, in a 90-minute visit both builds label hard, on a day with no combat and a full day clear of hard combat each side; the week then has no more lifting sets than the same athlete\u2019s programme without combat; nothing removed, nothing else changed, no heavy lift, jump or throw added or moved.',
 ...T,averages:perWeek,claimBroken:breaks.length,breaks};
if(OUT)writeFileSync(OUT,JSON.stringify(result,null,1));
console.log(JSON.stringify({...result,breaks:breaks.slice(0,8)},null,1));
process.exit(breaks.length?1:0);
