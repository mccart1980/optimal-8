// CYCLE 10 C, THE EXACT PROOF (Claude). Invented athletes only. Builds nothing into the app and changes nothing.
//
//   node scripts/audit-cycle10-claude-clear-day-proof.mjs [out.json] --baseline-root <checkout WITHOUT the clear-day block>
//
// Every one of the 1,536 programmes of the Cycle 10 scorecard is built twice, by this tree and by the baseline, and the
// two are compared block by block, in every week, in every visit. The claim being proved:
//   a week either is identical in every block, or has EXACTLY ONE block more: the two-set explosive allowance, first in
//   a visit that both trees label a moderate strength-support visit; and nothing else in that week differs.
// So: two explosive sets added, nothing displaced, no other work added, the label kept, Rule B untouched.
// Its reading is its own and shares no code with the app.
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const ARGS=process.argv.slice(2),OUT=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--baseline-root');
if(!ARGS.includes('--baseline-root')){console.error('Give --baseline-root <checkout>.');process.exit(2);}
const root=resolve(new URL('..',import.meta.url).pathname),BASE=resolve(ARGS[ARGS.indexOf('--baseline-root')+1]);
const load=async r=>(await import(pathToFileURL(r+'/src/adaptive-prescription-core.js')));
const make=(await load(root)).createAdaptivePrescription,makeBase=(await load(BASE)).createAdaptivePrescription;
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
const T={programmes:0,failedToBuild:0,identical:0,changed:0,weeks:0,weeksIdentical:0,weeksChanged:0,addedBlocks:{},setsAddedInAChangedWeek:{},visitLabelOfTheAddedBlock:{},combatOnThatDay:{},daysFromTheNearestHardCombatDay:{},changedByCombatWeek:{},changedByKit:{},changedByVisitLength:{},changedByGoal:{},planLevelTextThatDiffers:{}};
const breaks=[],fail=(what,where,extra={})=>{if(breaks.length<60)breaks.push({what,...where,...extra});};
for(const [cohort,layouts,combat,combatMinutes] of COHORTS)for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'proof',version:1,start:'2027-01-04',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
 let a,b;try{a=make(raw);b=makeBase(raw);}catch{T.failedToBuild++;continue;}
 T.programmes++;const who={cohort,kit,days:days.join('+'),priority,experience,minutes};let programmeChanged=false;
 if(a.weeks.length!==b.weeks.length){fail('a different number of weeks',who);continue;}
 const hard=WEEKDAYS.filter(d=>combat[d]==='hard');
 for(const [wi,w] of a.weeks.entries()){
  const v=b.weeks[wi],where={...who,week:w.week};T.weeks++;
  if(w.phase!==v.phase||w.sessions.length!==v.sessions.length){fail('the week has another phase or another number of visits',where);continue;}
  if(J(w.sessions)===J(v.sessions)){T.weeksIdentical++;continue;}
  T.weeksChanged++;programmeChanged=true;const added=[];
  for(const [si,s] of w.sessions.entries()){
   const t=v.sessions[si],at={...where,day:s.day};
   // the visit keeps its day, its kind and its label in both builds
   for(const k of ['id','date','day','kind','stress','focus','minutes','warmUpMinutes','coolDownMinutes','setupBufferMinutes'])if(J(s[k])!==J(t[k]))fail('the visit\u2019s '+k+' differs',at,{now:s[k],was:t[k]});
   const mine=s.blocks.filter(x=>!t.blocks.some(y=>y.id===x.id)),gone=t.blocks.filter(y=>!s.blocks.some(x=>x.id===y.id));
   for(const y of gone)fail('a block was removed',at,{id:y.id});
   // every block the baseline had is there, identical in every field, in the same order
   const kept=s.blocks.filter(x=>t.blocks.some(y=>y.id===x.id));
   if(J(kept)!==J(t.blocks))for(const [i,y] of t.blocks.entries()){const x=kept[i];if(J(x)!==J(y))fail('a block the baseline had is not identical',at,{id:y.id,fields:Object.keys({...x,...y}).filter(k=>J(x?.[k])!==J(y[k]))});}
   for(const x of mine){
    added.push({x,s});
    if(!explosive(x))fail('the added block is not explosive work',at,{id:x.id,kind:x.kind});
    if(x.sets!==2)fail('the added block is not two sets',at,{id:x.id,sets:x.sets});
    if(s.blocks[0]!==x)fail('the added block is not first in the visit',at,{id:x.id});
    if(!(s.kind==='strength-support'&&s.stress==='moderate'&&t.kind==='strength-support'&&t.stress==='moderate'))fail('the visit is not a moderate strength-support visit in both builds',at,{now:s.kind+'/'+s.stress,was:t.kind+'/'+t.stress});
    if(hard.some(d=>circ(d,s.day)<2))fail('the added block is on or next to a hard combat day',at);
    if(combat[s.day]==='hard'||combat[s.day]==='light')fail('the added block is on a day with hard or light combat',at,{combat:combat[s.day]});
    if(combat[s.day]&&/jump|bound|hop/.test(x.id))fail('a jump on a day with combat training',at,{id:x.id});
    if(s.plannedMinutes>s.minutes)fail('the visit is over its time',at,{planned:s.plannedMinutes,minutes:s.minutes});
    if(s.plannedMinutes!==t.plannedMinutes+x.minutes)fail('the visit grew by something other than the block',at,{now:s.plannedMinutes,was:t.plannedMinutes,block:x.minutes});
    // the only new line on the visit is the one that says what was added
    const fresh=s.warnings.filter(z=>!t.warnings.includes(z)),lost=t.warnings.filter(z=>!s.warnings.includes(z));
    if(fresh.length!==1||!/^Two sets of jumps or throws go first on this clear day/.test(fresh[0])||!/moderate visit, not an easy one/.test(fresh[0]))fail('the visit\u2019s notes changed in another way',at,{fresh});
    if(lost.length)fail('a note on the visit was removed',at,{lost});
    T.addedBlocks[x.id]=(T.addedBlocks[x.id]||0)+1;T.visitLabelOfTheAddedBlock[s.kind+' / '+s.stress]=(T.visitLabelOfTheAddedBlock[s.kind+' / '+s.stress]||0)+1;
    const c=combat[s.day]||'none';T.combatOnThatDay[c]=(T.combatOnThatDay[c]||0)+1;
    const near=hard.length?Math.min(...hard.map(d=>circ(d,s.day))):'no hard day';T.daysFromTheNearestHardCombatDay[near]=(T.daysFromTheNearestHardCombatDay[near]||0)+1;
   }
   if(!mine.length&&(J(s.warnings)!==J(t.warnings)||s.plannedMinutes!==t.plannedMinutes))fail('a visit with no added block has other notes or another length',at);
  }
  if(added.length!==1)fail('a changed week does not have exactly one added block',where,{added:added.map(z=>z.x.id)});
  const more=sets(w)-sets(v);T.setsAddedInAChangedWeek[more]=(T.setsAddedInAChangedWeek[more]||0)+1;
  if(more!==2)fail('a changed week did not gain exactly two sets',where,{more});
  if(w.phase==='recovery')fail('a recovery week was changed',where);
  if(experience==='new')fail('a new athlete\u2019s week was changed',where);
  // Rule B untouched: the heavy reserve-based lifts of the week are the same blocks on the same days
  if(J(w.sessions.flatMap(s=>s.blocks.filter(heavy).map(x=>[s.day,x])))!==J(v.sessions.flatMap(s=>s.blocks.filter(heavy).map(x=>[s.day,x]))))fail('a heavy reserve-based lift differs',where);
  // a week that had explosive work is never given more
  if(v.sessions.some(s=>s.blocks.some(explosive)))fail('a week that already had explosive work was given more',where);
 }
 // outside the weeks, the only thing that may differ is the plan-level line saying why a week has no jumps or throws
 const restA={...a,weeks:null,warnings:null},restB={...b,weeks:null,warnings:null};
 if(J(restA)!==J(restB))fail('the plan differs outside its weeks and notes',who,{fields:Object.keys({...a,...b}).filter(k=>!['weeks','warnings'].includes(k)&&J(a[k])!==J(b[k]))});
 for(const z of (b.warnings||[]).filter(z=>!(a.warnings||[]).includes(z))){const k=z.replace(/\d+/g,'N').slice(0,80);T.planLevelTextThatDiffers['gone: '+k]=(T.planLevelTextThatDiffers['gone: '+k]||0)+1;if(!/No jumps or throws are planned/.test(z))fail('a plan note other than the no-jumps line was removed',who,{note:z.slice(0,120)});}
 for(const z of (a.warnings||[]).filter(z=>!(b.warnings||[]).includes(z))){const k=z.replace(/\d+/g,'N').slice(0,80);T.planLevelTextThatDiffers['new: '+k]=(T.planLevelTextThatDiffers['new: '+k]||0)+1;if(!/No jumps or throws are planned/.test(z))fail('a plan note other than the no-jumps line was added',who,{note:z.slice(0,120)});}
 if(programmeChanged){T.changed++;for(const [axis,key] of [['changedByCombatWeek',cohort],['changedByKit',kit],['changedByVisitLength',String(minutes)],['changedByGoal',priority]])T[axis][key]=(T[axis][key]||0)+1;if(!hard.length)fail('a programme with no hard combat was changed',who);}
 else T.identical++;
}
const result={note:'Cycle 10 C, exact proof. Every programme built by this tree and by the baseline, compared block by block in every week and visit. Invented athletes.',thisTree:git(root,'rev-parse','HEAD'),thisTreeHasUncommittedChanges:!!git(root,'status','--porcelain'),baseline:git(BASE,'rev-parse','HEAD'),
 claim:'A week is either identical in every block, or has exactly one block more: two explosive sets, first in a visit both builds label a moderate strength-support visit, a full day clear of hard combat each side; nothing removed, nothing else changed, no heavy lift moved.',
 ...T,claimBroken:breaks.length,breaks};
if(OUT)writeFileSync(OUT,JSON.stringify(result,null,1));
console.log(JSON.stringify({...result,breaks:breaks.slice(0,8)},null,1));
process.exit(breaks.length?1:0);
