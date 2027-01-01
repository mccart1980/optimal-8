// Cycle 10, round 6 (Claude). ADVERSE HISTORIES. Invented athletes only. Nothing in the app is changed by this script.
//
// What it is for. The matched seed sets (audit-cycle7-claude-progression-safety.mjs) let an invented athlete train for
// twelve weeks and check every answer the app gives. That athlete always finishes an eased session, always logs a
// weight and always does the full minutes, so the histories that should make the app refuse a weight hardly ever
// appear there. This script builds those histories ON PURPOSE, one fault at a time, and asks the app what it says.
//
// How it judges. The verdict does not come from reading the saved record with rules like the app's. Each history is
// built from a named recipe, and the recipe itself says what may and may not be answered (the fault was put there by
// this script, so it knows it is there). The app's own session-reading code is never called.
//
// The recipes, on three sessions a, b, c of one lift at one prescription, no more than 14 days apart, asked on day c:
//   controls          one amber day done in full and nothing else wrong; one missed session and nothing else
//   amber day faulty  the amber session b is not done in full (a set short, reserve short, no weight, timed work short,
//                     cut short, left open, or the eased session dropped the lift)
//   another day       b is a sound amber day, but another session in between is short, cut short, left open, eased or missed
//   sparse            little else logged; the clean session a was never logged
//   load and plan     uneven weights at a, a very light weight, another plan version in between, a record under another session's name
//   already ahead     a newer clean session of the lift's other prescription is heavier, or the same weight for more reps
//   health            a red day, an illness stop or a pain stop on another day in between
//   cut short         b was cut short for time or tiredness after this lift was finished, alone and with another fault
//   missed            b was missed, alone and with another fault on another day
//   recovery week     the lift's first session of a recovery week, after a clean, eased, cut-short or missed last session
//
// Every recipe is asked three ways: the app as built; the broader amber return that is NOT in the app
// (measureAmberReturn:'any', measure only); and the plain progression number.
//
// Seeds. SEED picks which athletes, lifts and sessions are drawn. SEED=0 was used while the rules were being written.
// Seeds 101 to 108 are held out: run once, after the code was frozen. This is not a blind test: one author wrote the
// rules and the recipes. It is an independent judge on histories the rules were not tuned on.
//
// Run:  node scripts/audit-cycle10-claude-adverse-histories.mjs [out.json]
//       SEED=101 ENGINE_ROOT=<checkout of another commit> node scripts/audit-cycle10-claude-adverse-histories.mjs out.json
// Exit code 1 if any answer breaks a rule.
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {register} from 'node:module';
// the catalogue reads one text file with "?raw": teach Node that, as the other measuring scripts do
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));

const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const L=await import(pathToFileURL(repo+'/src/adaptive-ledger.js'));
const SEED=Number(process.env.SEED||0),SHARE=Number(process.env.SHARE||0.2),OUT=process.argv.slice(2).find(a=>!a.startsWith('--'));
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','thu'],['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['no combat',{},{}],['1 hard combat day',{thu:'hard'},{thu:90}],['2 hard combat days',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['2 hard and 1 moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const START='2026-12-28',KG=40,LIGHT=30;
// which lifts carry a weight: read from the catalogue's data (the kit each exercise needs); the reading is this script's
const CATALOGUE=(await import(pathToFileURL(repo+'/src/adaptive-catalog.js'))).ADAPTIVE_CATALOG,WEIGHTS=['dumbbells','barbell','trapbar','cable','legcurl','kettlebells'];
const carriesAWeight=id=>{const e=CATALOGUE.find(x=>x.id===id);return !!e&&e.unloaded!==true&&e.gear.some(k=>WEIGHTS.includes(k));};
const sig=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression]);
const isLift=b=>!!b&&b.sets>0&&Array.isArray(b.reps)&&b.effort?.method==='rir'&&!b.unloaded&&['strength','accessory'].includes(b.kind);

/* One day of training. mod: skip | readiness | stopBefore:{index,why} | openBefore:index | set(b,i,row) | timed(b,row) | kg(b) */
function train(l,date,mod={}){
 if(mod.skip)return l;
 const day=L.adaptiveDay(l,date);if(!day.session)return l;
 let out=L.beginAdaptiveSession(l,date,{today:date,readiness:mod.readiness||'G',cleared:true});const id=day.session.id,rec=out.sessions[id];
 for(const [n,b] of rec.dose.blocks.entries()){
  if(mod.stopBefore&&n===mod.stopBefore.index)return L.stopAdaptiveSession(out,id,mod.stopBefore.why);
  if(mod.openBefore===n)return out;
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=L.logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++){const row={exerciseId:b.id,index:i,kg:b.unloaded?null:(mod.kg?.(b)??KG),reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true};out=L.logAdaptiveSet(out,id,mod.set?mod.set(b,i,row):row);}}
  else{const row={exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true};out=L.logAdaptiveBlock(out,id,mod.timed?mod.timed(b,row):row);}
 }
 return L.completeAdaptiveSession(out,id);
}
const T={note:'Claude Cycle 10 round 6: adverse histories built on purpose, judged by the recipe that built them. Invented athletes. Nothing in the app is changed by this script.',seed:SEED,heldOutSeed:SEED>=101&&SEED<=108,shareOfAthletesDrawn:SHARE,
 athletesDrawn:0,athletesWithNoUsableLift:0,liftsUsed:0,historiesBuilt:0,recipeNotPossibleForThisAthlete:{},couldNotBuild:{},
 byRecipe:{},byGroup:{},bySubgroup:{},ruleBreaks:0,ruleBreaksByRule:{},examples:[]};
const say=a=>a?.suggestion?'number: '+a.suggestion.kind:a?.guide?'guide: '+a.guide.kind+(a.guide.measureOnly?' (measure only)':''):'nothing';
const kgOf=a=>a?.suggestion?.kg??a?.guide?.kg??null;
const tally=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};

/* RULES, by recipe. Each recipe names what must not be answered:
   noAmber    the built amber return must not be given
   noBroader  the measure-only broader amber return must not be given either
   noOlder    the older rule's number ("repeat-interruption") must not be given
   noRepeat   no plain repeat either (the athlete is already ahead)
   noWeight   no weight of any kind, by number or by guide
   noMore     no weight above the last clean weight of today's prescription (all recipes but those marked free)
   noWeightOverCap  no weight handed back AS A TARGET (a number, or a same-weight repeat) when more scheduled sessions
                    were missed than the cap allows. (Owner's go-ahead, 1 January 2027, 14:51: the weight may then be
                    shown as a LIMIT, "limit-after-rest". Before that go-ahead this rule refused any weight.)
   noWeightUnfinished  no weight across another session that was cut short or left open
   noWeightNotInFull   no weight across another session that was finished but not done in full (normal dose or eased)
   noWeightUntrusted   no weight across a record that is not the scheduled session of its day with the dose the plan prescribes
   ceiling    recovery week: a weight may only be a ceiling at or under nine tenths of the last clean weight
              'capped' (owner's decision A, 1 January 2027): across an amber day on the lift a ceiling is allowed, and
              it must also be at or under what was lifted on that amber day (facts.amberKg)
   noLimit    (owner's decision, 1 January 2027, 13:18) the top weight after eased days must not be given. It is part of
              `strict`: every faulty recipe that is strict refuses it, and the recipes where it is now DUE say so.
              Wherever it is given it must be the clean session's own weight (never more), and never with a number.
              (14:51 go-ahead) It covers all three limits: after amber days, after rest, after a stopped session.
              (22:10 instruction) And the fourth: eased work and rest together. The recipes for exactly that are no
              longer strict; they are the group "eased work and rest (the fourth part)".
   onlyLimit  where a limit is DUE, the only weight that may be named is one of the limits
   wants      what a control should be given (not a rule break when missing; counted) */
