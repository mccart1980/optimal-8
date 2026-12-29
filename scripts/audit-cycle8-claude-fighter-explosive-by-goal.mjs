// Claude, reply to the Cycle 8 consultant reviews. Compare-only: reads what a checkout builds. Changes no programme,
// is not imported by the app.
//
// Four questions the Cycle 8 brief did not answer, for fighter programmes (1,344 invented profiles, the same grid as
// scripts/audit-cycle8-claude-weekly-content.mjs):
//   1. Explosive work every normal week, BY THE GOAL THE ATHLETE CHOSE. (The brief's "396 of 864" mixes in the athletes
//      who chose conditioning.) With --baseline-root, the same for an earlier checkout.
//   2. Is the athlete TOLD why there is none? The plan's own line, counted.
//   3. For those with no day clear of hard combat: does any weekday exist that is clear? And how many, in both groups,
//      are already offered a gym-day change that would give explosive work every normal week?
//   4. For those told "no time left": in every normal week, is there a visit the builder itself would accept (clear of
//      hard combat both sides, no combat that day, 45 minutes or more, not the easy visit) holding a main lift of two
//      or more sets with rests of 120 seconds or more? That is where two explosive sets could go INSIDE an existing
//      rest, adding no minutes and displacing nothing: a jump in the rest of an upper-body lift, a chest throw in the
//      rest of a lower-body lift. Measured only. Nothing like it is in the app.
//
//   node scripts/audit-cycle8-claude-fighter-explosive-by-goal.mjs [out.json] [--baseline-root <checkout>]
//   ENGINE_ROOT=<checkout> to read another tree.
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const ARGS=process.argv.slice(2),repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const BASE=ARGS.includes('--baseline-root')?resolve(ARGS[ARGS.indexOf('--baseline-root')+1]):null,OUT=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--baseline-root');
const mod=(r,n)=>import(pathToFileURL(r+'/src/'+n));
const make=(await mod(repo,'adaptive-prescription-core.js')).createAdaptivePrescription,offers=await mod(repo,'adaptive-availability-option.js');
const makeBase=BASE?(await mod(BASE,'adaptive-prescription-core.js')).createAdaptivePrescription:null;
const sha=r=>{try{return execFileSync('git',['-C',r,'rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{return null;}};
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const MAIN=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']],CONG=[['mon','wed','sat'],['mon','wed','fri'],['wed','fri','sun'],['mon','wed','fri','sat']];
const COHORTS=[['one hard day',MAIN,{thu:'hard'},{thu:90}],['two hard days',MAIN,{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + one moderate',MAIN,{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],
 ['two hard, moderate, two light',CONG,{mon:'light',tue:'hard',wed:'light',thu:'hard',sat:'moderate'},{mon:45,tue:90,wed:45,thu:90,sat:60}],['two hard, two moderate',CONG,{mon:'moderate',tue:'hard',thu:'hard',sat:'moderate'},{mon:60,tue:90,thu:90,sat:60}],
 ['three hard (Mon Wed Fri)',CONG,{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],['three hard (Tue Thu Sat)',CONG,{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]];
const W=['mon','tue','wed','thu','fri','sat','sun'],near=(a,b)=>[0,1,6].includes(Math.abs(W.indexOf(a)-W.indexOf(b)));
const isExp=b=>b.kind==='power'&&!b.techniqueOnly,inc=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};
const normalOf=p=>p.weeks.filter(w=>w.phase!=='recovery'),count=p=>normalOf(p).filter(w=>w.sessions.some(s=>s.blocks.some(isExp))).length;
const REASON=[['no time left','no time left on the clear visit'],['medicine ball','no ball and wall, and no jump on a combat day'],['conditioning is the goal','conditioning is the chosen goal'],['easy day','the clear day is the easy day'],['other combat','other combat on the clear day'],['support visit','the clear day is a light support visit'],['does not fit the week','would displace other work'],['every gym day','every gym day is a hard combat day or next to one']];
const GOALS=['power','strength','balanced','engine'],blank=()=>({withALegalDay:0,everyNormalWeek:0,someWeeks:0,none:0,noLegalDay:0});
const R={note:'Claude, reply to the Cycle 8 consultant reviews. Invented fighter profiles only. Compare-only.',source:sha(repo),baseline:BASE?sha(BASE):null,fighterProgrammes:0,
 byGoal:Object.fromEntries(GOALS.map(g=>[g,blank()])),byGoalAtTheBaseline:BASE?Object.fromEntries(GOALS.map(g=>[g,blank()])):null,
 choseSomethingOtherThanConditioning:null,
 toldWhy:{withNoExplosiveWork:0,planCarriesAReasonLine:0,theLines:{}},reasonByGoal:{},
 noLegalDay:{programmes:0,threeHardDays_noWeekdayIsClearOfHardCombat:0,aClearWeekdayWithNoCombatExists:0,ofThoseOfferedADayChangeThatGivesExplosiveWorkEveryNormalWeek:0},
 legalDayButNone:{programmes:0,offeredADayChange:0,offeredADayChangeThatGivesExplosiveWorkEveryNormalWeek:0},
 toldNoTime_goalNotConditioning:{programmes:0,byVisitLength:{},inEveryNormalWeek:{aJumpCouldGoInTheRestOfAnUpperLift:0,aChestThrowCouldGoInTheRestOfALowerLift:0,either:0,neither:0},theExplosiveBlocksTheAppUses:{}}};
for(const [name,layouts,combat,combatMinutes] of COHORTS)for(const [kit,equipment] of Object.entries(KITS))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'w',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes},p=make(raw);R.fighterProgrammes++;
 const hard=W.filter(d=>combat[d]==='hard'),clearDay=d=>!hard.some(h=>near(h,d)),hasLegal=days.some(clearDay);
 const tally=(T,q)=>{const g=T[priority];if(!hasLegal){g.noLegalDay++;return;}g.withALegalDay++;const n=normalOf(q).length,k=count(q);if(k===n)g.everyNormalWeek++;else if(k)g.someWeeks++;else g.none++;};
 tally(R.byGoal,p);if(makeBase)tally(R.byGoalAtTheBaseline,makeBase(raw));
 const normal=normalOf(p);
 if(count(p)===normal.length){for(const b of normal[0].sessions.flatMap(s=>s.blocks).filter(isExp))inc(R.toldNoTime_goalNotConditioning.theExplosiveBlocksTheAppUses,`${b.id} ${b.sets} x ${b.reps[1]}, rest ${b.restSeconds} s, ${b.minutes} min`);continue;}
 if(count(p))continue;
 const line=p.warnings.find(t=>t.startsWith('No jumps or throws'))||null,key=line?(REASON.find(([k])=>line.includes(k))?.[1]||'another line'):'(no line)';
 R.toldWhy.withNoExplosiveWork++;if(line)R.toldWhy.planCarriesAReasonLine++;inc(R.toldWhy.theLines,line?line.replace(/^No jumps or throws are planned in [^:]+: /,'').replace(/ The technique practice.*$/,''):'(no line)');inc(R.reasonByGoal[priority]??={},key);
 // 3. Offers the app already makes.
 let offered=false,gives=false;
 for(const fn of ['alternativePowerDay','alternativeFighterDay','alternativeGymDay']){let o=null;try{o=offers[fn]?.(raw,p);}catch{}if(!o?.days)continue;offered=true;try{const q=make({...raw,days:o.days,minutes:o.minutes||minutes});if(count(q)===normalOf(q).length)gives=true;}catch{}}
 if(!hasLegal){const N=R.noLegalDay;N.programmes++;if(W.some(d=>clearDay(d)&&(combat[d]||'none')==='none'))N.aClearWeekdayWithNoCombatExists++;else if(hard.length>=3)N.threeHardDays_noWeekdayIsClearOfHardCombat++;if(gives)N.ofThoseOfferedADayChangeThatGivesExplosiveWorkEveryNormalWeek++;continue;}
 const L=R.legalDayButNone;L.programmes++;if(offered)L.offeredADayChange++;if(gives)L.offeredADayChangeThatGivesExplosiveWorkEveryNormalWeek++;
 // 4. Room inside an existing rest.
 if(key!=='no time left on the clear visit'||priority==='engine')continue;
 const T=R.toldNoTime_goalNotConditioning;T.programmes++;inc(T.byVisitLength,minutes+' min');
 const canJump=equipment.includes('landing-ready')&&equipment.includes('space'),canThrow=equipment.includes('medball')&&equipment.includes('wall');let jump=true,thrw=true;
 for(const w of normal){const visits=w.sessions.filter(s=>clearDay(s.day)&&(combat[s.day]||'none')==='none'&&s.minutes>=45&&s.stress!=='easy');
  const host=pats=>visits.some(v=>v.blocks.some(b=>b.kind==='strength'&&!b.unloaded&&pats.includes(b.pattern)&&b.sets>=2&&b.restSeconds>=120));
  if(!(canJump&&host(['push','pull'])))jump=false;if(!(canThrow&&host(['squat','hinge'])))thrw=false;}
 const I=T.inEveryNormalWeek;if(jump)I.aJumpCouldGoInTheRestOfAnUpperLift++;if(thrw)I.aChestThrowCouldGoInTheRestOfALowerLift++;if(jump||thrw)I.either++;else I.neither++;
}
const sum=(T,k)=>['power','strength','balanced'].reduce((n,g)=>n+T[g][k],0);
R.choseSomethingOtherThanConditioning={withALegalDay:sum(R.byGoal,'withALegalDay'),everyNormalWeek:sum(R.byGoal,'everyNormalWeek'),none:sum(R.byGoal,'none'),...(BASE?{everyNormalWeekAtTheBaseline:sum(R.byGoalAtTheBaseline,'everyNormalWeek'),someWeeksAtTheBaseline:sum(R.byGoalAtTheBaseline,'someWeeks')}:{}),
 ifEveryRoomInARestWereUsed:sum(R.byGoal,'everyNormalWeek')+R.toldNoTime_goalNotConditioning.inEveryNormalWeek.either};
console.log(JSON.stringify(R,null,1));if(OUT)writeFileSync(OUT,JSON.stringify(R,null,1)+'\n');