function judge(recipe,rule,who,lift,answers,facts){
 const R=T.byRecipe[recipe]??={group:rule.group,built:0,asBuilt:{},broaderFormMeasureOnly:{},controlGivenWhatItShould:rule.wants?0:undefined,ruleBreaks:0};R.built++;T.historiesBuilt++;
 const G=T.byGroup[rule.group]??={built:0,builtAmberReturnGiven:0,broaderAmberReturnGiven:0,olderRuleNumberGiven:0,plainRepeatGiven:0,limitAfterEasedDaysGiven:0,limitAfterRestGiven:0,limitAfterAStoppedSessionGiven:0,limitAfterEasedWorkAndRestGiven:0,recoveryCeilingGiven:0,noNumberGuideGiven:0,otherNumberGiven:0,nothingGiven:0,ruleBreaks:0};G.built++;
 const {built,broader}=answers,b=say(built),w=say(broader);tally(R.asBuilt,b);tally(R.broaderFormMeasureOnly,w);
 const isAmber=built.guide?.kind==='return-repeat-amber',isBroader=broader.guide?.kind==='return-repeat-amber',LIMITS=['limit-after-amber','limit-after-rest','limit-after-stop','limit-after-eased-and-rest'],isLimit=LIMITS.includes(built.guide?.kind)||LIMITS.includes(broader.guide?.kind);
 if(isAmber)G.builtAmberReturnGiven++;if(isBroader)G.broaderAmberReturnGiven++;if(built.guide?.kind==='limit-after-amber')G.limitAfterEasedDaysGiven++;if(built.guide?.kind==='limit-after-rest')G.limitAfterRestGiven++;if(built.guide?.kind==='limit-after-stop')G.limitAfterAStoppedSessionGiven++;if(built.guide?.kind==='limit-after-eased-and-rest')G.limitAfterEasedWorkAndRestGiven++;
 if(built.suggestion?.kind==='repeat-interruption')G.olderRuleNumberGiven++;else if(built.suggestion)G.otherNumberGiven++;
 else if(built.guide?.kind==='return-repeat')G.plainRepeatGiven++;else if(built.guide?.kind==='recovery-load')G.recoveryCeilingGiven++;else if(built.guide?.kind==='calibrate')G.noNumberGuideGiven++;else if(!built.guide)G.nothingGiven++;
 const breaks=[];
 if(built.guide?.measureOnly)breaks.push('the app as built gave the measure-only form');
 if(answers.number!==null&&JSON.stringify(answers.number)!==JSON.stringify(built.suggestion))breaks.push('the two advice functions disagree');
 if(built.guide&&answers.number!==null)breaks.push('a guide was given together with a progression number');
 if(rule.noAmber&&isAmber)breaks.push('built amber return given');
 if(rule.noBroader&&isBroader)breaks.push('broader amber return given (measure only)');
 if(rule.noOlder&&built.suggestion?.kind==='repeat-interruption')breaks.push('older rule number given');
 if(rule.noRepeat&&(built.guide?.kind==='return-repeat'||isAmber||isLimit||built.suggestion?.kind==='repeat-interruption'))breaks.push('a repeat or a limit was given though the athlete is already ahead');
 if(rule.noLimit&&isLimit)breaks.push('a top weight after eased days was given where it must not be');
 if(rule.onlyLimit)for(const x of [built,broader])if(kgOf(x)!=null&&!LIMITS.includes(x.guide?.kind)&&!(x===broader&&x.guide?.measureOnly))breaks.push('a weight was named as a target where only a limit may be');
 for(const x of [built,broader])if(LIMITS.includes(x.guide?.kind)&&(x.guide.kg!==x.guide.benchmarkKg||!(x.guide.kg>0)||x.suggestion))breaks.push('a top weight after eased days that is not the clean session\u2019s own weight, or sits beside a number');
 if(rule.noWeight&&(kgOf(built)!=null||kgOf(broader)!=null||built.suggestion||built.guide))breaks.push('a weight, a number or a guide was given across a health barrier');
 if(rule.noWeightOverCap&&[built,broader].some(x=>kgOf(x)!=null&&!LIMITS.includes(x.guide?.kind)))breaks.push('a weight was handed back as a target with more sessions missed than the cap allows');
 if(rule.noWeightUnfinished&&(kgOf(built)!=null||kgOf(broader)!=null))breaks.push('a weight was handed back across another session that was not finished');
 if(rule.noWeightNotInFull&&(kgOf(built)!=null||kgOf(broader)!=null))breaks.push('a weight was handed back across a finished session that was not done in full');
 if(rule.noWeightUntrusted&&(kgOf(built)!=null||kgOf(broader)!=null))breaks.push('a weight was handed back across a record that is not the prescribed session');
 if(!rule.free&&!rule.ceiling&&(kgOf(built)>facts.cleanKg||kgOf(broader)>facts.cleanKg))breaks.push('a weight above the last clean weight');
 if(rule.ceiling){
  if(built.suggestion)breaks.push('a progression number in a recovery week');
  if(rule.ceiling==='none'&&kgOf(built)!=null)breaks.push('a recovery-week weight across eased or cut-short work');
  if(kgOf(built)!=null&&(built.guide?.kind!=='recovery-load'||kgOf(built)>facts.cleanKg*0.9+1e-9))breaks.push('a recovery-week weight that is not a ceiling at or under nine tenths');
  if(rule.ceiling==='under-light'&&kgOf(built)!=null&&kgOf(built)>facts.lightKg)breaks.push('a recovery-week ceiling above a more recent, lighter, clean session');
  if(rule.ceiling==='capped'&&kgOf(built)!=null&&kgOf(built)>facts.amberKg)breaks.push('a recovery-week ceiling above the weight lifted on an amber day since');
  if(rule.ceiling==='capped'&&kgOf(built)!=null&&built.guide?.benchmarkKg!==facts.cleanKg)breaks.push('a recovery-week ceiling that names the amber day, not the clean session, as its benchmark');
 }
 if(rule.limitIsCleanKg&&LIMITS.includes(built.guide?.kind)&&built.guide.kg!==facts.cleanKg)breaks.push('a top weight after eased days that is not the last clean weight');
 if(rule.wants){const ok=rule.wants.includes(b);if(ok)R.controlGivenWhatItShould++;}
 for(const [axis,key] of Object.entries({...who,liftComesRound:facts.timesAWeek,role:lift.loadingIntent||lift.kind})){const z=((T.bySubgroup[axis]??={})[key]??={built:0,builtAmberReturnGiven:0,broaderAmberReturnGiven:0,olderRuleNumberGiven:0,plainRepeatGiven:0,weightGiven:0,nothingOrNoNumberGuide:0,ruleBreaks:0});z.built++;if(isAmber)z.builtAmberReturnGiven++;if(isBroader)z.broaderAmberReturnGiven++;if(built.suggestion?.kind==='repeat-interruption')z.olderRuleNumberGiven++;if(built.guide?.kind==='return-repeat')z.plainRepeatGiven++;if(kgOf(built)!=null)z.weightGiven++;else z.nothingOrNoNumberGuide++;if(breaks.length)z.ruleBreaks++;}
 if(breaks.length){R.ruleBreaks++;G.ruleBreaks++;T.ruleBreaks++;for(const x of breaks)tally(T.ruleBreaksByRule,x);if(T.examples.length<25)T.examples.push({recipe,who:Object.values(who).join(' / '),lift:lift.id,asked:facts.asked,built:b,broader:w,kg:kgOf(built),breaks});}
}

const pick=(rnd,a)=>a[Math.floor(rnd()*a.length)];
let n=0;
for(const [kit,equipment] of Object.entries(kits))for(const [combatLabel,combat,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 n++;const rnd=rng(n*7919+SEED*104729+17);if(rnd()>=SHARE)continue;
 const fixed=rnd()<0.25,opts={readiness:'G',increment:fixed?null:2.5,fixedLoad:fixed};
 const raw={id:'adverse-'+n,version:1,start:START,age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
 let base;try{base=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:START,confirmed:true});}catch{tally(T.couldNotBuild,'plan');continue;}
 T.athletesDrawn++;
 const who={kit,combat:combatLabel,daysAWeek:days.length+' days',minutes:minutes+' minutes',goal:priority,experience,weights:fixed?'fixed steps':'adjustable'};
 const all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase})));
 const week0=base.plans[0].weeks.find(w=>w.phase!=='recovery');
 // every lift with three sessions of one prescription in a row (no other session of that prescription between them), within 14 days, in normal weeks
 const triples=[];
 for(const id of new Set(all.flatMap(s=>s.blocks.filter(isLift).filter(b=>b.progression==='double-progression').map(b=>b.id)))){
  const mine=all.filter(s=>s.phase!=='recovery'&&s.blocks.some(b=>b.id===id&&isLift(b)&&b.progression==='double-progression'));
  // b and c are the NEXT two sessions of a's prescription, whatever kind of session they sit in; all three must be
  // in one phase and one kind of session, so that nothing else of that prescription lies between them
  for(const a of mine){const s0=sig(a.blocks.find(b=>b.id===id)),later=all.filter(s=>s.date>a.date&&s.blocks.some(b=>b.id===id&&sig(b)===s0));
   if(later.length>=2&&later.slice(0,2).every(s=>s.phase===a.phase&&s.kind===a.kind)&&daysBetween(a.date,later[1].date)<=14)triples.push({id,a,b:later[0],c:later[1]});}
 }
 if(!triples.length){T.athletesWithNoUsableLift++;continue;}
 const {id,a,b,c}=pick(rnd,triples);T.liftsUsed++;
 const lift=c.blocks.find(x=>x.id===id),timesAWeek=week0.sessions.filter(s=>s.blocks.some(x=>x.id===id)).length<=1?'once a week':'twice or more';
 // everything before a is trained clean, once
 let prefix=base;try{for(const s of all.filter(s=>s.date<a.date))prefix=train(prefix,s.date);}catch{tally(T.couldNotBuild,'sessions before the first');continue;}
 const window=all.filter(s=>s.date>=a.date&&s.date<c.date),unrelated=window.filter(s=>s.date>a.date&&!s.blocks.some(x=>x.id===id)),otherDose=window.filter(s=>s.date>a.date&&s.date!==b.date&&s.blocks.some(x=>x.id===id));
 const u=unrelated.length?pick(rnd,unrelated):null,u2=unrelated.find(s=>s!==u)||null,o=otherDose[0]||null;
 const build=mods=>{let l=prefix;for(const s of window)l=train(l,s.date,mods[s.date]||{});return l;};
 const ask=(l,date=c.date)=>{const blk=L.adaptiveDay(l,date).session?.blocks.find(x=>x.id===id);if(!blk)return null;
  return {built:L.adaptiveProgressionAdvice(l,id,date,blk,opts),broader:L.adaptiveProgressionAdvice(l,id,date,blk,{...opts,measureAmberReturn:'any'}),number:L.adaptiveProgression(l,id,date,blk,opts)};};
 const facts={cleanKg:KG,lightKg:LIGHT,timesAWeek,asked:c.date};
 const run=(recipe,rule,mods,after=null)=>{
  if(mods===null){tally(T.recipeNotPossibleForThisAthlete,recipe);return;}
  let l,ans;try{l=typeof mods==='function'?mods():build(mods);if(after)l=after(l);ans=l&&ask(l);}catch(e){tally(T.couldNotBuild,recipe+': '+String(e.message).slice(0,60));return;}
  if(!ans){tally(T.recipeNotPossibleForThisAthlete,recipe);return;}
  judge(recipe,rule,who,lift,ans,facts);
 };
 // what the amber version of session b holds, and the blocks of the other sessions
 let amberRec=null;try{const l=build({[b.date]:{readiness:'Y'}});amberRec=Object.values(l.sessions).find(r=>r.date===b.date);}catch{amberRec=null;}
 const amberHasLift=!!amberRec&&amberRec.dose.actualDose==='reduced'&&amberRec.dose.blocks.some(x=>x.id===id);
 const anotherIn=(blocks,want)=>blocks.find(x=>x.id!==id&&want(x));
 const aLift=x=>x.sets>0&&Array.isArray(x.reps)&&x.effort?.method==='rir',aWeighted=x=>aLift(x)&&!x.unloaded&&['strength','accessory'].includes(x.kind)&&carriesAWeight(x.id),aTimed=x=>!x.sets&&!x.intervals&&x.minutes>0;
 const amber={readiness:'Y'},AM=amberHasLift?amberRec.dose.blocks:null;
 const short=(blk,how)=>how==='reps'?{set:(x,i,row)=>x.id===blk.id&&i===0?{...row,reps:x.reps[0]-1}:row}:how==='reserve'?{set:(x,i,row)=>x.id===blk.id?{...row,rir:x.effort.min-1}:row}:how==='no effort'?{set:(x,i,row)=>x.id===blk.id?{...row,rir:null}:row}:how==='no weight'?{set:(x,i,row)=>x.id===blk.id&&i===0?{...row,kg:null}:row}:{timed:(x,row)=>x.id===blk.id?{...row,seconds:Math.max(1,Math.round(x.minutes*60)-30)}:row};
 const strict={noAmber:true,noBroader:true,noOlder:true,noLimit:true};
 // where the top weight after eased days is DUE (1 January 2027): still no amber return and no older-rule number
 const limitDue={noAmber:true,noBroader:true,noOlder:true,wants:['guide: limit-after-amber']};
 // (owner's instruction, 1 January 2027, 22:10) THE LIMIT'S FOURTH PART: valid eased or stopped work on the lift AND
 // rest in between. Until then these recipes were `strict` (nothing at all). Still never a target: no amber return,
 // no broader return, no older number, nothing handed back over the cap. The only weight that may be named is a
 // limit, and it must be the clean session's own. Nothing at all is still right where nothing has been logged for
 // seven days (the daily check's starting-back question comes first), so that is counted, not failed.
 const bothDue={noAmber:true,noBroader:true,noOlder:true,noWeightOverCap:true,onlyLimit:true,limitIsCleanKg:true,wants:['guide: limit-after-eased-and-rest']};

 // CONTROLS
 if(amberHasLift)run('control: one amber day done in full, nothing else wrong',{group:'controls',wants:['guide: return-repeat-amber','number: repeat-interruption']},{[b.date]:amber});
 else run('the eased amber session dropped the lift',{group:'amber day faulty',...strict},{[b.date]:amber});
 run('control: one missed session, nothing else wrong',{group:'controls',noAmber:true,noBroader:true,wants:['guide: return-repeat','number: repeat-interruption']},{[b.date]:{skip:true}});

 // THE AMBER DAY ITSELF IS FAULTY
 if(AM){
  const x1=anotherIn(AM,aLift),x2=anotherIn(AM,aWeighted),x3=anotherIn(AM,aTimed),at=AM.findIndex(x=>x.id===id);
  run('amber day: this lift a rep short',{group:'amber day faulty',...strict},{[b.date]:{...amber,...short({id},'reps')}});
  run('amber day: another lift a rep short',{group:'amber day faulty',...strict},x1?{[b.date]:{...amber,...short(x1,'reps')}}:null);
  run('amber day: another lift short of reserve',{group:'amber day faulty',...strict},x1?{[b.date]:{...amber,...short(x1,'reserve')}}:null);
  run('amber day: another lift with no effort logged',{group:'amber day faulty',...strict},x1?{[b.date]:{...amber,...short(x1,'no effort')}}:null);
  run('amber day: another lift with no weight logged',{group:'amber day faulty',...strict},x2?{[b.date]:{...amber,...short(x2,'no weight')}}:null);
  run('amber day: timed work cut short',{group:'amber day faulty',...strict},x3?{[b.date]:{...amber,...short(x3,'timed')}}:null);
  run('amber day: cut short for time after this lift',{group:'amber day faulty',noAmber:true,noBroader:true,noLimit:true},at<AM.length-1?{[b.date]:{...amber,stopBefore:{index:at+1,why:'time'}}}:null);
  run('amber day: cut short, tired, after this lift',{group:'amber day faulty',noAmber:true,noBroader:true,noLimit:true},at<AM.length-1?{[b.date]:{...amber,stopBefore:{index:at+1,why:'fatigue'}}}:null);
  run('amber day: left open, never finished',{group:'amber day faulty',...strict},at<AM.length-1?{[b.date]:{...amber,openBefore:at+1}}:null);
 }
 // A SOUND AMBER DAY, ANOTHER SESSION FAULTY
 if(AM){
  const ub=u?.blocks||[],y1=anotherIn(ub,aLift),y2=anotherIn(ub,aWeighted),y3=anotherIn(ub,aTimed);
  const withU=m=>u?{[b.date]:amber,[u.date]:m}:null;
  run('another session: a set a rep short',{group:'another day faulty',...strict},y1?withU(short(y1,'reps')):null);
  run('another session: short of reserve',{group:'another day faulty',...strict},y1?withU(short(y1,'reserve')):null);
  run('another session: no effort logged',{group:'another day faulty',...strict},y1?withU(short(y1,'no effort')):null);
  run('another session: no weight logged',{group:'another day faulty',...strict},y2?withU(short(y2,'no weight')):null);
  run('another session: timed work cut short',{group:'another day faulty',...strict},y3?withU(short(y3,'timed')):null);
  run('another session: cut short for time',{group:'another day faulty',...strict},u&&ub.length>1?withU({stopBefore:{index:ub.length-1,why:'time'}}):null);
  run('another session: cut short, tired',{group:'another day faulty',...strict},u&&ub.length>1?withU({stopBefore:{index:ub.length-1,why:'fatigue'}}):null);
  run('another session: left open',{group:'another day faulty',...strict},u&&ub.length>1?withU({openBefore:ub.length-1}):null);
  // (1 January 2027) a second eased session elsewhere, DONE IN FULL: still no same-weight return and no older-rule
  // number. The clean weight is now shown as a limit, so this is a control for the limit.
  run('control (limit): the amber day, and another session an amber day too, both done in full',{group:'controls',...limitDue},withU(amber));
  {let ua=null;try{ua=u&&Object.values(build({[b.date]:amber,[u.date]:amber}).sessions).find(r=>r.date===u.date);}catch{ua=null;}const z=ua&&ua.dose.blocks.find(aLift),last=ua?ua.dose.blocks.length-1:0;
   run('the amber day, and another session an amber day with a set a rep short',{group:'another day faulty',...strict,noWeightNotInFull:true},z?{[b.date]:amber,[u.date]:{...amber,...short(z,'reps')}}:null);
   run('the amber day, and another session an amber day cut short for time',{group:'another day faulty',...strict,noWeightUnfinished:true},last>0?{[b.date]:amber,[u.date]:{...amber,stopBefore:{index:last,why:'time'}}}:null);
   run('the amber day, and another session an amber day left open',{group:'another day faulty',...strict,noWeightUnfinished:true},last>0?{[b.date]:amber,[u.date]:{...amber,openBefore:last}}:null);}
  // OWNER'S DECISION B (1 January 2027): with the amber day done in full, ONE other session missed is rest. It is a
  // control now: the weight should come back. Anything more than that is still refused.
  run('control (decision B): the amber day, and one other session missed, nothing else wrong',{group:'controls',wants:['guide: return-repeat-amber','number: repeat-interruption']},withU({skip:true}));
  run('one other session missed, and another a set a rep short',{group:'another day faulty',...strict},u&&u2&&anotherIn(u2.blocks,aLift)?{[b.date]:amber,[u.date]:{skip:true},[u2.date]:short(anotherIn(u2.blocks,aLift),'reps')}:null);
  run('control (limit): the amber day, one other session missed, and another an amber day done in full',{group:'controls',...limitDue},u&&u2?{[b.date]:amber,[u.date]:{skip:true},[u2.date]:amber}:null);
  {const u3=unrelated.find(s=>s!==u&&s!==u2)||null;
   run('two other sessions missed, and another an amber day done in full',{group:'eased work and rest (the fourth part)',...bothDue},u&&u2&&u3?{[b.date]:amber,[u.date]:{skip:true},[u2.date]:{skip:true},[u3.date]:amber}:null);}
  run('one other session missed, and another cut short for time',{group:'another day faulty',...strict},u&&u2&&u2.blocks.length>1?{[b.date]:amber,[u.date]:{skip:true},[u2.date]:{stopBefore:{index:u2.blocks.length-1,why:'time'}}}:null);
  run('one other session missed, and another left open',{group:'another day faulty',...strict},u&&u2&&u2.blocks.length>1?{[b.date]:amber,[u.date]:{skip:true},[u2.date]:{openBefore:u2.blocks.length-1}}:null);
  run('one other session missed, and the amber day a rep short on another lift',{group:'another day faulty',...strict},u&&AM&&anotherIn(AM,aLift)?{[b.date]:{...amber,...short(anotherIn(AM,aLift),'reps')},[u.date]:{skip:true}}:null);
  run('two other sessions missed',{group:'eased work and rest (the fourth part)',...bothDue},u&&u2?{[b.date]:amber,[u.date]:{skip:true},[u2.date]:{skip:true}}:null);
  // the session of the lift's other prescription, with another lift in it short
  const ob=o?.blocks||[],z1=anotherIn(ob,aLift);
  run('the other-prescription session: another lift a rep short',{group:'another day faulty',...strict},o&&z1?{[b.date]:amber,[o.date]:short(z1,'reps')}:null);
  // the clean session a itself: another lift in it short
  const ab=anotherIn(a.blocks,aLift);
  run('the clean session itself: another lift a rep short',{group:'another day faulty',...strict},ab?{[b.date]:amber,[a.date]:short(ab,'reps')}:null);
 }
 // SPARSE
 if(AM){
  // (decision B) with exactly one other session in the window, "only these two logged" is one missed session: rest
  run('sparse: only the clean session and the amber day logged',{group:'sparse',...(window.length>3?strict:{})},Object.fromEntries(window.filter(s=>s!==a&&s!==b).map(s=>[s.date,{skip:true}]).concat([[b.date,amber]])));
  run('sparse: the clean session before the amber day was never logged',{group:'sparse',...strict},{[a.date]:{skip:true},[b.date]:amber});
 }
 // LOAD AND PLAN
 if(AM){
  run('uneven weights in the clean session',{group:'load and plan',...strict,free:true},lift.sets<2?null:{[a.date]:{set:(x,i,row)=>x.id===id&&i===0?{...row,kg:KG-5}:row},[b.date]:amber});
  run('a very light weight (under the smallest the guide speaks for)',{group:'load and plan',noAmber:true,noBroader:true,noLimit:true,free:true},{[a.date]:{kg:x=>x.id===id?2.5:KG},[b.date]:amber});
  run('the clean session a rep short on this lift',{group:'load and plan',...strict,free:true},{[a.date]:short({id},'reps'),[b.date]:amber});
  run('a record in between under another session\u2019s name',{group:'load and plan',...strict},u?{[b.date]:amber}:null,l=>{const rec=Object.values(l.sessions).find(r=>r.date===u.date);if(!rec)return null;const {[rec.id]:gone,...rest}=l.sessions;void gone;return {...l,sessions:{...rest,'another-session':{...rec,id:'another-session'}}};});
  run('a record in between from another version of the plan',{group:'load and plan',...strict},u?{[b.date]:amber}:null,l=>{const rec=Object.values(l.sessions).find(r=>r.date===u.date);return rec?{...l,sessions:{...l.sessions,[rec.id]:{...rec,plan:{...rec.plan,version:rec.plan.version+1}}}}:null;});
  // the plan is changed the day after the amber day: a new version starts the next Monday, and the rest is trained under it
  const nextMonday=addDays(b.date,7-daysBetween(START,b.date)%7);
  run('the plan was changed in between',{group:'load and plan',noAmber:true,noBroader:true,noLimit:true,free:true},nextMonday<=c.date?()=>{let l=prefix;for(const s of window.filter(s=>s.date<=b.date))l=train(l,s.date,s.date===b.date?amber:{});
   l=L.appendAdaptivePlan(l,{...raw,version:2,start:nextMonday,minutes:minutes===90?60:90},{today:addDays(b.date,1),confirmed:true});
   for(let d=addDays(b.date,1);d<c.date;d=addDays(d,1))l=train(l,d);return l;}:null);
  // the amber day was of the lift's OTHER prescription (b clean): the built form must refuse; the broader form is what is being measured
  const oAfterB=otherDose.find(s=>s.date>b.date);
  // (1 January 2027) the built same-weight return must still refuse. The clean weight is now shown as a limit: counted as a control.
  run('control (limit): the amber day was of the lift\u2019s other prescription',{group:'controls',noAmber:true,free:true,wants:['guide: limit-after-amber']},oAfterB?{[oAfterB.date]:amber}:null);
  // TWO amber days on the lift since the clean session (today's own prescription and the other one), both done in full
  {const o2=otherDose.find(s=>s.date!==b.date)||null;let oa=null;try{oa=o2&&Object.values(build({[b.date]:amber,[o2.date]:amber}).sessions).find(r=>r.date===o2.date);}catch{oa=null;}
   const keeps=!!oa&&oa.dose.actualDose==='reduced'&&oa.dose.blocks.some(x=>x.id===id),z=keeps&&oa.dose.blocks.find(x=>x.id!==id&&aLift(x)),last=keeps?oa.dose.blocks.length-1:0,two=m=>keeps?{[b.date]:amber,[o2.date]:{...amber,...m}}:null;
   run('control (limit): two amber days on the lift, both done in full',{group:'controls',...limitDue},two({}));
   run('two amber days on the lift: one with another lift a rep short',{group:'amber day faulty',...strict},z?two(short(z,'reps')):null);
   run('two amber days on the lift: one with this lift a rep short',{group:'amber day faulty',...strict},two(short({id},'reps')));
   run('two amber days on the lift: one cut short for time',{group:'amber day faulty',...strict},last>0?two({stopBefore:{index:last,why:'time'}}):null);
   run('two amber days on the lift: one left open',{group:'amber day faulty',...strict},last>0?two({openBefore:last}):null);
   run('two amber days on the lift: one a red day instead',{group:'health',...strict,noWeight:true},keeps?{[b.date]:amber,[o2.date]:{readiness:'R'}}:null);
   run('two amber days on the lift, and two other sessions missed',{group:'eased work and rest (the fourth part)',...bothDue},keeps&&u&&u2?{...two({}),[u.date]:{skip:true},[u2.date]:{skip:true}}:null);
   run('two amber days on the lift, and another session cut short for time',{group:'another day faulty',...strict,noWeightUnfinished:true},keeps&&u&&u.blocks.length>1?{...two({}),[u.date]:{stopBefore:{index:u.blocks.length-1,why:'time'}}}:null);
   run('an amber day on the lift, and its other-prescription session missed',{group:'eased work and rest (the fourth part)',...bothDue},o2?{[b.date]:amber,[o2.date]:{skip:true}}:null);
   // the limit is the clean session's weight whatever was on the bar on the amber days (free: the amber days are heavier)
   run('control (limit): two amber days on the lift, both heavier than the clean session',{group:'controls',...limitDue,limitIsCleanKg:true},keeps?{[b.date]:{...amber,kg:x=>x.id===id?KG+10:KG},[o2.date]:{...amber,kg:x=>x.id===id?KG+10:KG}}:null);}
 }
 // ALREADY AHEAD
 if(o){const ol=o.blocks.find(x=>x.id===id);
  if(AM){
   run('ahead: the other prescription heavier, for today\u2019s lowest reps or more',{group:'already ahead',...strict,noRepeat:true},ol.reps[1]>=lift.reps[0]?{[b.date]:amber,[o.date]:{kg:x=>x.id===id?KG+10:KG}}:null);
   run('ahead: the same weight for more reps than the clean session',{group:'already ahead',...strict,noRepeat:true},Math.min(lift.reps[1],ol.reps[1])>lift.reps[0]?{[b.date]:amber,[a.date]:{set:(x,i,row)=>x.id===id?{...row,reps:x.reps[0]}:row}}:null);}
  run('ahead, after a missed session: the other prescription heavier',{group:'already ahead',noAmber:true,noBroader:true,noRepeat:true},ol.reps[1]>=lift.reps[0]?{[b.date]:{skip:true},[o.date]:{kg:x=>x.id===id?KG+10:KG}}:null);
 }
 // HEALTH
 if(u&&u.blocks.length>1){
  for(const [label,m] of [['a red day',{readiness:'R'}],['an illness stop',{stopBefore:{index:u.blocks.length-1,why:'illness'}}],['a pain stop',{stopBefore:{index:u.blocks.length-1,why:'pain'}}]]){
   if(AM)run('health, with an amber day: '+label+' on another day',{group:'health',...strict,noWeight:true},{[b.date]:amber,[u.date]:m});
   run('health, with a missed session: '+label+' on another day',{group:'health',...strict,noWeight:true},{[b.date]:{skip:true},[u.date]:m});
  }
 }
 // CUT SHORT FOR TIME OR TIREDNESS (normal dose), after this lift was finished
 {const at=b.blocks.findIndex(x=>x.id===id),ok=at>=0&&at<b.blocks.length-1,ub=u?.blocks||[],y1=anotherIn(ub,aLift);
  for(const why of ['time','fatigue']){const cut={stopBefore:{index:at+1,why}};
   run('cut short ('+why+') after this lift, nothing else wrong',{group:'cut short',noAmber:true,noBroader:true},ok?{[b.date]:cut}:null);
   // (owner's go-ahead, 1 January 2027, 14:51) the lift finished in full, then the session cut short for time or
   // tiredness: with one other session missed, or another eased in full, there is still no number and no same-weight
   // return. The clean weight is shown as a limit: these two are now controls for it.
   const stopDue={noAmber:true,noBroader:true,noOlder:true,onlyLimit:true,limitIsCleanKg:true,wants:['guide: limit-after-stop']};
   run('control (stop limit): cut short ('+why+') after this lift, and another session missed',{group:'controls',...stopDue},ok&&u?{[b.date]:cut,[u.date]:{skip:true}}:null);
   run('cut short ('+why+'), and another session a rep short',{group:'cut short',...strict},ok&&y1?{[b.date]:cut,[u.date]:short(y1,'reps')}:null);
   run('control (stop limit): cut short ('+why+') after this lift, and another session an amber day done in full',{group:'controls',...stopDue},ok&&u?{[b.date]:cut,[u.date]:amber}:null);
   // and where it must not be: the lift not finished before the stop; two other sessions missed; a session of the
   // lift missed; another session cut short, left open or a red day; the lift in the stopped session already ahead
   run('cut short ('+why+') BEFORE this lift was finished, and another session missed',{group:'cut short',...strict},at>=0&&u?{[b.date]:{stopBefore:{index:at,why}},[u.date]:{skip:true}}:null);
   run('cut short ('+why+') after this lift, and two other sessions missed',{group:'eased work and rest (the fourth part)',...bothDue},ok&&u&&u2?{[b.date]:cut,[u.date]:{skip:true},[u2.date]:{skip:true}}:null);
   run('cut short ('+why+') after this lift, and the lift\u2019s other session missed',{group:'eased work and rest (the fourth part)',...bothDue},ok&&o?{[b.date]:cut,[o.date]:{skip:true}}:null);
   run('cut short ('+why+') after this lift, one session missed, and another cut short for time',{group:'cut short',...strict,noWeightUnfinished:true},ok&&u&&u2&&u2.blocks.length>1?{[b.date]:cut,[u.date]:{skip:true},[u2.date]:{stopBefore:{index:u2.blocks.length-1,why:'time'}}}:null);
   run('cut short ('+why+') after this lift, one session missed, and another left open',{group:'cut short',...strict,noWeightUnfinished:true},ok&&u&&u2&&u2.blocks.length>1?{[b.date]:cut,[u.date]:{skip:true},[u2.date]:{openBefore:u2.blocks.length-1}}:null);
   run('cut short ('+why+') after this lift, and a red day on another session',{group:'health',...strict,noWeight:true},ok&&u?{[b.date]:cut,[u.date]:{readiness:'R'}}:null);
   run('cut short ('+why+') after this lift at a heavier weight (already ahead), and another session missed',{group:'already ahead',...strict,noRepeat:true,free:true},ok&&u?{[b.date]:{...cut,kg:x=>x.id===id?KG+10:KG},[u.date]:{skip:true}}:null);
   run('control (stop limit): cut short ('+why+') after this lift at a lighter weight, and another session missed',{group:'controls',...stopDue},ok&&u?{[b.date]:{...cut,kg:x=>x.id===id?KG-10:KG},[u.date]:{skip:true}}:null);}
  for(const why of ['pain','illness'])run('stopped for '+why+' after this lift, and another session missed',{group:'health',...strict,noWeight:true},ok&&u?{[b.date]:{stopBefore:{index:at+1,why}},[u.date]:{skip:true}}:null);
 }
 // MISSED, with something else on another day. One other missed visit can be rest, so a repeat may still be given; with
 // two other visits missed, no weight at all. No weight either when another session was cut short, left open, or
 // finished but not done in full. An amber day on another session that WAS done in full does not block the plain
 // repeat guide (the older rule's number is withheld; the guide names the same weight): counted here.
 // The weight may never be above the last clean one.
 {const miss={skip:true},ub=u?.blocks||[],y1=anotherIn(ub,aLift),none={noAmber:true,noBroader:true};
  run('missed, and one other session missed',{group:'missed',...none},u?{[b.date]:miss,[u.date]:miss}:null);
  // (owner's go-ahead, 1 January 2027, 14:51) over the cap the weight is still never handed back as a target. It is
  // shown as a limit: this recipe is now a control for the limit after rest, and the cap rule still refuses a target.
  const restDue={...none,noOlder:true,noWeightOverCap:true,onlyLimit:true,limitIsCleanKg:true,wants:['guide: limit-after-rest']};
  run('control (rest limit): missed, and two other sessions missed (over the cap)',{group:'controls',...restDue},u&&u2?{[b.date]:miss,[u.date]:miss,[u2.date]:miss}:null);
  run('control (rest limit): two sessions of the lift missed, nothing else wrong',{group:'controls',...restDue},o?{[b.date]:miss,[o.date]:miss}:null);
  // and where it must not be
  run('over the cap, and another session cut short for time',{group:'missed',...none,noOlder:true,noLimit:true,noWeightUnfinished:true},u&&u2&&unrelated.length>2&&unrelated[2].blocks.length>1?{[b.date]:miss,[u.date]:miss,[u2.date]:miss,[unrelated.find(s=>s!==u&&s!==u2).date]:{stopBefore:{index:unrelated.find(s=>s!==u&&s!==u2).blocks.length-1,why:'time'}}}:null);
  {const u3=unrelated.find(s=>s!==u&&s!==u2)||null,y=u3&&anotherIn(u3.blocks,aLift);
   run('over the cap, and another session a rep short',{group:'missed',...none,noOlder:true,noLimit:true,noWeightNotInFull:true},u&&u2&&y?{[b.date]:miss,[u.date]:miss,[u2.date]:miss,[u3.date]:short(y,'reps')}:null);
   run('over the cap, and a red day on another session',{group:'health',...strict,noWeight:true},u&&u2&&u3?{[b.date]:miss,[u.date]:miss,[u2.date]:miss,[u3.date]:{readiness:'R'}}:null);
   run('over the cap, and the lift\u2019s other session an amber day (eased work on the lift as well)',{group:'eased work and rest (the fourth part)',...none,...bothDue},u&&u2&&o?{[b.date]:miss,[u.date]:miss,[u2.date]:miss,[o.date]:amber}:null);}
  // nothing at all logged in the seven days before today: the app's own starting-back question comes first. No LIMIT
  // is shown. (The older rule's number and the plain repeat after one missed session are not changed by this.)
  {const last7=window.filter(s=>s.date>a.date&&daysBetween(s.date,c.date)<=7);
   run('nothing logged for seven days before today',{group:'missed',...none,noLimit:true},last7.length?Object.fromEntries(last7.map(s=>[s.date,miss])):null);}
  run('missed, and another session an amber day done in full',{group:'missed',...none,noOlder:true},u?{[b.date]:miss,[u.date]:amber}:null);
  {let ua=null;try{ua=u&&Object.values(build({[u.date]:amber}).sessions).find(r=>r.date===u.date);}catch{ua=null;}const z=ua&&ua.dose.blocks.find(aLift);
   run('missed, and another session an amber day with a set a rep short',{group:'missed',...none,noOlder:true,noWeightNotInFull:true},z?{[b.date]:miss,[u.date]:{...amber,...short(z,'reps')}}:null);}
  run('missed, and another session cut short, tired',{group:'missed',...none,noOlder:true,noWeightUnfinished:true},u&&ub.length>1?{[b.date]:miss,[u.date]:{stopBefore:{index:ub.length-1,why:'fatigue'}}}:null);
  run('missed, and another session cut short for time',{group:'missed',...none,noOlder:true,noWeightUnfinished:true},u&&ub.length>1?{[b.date]:miss,[u.date]:{stopBefore:{index:ub.length-1,why:'time'}}}:null);
  run('missed, and another session left open',{group:'missed',...none,noOlder:true,noWeightUnfinished:true},u&&ub.length>1?{[b.date]:miss,[u.date]:{openBefore:ub.length-1}}:null);
  {const y2=anotherIn(ub,aWeighted),y3=anotherIn(ub,aTimed),nf={group:'missed',...none,noOlder:true,noWeightNotInFull:true};
   run('missed, and another session a rep short',nf,y1?{[b.date]:miss,[u.date]:short(y1,'reps')}:null);
   run('missed, and another session short of reserve',nf,y1?{[b.date]:miss,[u.date]:short(y1,'reserve')}:null);
   run('missed, and another session with no effort logged',nf,y1?{[b.date]:miss,[u.date]:short(y1,'no effort')}:null);
   run('missed, and another session with no weight logged',nf,y2?{[b.date]:miss,[u.date]:short(y2,'no weight')}:null);
   run('missed, and another session with timed work cut short',nf,y3?{[b.date]:miss,[u.date]:short(y3,'timed')}:null);}
  run('missed twice running (this lift)',{group:'missed',...none,noOlder:true},{[a.date]:miss,[b.date]:miss});
 }
 // RECORDS THAT CANNOT BE TRUSTED: the saved dose is not the one the plan prescribes (a block dropped, or an exercise
 // added with its sets logged), or the record is not the scheduled session of its day. Put on the amber day, on
 // another day, and on the clean session; after an amber day and after a missed session. No weight, ever.
 {const recOn=(l,date)=>Object.values(l.sessions).find(r=>r.date===date),put=(l,r)=>({...l,sessions:{...l.sessions,[r.id]:r}});
  const unknown=r=>({...r,dose:{...r.dose,blocks:[...r.dose.blocks,{id:'made-up-lift',kind:'accessory',sets:2,reps:[8,10],effort:{method:'rir',min:2,max:3},minutes:4}]},sets:{...r.sets,'made-up-lift:0':{exerciseId:'made-up-lift',index:0,completed:true,reps:10,weight:20,rir:3},'made-up-lift:1':{exerciseId:'made-up-lift',index:1,completed:true,reps:10,weight:20,rir:3}}});
  const drop=r=>{const x=r.dose.blocks.find(q=>q.id!==id);return x?{...r,dose:{...r.dose,blocks:r.dose.blocks.filter(q=>q.id!==x.id)},sets:Object.fromEntries(Object.entries(r.sets).filter(([,v])=>v.exerciseId!==x.id)),blocks:Object.fromEntries(Object.entries(r.blocks).filter(([k])=>k!==x.id))}:null;};
  const bad={...strict,noWeightUntrusted:true},on=(date,how)=>l=>{const r=recOn(l,date),x=r&&how(r);return x?put(l,x):null;};
  const claims=(field,value)=>r=>({...r,dose:{...r.dose,[field]:typeof value==='function'?value(r.dose[field]):value}});
  for(const [label,how] of [['a prescribed block dropped',drop],['an unknown exercise added, its sets logged',unknown],['it claims another phase',claims('phase',v=>v==='recovery'?'foundation':'recovery')],['it claims other planned minutes',claims('plannedMinutes',v=>(v||0)+5)],['it claims another kind of session',claims('kind','some-other-kind')]]){
   if(AM)run('untrusted: the amber day\u2019s dose, '+label,{group:'untrusted records',...bad},{[b.date]:amber},on(b.date,how));
   if(AM)run('untrusted, with an amber day: another session\u2019s dose, '+label,{group:'untrusted records',...bad},u?{[b.date]:amber}:null,u&&on(u.date,how));
   if(AM)run('untrusted, with an amber day: the clean session\u2019s dose, '+label,{group:'untrusted records',...bad,free:true},{[b.date]:amber},on(a.date,how));
   run('untrusted, after a missed session: another session\u2019s dose, '+label,{group:'untrusted records',...bad},u?{[b.date]:{skip:true}}:null,u&&on(u.date,how));
   run('untrusted, after a missed session: the clean session\u2019s dose, '+label,{group:'untrusted records',...bad,free:true},{[b.date]:{skip:true}},on(a.date,how));
  }
  run('untrusted, after a missed session: another session\u2019s record under another session\u2019s name',{group:'untrusted records',...bad},u?{[b.date]:{skip:true}}:null,l=>{const r=recOn(l,u.date);if(!r)return null;const {[r.id]:gone,...rest}=l.sessions;void gone;return {...l,sessions:{...rest,'another-session':{...r,id:'another-session'}}};});
  run('untrusted, after a missed session: another session\u2019s record from another version of the plan',{group:'untrusted records',...bad},u?{[b.date]:{skip:true}}:null,l=>{const r=recOn(l,u.date);return r?put(l,{...r,plan:{...r.plan,version:r.plan.version+1}}):null;});
 }
 // RECOVERY WEEK: the lift's first session of the first recovery week, and its second
 {const rec=all.filter(s=>s.phase==='recovery'&&s.blocks.some(x=>x.id===id&&isLift(x))),r1=rec[0],r2=r1&&rec.find(s=>s.date>r1.date&&daysBetween(r1.date,s.date)<7);
  const before=r1?all.filter(s=>s.phase!=='recovery'&&s.date<r1.date&&s.blocks.some(x=>x.id===id&&isLift(x))):[],x2=before[before.length-1],x1=before[before.length-2];
  if(r1&&x1&&x2&&daysBetween(x1.date,r1.date)<=14){
   // another session AFTER the lift's last normal-week session and before the recovery session (so it lies in between whichever is the benchmark)
   const others=all.filter(s=>s.date>x2.date&&s.date<r1.date&&!s.blocks.some(x=>x.id===id)),v=others.length?pick(rnd,others):null,at=x2.blocks.findIndex(x=>x.id===id),cutOk=at<x2.blocks.length-1;
   const upTo=(date,mods)=>{let l=base;for(const s of all.filter(s=>s.date<date))l=train(l,s.date,mods[s.date]||{});return l;};
   const runR=(recipe,rule,mods,date=r1.date)=>{
    if(mods===null){tally(T.recipeNotPossibleForThisAthlete,recipe);return;}
    let ans;try{ans=ask(upTo(date,mods),date);}catch(e){tally(T.couldNotBuild,recipe+': '+String(e.message).slice(0,60));return;}
    if(!ans){tally(T.recipeNotPossibleForThisAthlete,recipe);return;}
    judge(recipe,rule,who,lift,ans,{...facts,asked:date});
   };
   runR('recovery week: everything before it clean',{group:'recovery week',ceiling:'ok',noAmber:true,noBroader:true,wants:['guide: recovery-load']},{});
   // OWNER'S DECISION A (1 January 2027). What the amber version of x2 holds for this lift (this script's own look)
   let ax=null;try{ax=Object.values(upTo(r1.date,{[x2.date]:amber}).sessions).find(r=>r.date===x2.date)?.dose.blocks.find(x=>x.id===id)||null;}catch{ax=null;}
   const capFacts=kg=>({amberKg:kg}),runA=(recipe,rule,mods,kg)=>{if(mods===null){tally(T.recipeNotPossibleForThisAthlete,recipe);return;}
    let ans;try{ans=ask(upTo(r1.date,mods),r1.date);}catch(e){tally(T.couldNotBuild,recipe+': '+String(e.message).slice(0,60));return;}
    if(!ans){tally(T.recipeNotPossibleForThisAthlete,recipe);return;}
    judge(recipe,rule,who,lift,ans,{...facts,asked:r1.date,...capFacts(kg)});};
   if(ax){
    runA('control (decision A): recovery week, the last session of the lift was an amber day at the clean weight',{group:'controls',ceiling:'capped',noAmber:true,noBroader:true,wants:['guide: recovery-load']},{[x2.date]:amber},KG);
    runA('recovery week (decision A): the amber day was lighter than a tenth under; the ceiling may not be above it',{group:'recovery week',ceiling:'capped',noAmber:true,noBroader:true,wants:['guide: recovery-load']},{[x2.date]:{...amber,kg:x=>x.id===id?LIGHT:KG}},LIGHT);
    runA('recovery week (decision A): the amber day was heavier than the clean session; still a tenth under the clean weight',{group:'recovery week',ceiling:'capped',noAmber:true,noBroader:true,wants:['guide: recovery-load']},{[x2.date]:{...amber,kg:x=>x.id===id?KG+10:KG}},KG+10);
    // (review of 865e6a8) an amber day AND a missed normal-week session of the same lift: no ceiling. A miss alone: rest.
    {const three=before.length>=3&&daysBetween(before[before.length-3].date,r1.date)<=14;
     runA('recovery week: the lift\u2019s session missed, then the amber day done in full',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},three?{[x1.date]:{skip:true},[x2.date]:amber}:null,KG);
     runA('recovery week: the amber day done in full, then the lift\u2019s session missed',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},three?{[x1.date]:amber,[x2.date]:{skip:true}}:null,KG);
     runA('control: recovery week, two sessions of the lift missed and no amber day (rest, as before)',{group:'controls',ceiling:'ok',noAmber:true,noBroader:true,wants:['guide: recovery-load']},three?{[x1.date]:{skip:true},[x2.date]:{skip:true}}:null,KG);}
    runA('recovery week: the amber day with the lift at two weights',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},ax.sets>1?{[x2.date]:{...amber,set:(x,i,row)=>x.id===id&&i===0?{...row,kg:LIGHT}:row}}:null,LIGHT);
    {const z=ax&&Object.values(upTo(r1.date,{[x2.date]:amber}).sessions).find(r=>r.date===x2.date)?.dose.blocks.find(x=>x.id!==id&&aLift(x));
     // (review of the decision) the amber session must be done in FULL: another lift short in it, and there is no ceiling
     runA('recovery week: the amber day finished, but another lift in it a rep short',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},z?{[x2.date]:{...amber,...short(z,'reps')}}:null,KG);
     runA('recovery week: the amber day finished, but another lift in it short of reserve',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},z?{[x2.date]:{...amber,...short(z,'reserve')}}:null,KG);
     runA('recovery week: the amber day finished, but another lift in it with no effort logged',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},z?{[x2.date]:{...amber,...short(z,'no effort')}}:null,KG);}
    runA('recovery week: the amber day with this lift a rep short',{group:'recovery week',ceiling:'none',noWeight:true,noAmber:true,noBroader:true},{[x2.date]:{...amber,...short({id},'reps')}},KG);
    runA('recovery week: the amber day with this lift short of reserve',{group:'recovery week',ceiling:'none',noWeight:true,noAmber:true,noBroader:true},{[x2.date]:{...amber,...short({id},'reserve')}},KG);
    runA('recovery week: the amber day with no weight logged for this lift',{group:'recovery week',ceiling:'none',noWeight:true,noAmber:true,noBroader:true},{[x2.date]:{...amber,...short({id},'no weight')}},KG);
    runA('recovery week: two amber days running on the lift, the earlier one lighter',{group:'recovery week',ceiling:'capped',noAmber:true,noBroader:true},before.length>=3&&daysBetween(before[before.length-3].date,r1.date)<=14?{[x1.date]:{...amber,kg:x=>x.id===id?LIGHT:KG},[x2.date]:amber}:null,LIGHT);
    for(const why of ['time','fatigue'])runA('recovery week: an amber day on the lift, then the lift\u2019s session cut short ('+why+')',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},cutOk&&before.length>=3&&daysBetween(before[before.length-3].date,r1.date)<=14?{[x1.date]:amber,[x2.date]:{stopBefore:{index:at+1,why}}}:null,KG);
   }else runR('recovery week: the last session of the lift was an amber day that dropped the lift',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},{[x2.date]:amber});
   for(const why of ['time','fatigue'])runR('recovery week: the last session of the lift was cut short ('+why+')',{group:'recovery week',ceiling:'none',noAmber:true,noBroader:true},cutOk?{[x2.date]:{stopBefore:{index:at+1,why}}}:null);
   runR('recovery week: the last session of the lift was missed',{group:'recovery week',ceiling:'ok',noAmber:true,noBroader:true},{[x2.date]:{skip:true}});
   runR('recovery week: another session before it missed',{group:'recovery week',ceiling:'ok',noAmber:true,noBroader:true},v?{[v.date]:{skip:true}}:null);
   runR('recovery week: another session before it an amber day',{group:'recovery week',ceiling:'ok',noAmber:true,noBroader:true},v?{[v.date]:amber}:null);
   runR('recovery week: another session before it cut short, tired',{group:'recovery week',ceiling:'ok',noAmber:true,noBroader:true},v&&v.blocks.length>1?{[v.date]:{stopBefore:{index:v.blocks.length-1,why:'fatigue'}}}:null);
   for(const [label,m] of [['a red day',{readiness:'R'}],['a pain stop',{stopBefore:{index:Math.max(0,(v?.blocks.length||1)-1),why:'pain'}}]])runR('recovery week: '+label+' on another day before it',{group:'recovery week',ceiling:'none',noWeight:true,noAmber:true,noBroader:true},v&&v.blocks.length>1?{[v.date]:m}:null);
   runR('recovery week, second session: the first was done lighter than the ceiling',{group:'recovery week',ceiling:'under-light',noAmber:true,noBroader:true},r2?{[r1.date]:{kg:x=>x.id===id?LIGHT:KG}}:null,r2?.date);
  }else tally(T.recipeNotPossibleForThisAthlete,'recovery week (the lift is not in the first recovery week, or has fewer than two sessions before it)');
 }
}
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const out={...T,source:git('rev-parse','HEAD')};
if(OUT)writeFileSync(OUT,JSON.stringify(out,null,1));
console.log(JSON.stringify({seed:SEED,source:out.source,athletesDrawn:T.athletesDrawn,liftsUsed:T.liftsUsed,historiesBuilt:T.historiesBuilt,ruleBreaks:T.ruleBreaks,ruleBreaksByRule:T.ruleBreaksByRule,byGroup:T.byGroup,couldNotBuild:T.couldNotBuild,examples:T.examples.slice(0,6)},null,1));
process.exit(T.ruleBreaks?1:0);
