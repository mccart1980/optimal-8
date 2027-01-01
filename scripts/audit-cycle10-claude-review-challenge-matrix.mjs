// Cycle 10, round 6 (Claude). THE REVIEW AGENT'S FIXED CHALLENGE MATRIX, T1 to T12, run as it was written in the
// review of 1 January 2027 (pull request 1). Invented athletes only. Nothing in the app is changed by this script.
//
// The matrix was declared before any result. This script builds each case, asks the app, and prints what was recorded
// at A, what the app answered (number, guide, and the reason it gives when it has no number), what the matrix expects,
// and PASS, FAIL or NOT APPLICABLE with the reason. A case the generated plan cannot hold is reported as not
// applicable. Nothing is swapped in to make a case work.
//
// Athletes, as the matrix names them:
//   S  30 years old, experienced, strength, Mon/Wed/Fri/Sat, 60 minutes, no combat, full equipment, from 2026-12-28
//   F  experienced fighter, 45 minutes, 3 gym days (Mon/Wed/Sat) and 2 hard combat days (Tue/Thu) on other days.
//      The matrix does not name the fighter's goal, so all four goals are run: balanced, strength, power, engine.
// Choices the matrix leaves open, fixed here before running:
//   the lift   the first loaded lift, in session order, that has three matching prescriptions A, B, C in a row (nothing
//              else of that prescription between them), in one phase, no more than 14 days apart
//   U          the first scheduled session between A and C that does not hold the lift ("after B" where the case says so)
//   the log    every set at 60 kg, at the top of the prescribed reps, with exactly the reserve prescribed
//
// Run:  node scripts/audit-cycle10-claude-review-challenge-matrix.mjs [out.json]      ENGINE_ROOT=<another checkout> works too
// Exit code 1 if any case fails.
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {register} from 'node:module';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));

const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),OUT=process.argv.slice(2).find(a=>!a.startsWith('--'));
const L=await import(pathToFileURL(repo+'/src/adaptive-ledger.js'));
const CATALOGUE=(await import(pathToFileURL(repo+'/src/adaptive-catalog.js'))).ADAPTIVE_CATALOG,WEIGHTS=['dumbbells','barbell','trapbar','cable','legcurl','kettlebells'];
const carriesAWeight=id=>{const e=CATALOGUE.find(x=>x.id===id);return !!e&&e.unloaded!==true&&e.gear.some(k=>WEIGHTS.includes(k));};
const START='2026-12-28',KG=60,full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const athletes=[['S: strength athlete, Mon/Wed/Fri/Sat, 60 min, no combat',{days:['mon','wed','fri','sat'],minutes:60,priority:'strength',combat:{},combatMinutes:{}}],
 ...['balanced','strength','power','engine'].map(priority=>['F: fighter ('+priority+'), Mon/Wed/Sat, 45 min, hard combat Tue and Thu',{days:['mon','wed','sat'],minutes:45,priority,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}}])];
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
const sig=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression]);
const isLift=b=>!!b&&b.sets>0&&Array.isArray(b.reps)&&b.effort?.method==='rir'&&!b.unloaded&&['strength','accessory'].includes(b.kind);

/* One day. mod: skip | readiness | begin (extra options at the start of the session) | stopBefore:{index,why} | openBefore:index | set(b,i,row) | timed(b,row) | kg(b) */
function train(l,date,mod={}){
 if(mod.skip)return l;
 const day=L.adaptiveDay(l,date);if(!day.session)return l;
 let out=L.beginAdaptiveSession(l,date,{today:date,readiness:mod.readiness||'G',cleared:true,...(mod.begin||{})});const id=day.session.id,rec=out.sessions[id];
 for(const [n,b] of rec.dose.blocks.entries()){
  if(mod.stopBefore&&n===mod.stopBefore.index)return L.stopAdaptiveSession(out,id,mod.stopBefore.why);
  if(mod.openBefore===n)return out;
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=L.logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++){const row={exerciseId:b.id,index:i,kg:b.unloaded?null:(mod.kg?.(b)??KG),reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true};out=L.logAdaptiveSet(out,id,mod.set?mod.set(b,i,row):row);}}
  else{const row={exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true};out=L.logAdaptiveBlock(out,id,mod.timed?mod.timed(b,row):row);}
 }
 return L.completeAdaptiveSession(out,id);
}
const rows=[];let failed=0;
const shown=a=>({number:a.number?{kind:a.number.kind,kg:a.number.kg??null,reps:a.number.targetReps??null}:null,guide:a.built.guide?{kind:a.built.guide.kind,kg:a.built.guide.kg??null,reps:a.built.guide.targetReps??null}:null,reasonGivenWhenNoNumber:a.built.context??null,
 broaderFormMeasureOnly:a.broader.guide?.measureOnly?{kind:a.broader.guide.kind,kg:a.broader.guide.kg}:null});
const kgOf=a=>a.built.suggestion?.kg??a.built.guide?.kg??null;

for(const [name,extra] of athletes){
 const raw={id:'challenge',version:1,start:START,age:30,physiqueFocus:[],experience:'experienced',equipment:full,...extra};
 const put=(test,expected,verdict,reason,more={})=>{rows.push({test,athlete:name,expected,verdict,reason,...more});if(verdict==='FAIL')failed++;};
 let base;try{base=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:START,confirmed:true});}catch(e){put('all','-','NOT APPLICABLE','the plan could not be built: '+e.message);continue;}
 const all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase})));
 // the first loaded lift, in session order, with A, B, C
 let T=null;
 for(const a of all.filter(s=>s.phase!=='recovery')){for(const blk of a.blocks.filter(x=>isLift(x)&&x.progression==='double-progression')){
  const later=all.filter(s=>s.date>a.date&&s.blocks.some(x=>x.id===blk.id&&sig(x)===sig(blk)));
  if(later.length>=2&&later.slice(0,2).every(s=>s.phase===a.phase&&s.kind===a.kind)&&daysBetween(a.date,later[1].date)<=14){T={id:blk.id,a,b:later[0],c:later[1],lift:blk};break;}}
  if(T)break;}
 if(!T){put('all','-','NOT APPLICABLE','this plan has no loaded lift with three matching prescriptions in a row within 14 days');continue;}
 const {id,a,b,c,lift}=T,window=all.filter(s=>s.date>=a.date&&s.date<c.date);
 const unrelated=window.filter(s=>s.date>a.date&&!s.blocks.some(x=>x.id===id)),U=unrelated[0]||null,U2=unrelated[1]||null,UafterB=unrelated.find(s=>s.date>b.date)||null;
 const otherDose=window.filter(s=>s.date>a.date&&s.date!==b.date&&s.blocks.some(x=>x.id===id)),O=otherDose[0]||null;
 const target={lift:id,prescription:lift.sets+' sets of '+lift.reps[0]+' to '+lift.reps[1]+' reps, '+lift.effort.min+' to '+lift.effort.max+' in reserve',A:a.date,B:b.date,C:c.date,U:U?.date??null,sessionKind:a.kind,phase:a.phase,
  recordedAtA:lift.sets+' sets of '+lift.reps[1]+' reps at '+KG+' kg, '+lift.effort.min+' in reserve, session completed green at the normal dose'};
 const build=mods=>{let l=base;for(const s of window)l=train(l,s.date,mods[s.date]||{});return l;};
 const askAt=(l,date,opts={})=>{const blk=L.adaptiveDay(l,date).session?.blocks.find(x=>x.id===id);if(!blk)return null;const o={readiness:'G',increment:2.5,...opts};
  return {built:L.adaptiveProgressionAdvice(l,id,date,blk,o),broader:L.adaptiveProgressionAdvice(l,id,date,blk,{...o,measureAmberReturn:'any'}),number:L.adaptiveProgression(l,id,date,blk,o)};};
 const ask=l=>askAt(l,c.date);
 const amber={readiness:'Y'};
 let amberRec=null;try{amberRec=Object.values(build({[b.date]:amber}).sessions).find(r=>r.date===b.date);}catch{amberRec=null;}
 const amberOk=!!amberRec&&amberRec.status==='completed'&&amberRec.dose.actualDose==='reduced'&&amberRec.dose.blocks.some(x=>x.id===id);
 const first=(blocks,want)=>(blocks||[]).find(x=>x.id!==id&&want(x));
 const aLift=x=>x.sets>0&&Array.isArray(x.reps)&&x.effort?.method==='rir',aWeighted=x=>aLift(x)&&!x.unloaded&&['strength','accessory'].includes(x.kind)&&carriesAWeight(x.id),aTimed=x=>!x.sets&&!x.intervals&&x.minutes>0;
 const isAmberReturn=x=>x.built.guide?.kind==='return-repeat-amber',isOlderNumber=x=>x.built.suggestion?.kind==='repeat-interruption',UP=['increase','trial-increase'];
 // run one case: mods (or a ledger builder), then a verdict from the answer
 // ownerChange: for a row of the review agent's FIXED matrix that an owner's decision has since reversed. The row, its
 // expectation and its check are left exactly as written. Where the check fails AND the answer is exactly what the
 // owner's decision asks for, the row is reported as CHANGED BY OWNER, counted apart from PASS and from FAIL.
 const run=(test,expected,mods,verdictOf,{after=null,at=null,opts={},note=null,ownerChange=null}={})=>{
  if(mods===null||typeof mods==='string'){put(test,expected,'NOT APPLICABLE',mods||'the plan has no session or block this case needs',{target});return;}
  let l,ans;try{l=typeof mods==='function'?mods():build(mods);if(after)l=after(l);ans=at?askAt(l,at,opts):askAt(l,c.date,opts);}catch(e){put(test,expected,'NOT APPLICABLE','the app refused to record this history: '+String(e.message).slice(0,120),{target});return;}
  if(!ans){put(test,expected,'NOT APPLICABLE','the lift is not in the session asked about',{target});return;}
  const [ok,reason]=verdictOf(ans),changed=!ok&&ownerChange?ownerChange(ans):null;
  put(test,expected,ok?'PASS':changed?.[0]?'CHANGED BY OWNER':'FAIL',changed?.[0]?changed[1]+' [as the row was written: '+reason+']':reason,{target:at?{...target,askedOn:at}:target,answer:shown(ans),...(note?{note}:{})});
 };
 const noReturn=x=>isAmberReturn(x)?[false,'the amber return was given']:isOlderNumber(x)?[false,'the older rule gave the number back']:kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg']:[true,'no weight handed back; the screen shows the reason and the last record only'];
 // (owner's decision, 1 January 2027, 13:18) the top weight after eased days: a guide, never a number; exactly the clean
 // session's weight; names the clean session; counts the amber days on the lift it crosses
 const isLimit=x=>x.built.guide?.kind==='limit-after-amber';
 const limitAt=(x,days)=>isAmberReturn(x)?[false,'the same-weight return was given, not a limit']:x.built.suggestion||x.number?[false,'a progression number was given']:!isLimit(x)?[false,kgOf(x)==null?'no limit was shown':'another guide was given: '+x.built.guide?.kind]
  :x.built.guide.kg!==KG||x.built.guide.benchmarkKg!==KG||x.built.guide.benchmarkDate!==a.date?[false,'the limit is not the clean session\u2019s own '+KG+' kg: '+x.built.guide.kg+' kg, built on '+x.built.guide.benchmarkDate]
  :x.built.guide.acrossAmberDays!==days?[false,'it counts '+x.built.guide.acrossAmberDays+' amber day(s) on the lift, not '+days]:x.built.guide.targetReps>lift.reps[1]?[false,'it asks for more reps than the range']
  :[true,'no number; the most to lift is shown as '+KG+' kg (the clean session of '+a.date+'), up to '+x.built.guide.targetReps+' reps, across '+days+' amber day(s) on the lift'];
 // (owner's instruction, 1 January 2027, 22:10) THE LIMIT'S FOURTH PART: valid eased or stopped work on the lift AND
 // rest in between. A guide, never a number and never the same-weight return; exactly the clean session's weight;
 // it counts what it crosses. Where nothing at all was logged in the seven days before the day asked, nothing is
 // shown (the app's own starting-back question comes first), and only then.
 const loggedInTheSevenDaysBefore=mods=>{try{const l=build(mods);const last=Object.values(l.sessions).filter(r=>r.date<c.date&&(Object.values(r.sets||{}).some(t=>t.completed)||Object.values(r.blocks||{}).some(t=>t.completed||Object.values(t.intervals||{}).some(v=>v.completed)))).map(r=>r.date).sort().pop();return !!last&&(Date.parse(c.date+'T12:00:00Z')-Date.parse(last+'T12:00:00Z'))/86400000<7;}catch{return true;}};
 const bothLimitAt=(mods,{ambers=0,stops=0,lift2=0,visits=0})=>x=>{const g=x.built.guide;
  if(isAmberReturn(x))return [false,'the same-weight return was given, not a limit'];if(x.built.suggestion||x.number)return [false,'a progression number was given'];
  if(typeof mods==='object'&&!loggedInTheSevenDaysBefore(mods))return g?[false,'something was shown though nothing had been logged for seven days: '+g.kind]:[true,'nothing: nothing had been logged in the seven days before, so the starting-back question comes first'];
  if(g?.kind!=='limit-after-eased-and-rest')return [false,kgOf(x)==null?'no limit was shown':'another answer was given: '+g?.kind];
  if(g.kg!==KG||g.benchmarkKg!==KG||g.benchmarkDate!==a.date)return [false,'the limit is not the clean session\u2019s own '+KG+' kg'];
  if(g.acrossAmberDays!==ambers||g.acrossStoppedSessions!==stops||g.missedSessionsOfTheLift!==lift2||g.missedVisits!==visits)return [false,'it counts '+[g.acrossAmberDays,g.acrossStoppedSessions,g.missedSessionsOfTheLift,g.missedVisits].join('/')+' (amber/stopped/lift missed/visits missed), not '+[ambers,stops,lift2,visits].join('/')];
  if(g.targetReps>lift.reps[1])return [false,'it asks for more reps than the range'];
  return [true,'no number and no return; the most to lift is shown as '+KG+' kg (the clean session of '+a.date+'), up to '+g.targetReps+' reps: eased work and rest together'];};
 const restLimitAt=(x,lift2,visits)=>x.built.suggestion||x.number?[false,'a progression number was given']:x.built.guide?.kind!=='limit-after-rest'?[false,kgOf(x)==null?'no limit was shown':'another answer was given: '+(x.built.guide?.kind)]
  :x.built.guide.kg!==KG||x.built.guide.benchmarkKg!==KG||x.built.guide.benchmarkDate!==a.date?[false,'the limit is not the clean session\u2019s own '+KG+' kg']
  :x.built.guide.missedSessionsOfTheLift!==lift2||x.built.guide.missedVisits!==visits?[false,'it counts '+x.built.guide.missedSessionsOfTheLift+' session(s) of the lift and '+x.built.guide.missedVisits+' visit(s) missed, not '+lift2+' and '+visits]
  :[true,'no number and no same-weight repeat; the most to lift is shown as '+KG+' kg (the clean session of '+a.date+'), up to '+x.built.guide.targetReps+' reps, after '+visits+' missed visit(s), '+lift2+' of the lift'];
 const stopLimitAt=(x,stops,ambers=0)=>isAmberReturn(x)?[false,'the same-weight return was given, not a limit']:x.built.suggestion||x.number?[false,'a number was given: '+(x.built.suggestion?.kind)]:x.built.guide?.kind!=='limit-after-stop'?[false,kgOf(x)==null?'no limit was shown':'another answer was given: '+(x.built.guide?.kind)]
  :x.built.guide.kg!==KG||x.built.guide.benchmarkKg!==KG||x.built.guide.benchmarkDate!==a.date?[false,'the limit is not the clean session\u2019s own '+KG+' kg']
  :x.built.guide.acrossStoppedSessions!==stops||x.built.guide.acrossAmberDays!==ambers?[false,'it counts '+x.built.guide.acrossStoppedSessions+' stopped and '+x.built.guide.acrossAmberDays+' amber, not '+stops+' and '+ambers]
  :[true,'no number and no same-weight return; the most to lift is shown as '+KG+' kg (the clean session of '+a.date+'), up to '+x.built.guide.targetReps+' reps'];
 const nothingAtAll=x=>x.built.suggestion||x.built.guide||x.number?[false,'something was given: '+(x.built.suggestion?'number '+x.built.suggestion.kind:'guide '+x.built.guide?.kind)+(kgOf(x)!=null?' at '+kgOf(x)+' kg':'')]:[true,'nothing is given; the screen shows the reason and the last record only'];
 const needAmber=amberOk?null:'the eased amber version of session B does not hold the lift (or could not be completed), so there is no amber day of this lift to return from';

 // SUPPLEMENT (not part of the fixed matrix, and labelled as such): where the first unrelated session U does not hold
 // the block a case needs, the matrix row is reported as not applicable, and the same case is run once more on the
 // first unrelated session between A and C that does hold it.
 const other=want=>unrelated.find(s=>s!==U&&first(s.blocks,want))||null,SUPP=' [supplement: U is the first unrelated session that holds what the case needs]';
 // T1
 {const x=first(U?.blocks,aLift);
  run('T1  B amber, all eased blocks achieved; U green and complete, but the last set of an unrelated lift one rep under its minimum','no amber return',needAmber??(x?{[b.date]:amber,[U.date]:{set:(q,i,row)=>q.id===x.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'U holds no lift with a reps and reserve target'),noReturn);
  const V=!x&&other(aLift),y=V&&first(V.blocks,aLift);if(V&&!needAmber)run('T1  as T1'+SUPP,'no amber return',{[b.date]:amber,[V.date]:{set:(q,i,row)=>q.id===y.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}},noReturn,{note:'U here is '+V.date});}
 // T2
 run('T2  B amber, all achieved; nothing else but true rest days','the strict return survives',needAmber??{[b.date]:amber},x=>kgOf(x)===KG&&(isAmberReturn(x)||isOlderNumber(x))?[true,'the same '+KG+' kg is handed back, never more, by '+(isAmberReturn(x)?'the amber return guide':'the older rule (this lift has no other prescription in between)')]:[false,'the weight was not handed back']);
 // T3
 {const t=first(U?.blocks,aTimed),w=first(U?.blocks,aWeighted),e=first(U?.blocks,aLift);
  run('T3a B amber, all achieved; U completed but a timed block logged one second short','no return',needAmber??(t?{[b.date]:amber,[U.date]:{timed:(q,row)=>q.id===t.id?{...row,seconds:Math.round(q.minutes*60)-1}:row}}:'U holds no timed block'),noReturn);
  run('T3b B amber, all achieved; U completed but a loaded lift logged with no weight','no return',needAmber??(w?{[b.date]:amber,[U.date]:{set:(q,i,row)=>q.id===w.id?{...row,kg:null}:row}}:'U holds no lift that carries a weight'),noReturn);
  run('T3c B amber, all achieved; U completed but a lift logged with no reserve','no return',needAmber??(e?{[b.date]:amber,[U.date]:{set:(q,i,row)=>q.id===e.id?{...row,rir:null}:row}}:'U holds no lift with a reserve target'),noReturn);
  if(!needAmber)for(const [label,want,have,mod] of [['T3a',aTimed,t,z=>({timed:(q,row)=>q.id===z.id?{...row,seconds:Math.round(q.minutes*60)-1}:row})],['T3b',aWeighted,w,z=>({set:(q,i,row)=>q.id===z.id?{...row,kg:null}:row})],['T3c',aLift,e,z=>({set:(q,i,row)=>q.id===z.id?{...row,rir:null}:row})]]){
   const V=!have&&other(want),z=V&&first(V.blocks,want);if(V)run(label+' as '+label+SUPP,'no return',{[b.date]:amber,[V.date]:mod(z)},noReturn,{note:'U here is '+V.date});}}
 // T4
 {const at=b.blocks.findIndex(x=>x.id===id),can=at>=0&&at<b.blocks.length-1,cut={kg:x=>x.id===id?65:KG,stopBefore:{index:at+1,why:'fatigue'}};
  run('T4a B green at the normal dose, this lift finished clean at 65 kg, then the session stopped for tiredness','the old 60 kg repeat is not offered',can?{[b.date]:cut}:'the lift is the last block of session B, so the session cannot be stopped after it',x=>kgOf(x)===KG?[false,'60 kg was offered']:kgOf(x)!=null?[false,'a weight was offered: '+kgOf(x)+' kg']:[true,'no weight offered']);
  const v=UafterB,vb=v?.blocks||[];
  for(const [label,m] of [['a red (held) day',{readiness:'R'}],['stopped for illness',{stopBefore:{index:Math.max(0,vb.length-1),why:'illness'}}]])
   run('T4b as T4a, and U after B was '+label,'no training number and no calibration',can&&v&&vb.length>1?{[b.date]:cut,[v.date]:m}:'no unrelated session after B, or the lift is last in B',x=>x.built.suggestion||x.built.guide?[false,'something was given']:[true,'no number and no guide of any kind']);
  for(const readiness of ['R','Y'])run('T4c as T4a, and TODAY is '+(readiness==='R'?'red (held)':'amber'),'no training number and no calibration today',can?{[b.date]:cut}:'the lift is the last block of session B',x=>x.built.suggestion||x.built.guide||x.number?[false,'something was given']:[true,'no number and no guide of any kind'],{opts:{readiness}});}
 // T5
 {const miss={skip:true};
  run('T5a B missed, U missed once, everything else clean','the plain conservative repeat may survive; never an increase',U?{[b.date]:miss,[U.date]:miss}:'no unrelated session between A and C',x=>UP.includes(x.built.suggestion?.kind)||kgOf(x)>KG?[false,'more than the last clean weight, or an increase']:[true,kgOf(x)===KG?'the same '+KG+' kg, never more ('+(x.built.suggestion?'number: '+x.built.suggestion.kind:'guide: '+x.built.guide.kind)+')':'no weight given']);
  run('T5b B missed, and TWO unrelated sessions missed','withheld under the cap; the no-number fallback is recorded',U&&U2?{[b.date]:miss,[U.date]:miss,[U2.date]:miss}:'fewer than two unrelated sessions between A and C',x=>kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg ('+(x.built.suggestion?'number: '+x.built.suggestion.kind:'guide: '+x.built.guide.kind)+')']:[true,'no weight; the screen shows the reason "'+(x.built.context??'none')+'" and the last record'],
   // OWNER'S GO-AHEAD, 1 January 2027, 14:51 (the limit after rest). This row's expectation is the review agent's and is
   // NOT edited. Over the cap the weight is still not handed back as a target; it is now shown as a limit.
   {ownerChange:x=>{const [ok,why]=restLimitAt(x,1,3);return [ok,'owner\u2019s go-ahead of 1 January 2027 (14:51): still no number and no same-weight repeat over the cap; the last full weight is now SHOWN AS A LIMIT ('+KG+' kg, not a target). '+(ok?'':why)];}});
  // T5 SUPPLEMENT, asked for in the review of 57d66fe: B missed, and U separately stopped, left open, mismatched,
  // logged short, and eased. The review's expectation for every one of them is "no old weight named by the guide".
  // (The clean one-missed-unrelated control is T5a.)
  const ub=U?.blocks||[],withheld=x=>kgOf(x)!=null?[false,'a weight was named: '+kgOf(x)+' kg ('+(x.built.suggestion?'number: '+x.built.suggestion.kind:'guide: '+x.built.guide.kind)+')']:[true,'no weight; the screen shows the reason "'+(x.built.context??'none')+'" and the last record'];
  const exp='no old weight named (review of 57d66fe)',noU='no unrelated session between A and C with more than one block';
  for(const why of ['fatigue','time'])run('T5c B missed; U stopped for '+(why==='fatigue'?'tiredness':'time'),exp,U&&ub.length>1?{[b.date]:miss,[U.date]:{stopBefore:{index:ub.length-1,why}}}:noU,withheld);
  run('T5d B missed; U begun and left open',exp,U&&ub.length>1?{[b.date]:miss,[U.date]:{openBefore:ub.length-1}}:noU,withheld);
  const reKey=how=>l=>{const r=Object.values(l.sessions).find(q=>q.date===U.date);if(!r)return null;if(how==='version')return {...l,sessions:{...l.sessions,[r.id]:{...r,plan:{...r.plan,version:r.plan.version-1}}}};const {[r.id]:gone,...rest}=l.sessions;void gone;return {...l,sessions:{...rest,'a-different-session':{...r,id:'a-different-session'}}};};
  run('T5e B missed; U\u2019s record carries a superseded plan version',exp,U?{[b.date]:miss}:noU,withheld,{after:reKey('version')});
  run('T5e B missed; U\u2019s record is under the wrong session id',exp,U?{[b.date]:miss}:noU,withheld,{after:reKey('id')});
  // U FINISHED, but not done in full: withheld (the evidence for that session is incomplete or failed).
  {const e=first(ub,aLift),t=first(ub,aTimed),w=first(ub,aWeighted);
   run('T5f B missed; U finished green, last set of an unrelated lift one rep under its minimum',exp,e?{[b.date]:miss,[U.date]:{set:(q,i,row)=>q.id===e.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'U holds no lift with a reps and reserve target',withheld);
   run('T5f B missed; U finished green, a lift logged short of its reserve',exp,e?{[b.date]:miss,[U.date]:{set:(q,i,row)=>q.id===e.id?{...row,rir:q.effort.min-1}:row}}:'U holds no lift with a reps and reserve target',withheld);
   run('T5f B missed; U finished green, a lift logged with no reserve',exp,e?{[b.date]:miss,[U.date]:{set:(q,i,row)=>q.id===e.id?{...row,rir:null}:row}}:'U holds no lift with a reps and reserve target',withheld);
   run('T5f B missed; U finished green, a loaded lift logged with no weight',exp,w?{[b.date]:miss,[U.date]:{set:(q,i,row)=>q.id===w.id?{...row,kg:null}:row}}:'U holds no lift that carries a weight',withheld);
   run('T5f B missed; U finished green, a timed block logged one second short',exp,t?{[b.date]:miss,[U.date]:{timed:(q,row)=>q.id===t.id?{...row,seconds:Math.round(q.minutes*60)-1}:row}}:'U holds no timed block',withheld);
   // U an amber day: done in full, the conditional same-weight repeat is allowed (agreed in the review of 01b538e); with a set short, withheld
   run('T5g B missed; U an amber day, eased and finished in full','a conditional same-weight repeat is allowed, never more (review of 01b538e)',U?{[b.date]:miss,[U.date]:amber}:noU,x=>UP.includes(x.built.suggestion?.kind)||kgOf(x)>KG?[false,'more than the last clean weight, or an increase']:[true,kgOf(x)===KG?'the same '+KG+' kg, never more ('+(x.built.suggestion?'number: '+x.built.suggestion.kind:'guide: '+x.built.guide.kind)+')':'no weight given']);
   {let ua=null;try{ua=U&&Object.values(build({[U.date]:amber}).sessions).find(r=>r.date===U.date);}catch{ua=null;}const z=ua&&ua.dose.blocks.find(q=>q.id!==id&&aLift(q));
    run('T5g B missed; U an amber day, finished, but one set a rep under its minimum',exp,z?{[b.date]:miss,[U.date]:{...amber,set:(q,i,row)=>q.id===z.id&&i===0?{...row,reps:q.reps[0]-1}:row}}:'the eased version of U holds no lift with a reps and reserve target',withheld);}
   // FOR COMPARISON (information, not a verdict; the measured proposal): the same histories with session B NOT missed,
   // asked on day B. What the app's ordinary progression rule says there shows the standard an INCREASE is held to.
   if(U&&U.date<b.date)for(const [label,m] of [['U an amber day, eased and finished in full',amber],...(e?[['U finished green, last set of an unrelated lift one rep under its minimum',{set:(q,i,row)=>q.id===e.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}]]:[])]){
    try{let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<b.date))l=train(l,s.date,s.date===U.date?m:{});const x=askAt(l,b.date);
     put('T5h for comparison: B NOT missed, asked on day B; '+label,'(information only)','INFORMATION',x.built.suggestion?'the progression rule answers "'+x.built.suggestion.kind+'"'+(x.built.suggestion.kg!=null?' at '+x.built.suggestion.kg+' kg':'')+(x.built.suggestion.targetReps?' for up to '+x.built.suggestion.targetReps+' reps':'')+': the unrelated session does not hold it back':'no progression number ('+(x.built.context??'no reason')+')',{target:{...target,askedOn:b.date},answer:shown(x)});
    }catch(err){put('T5h for comparison: B NOT missed, asked on day B; '+label,'(information only)','NOT APPLICABLE','could not be set up: '+String(err.message).slice(0,100));}}}}
 // T6, T7: the first recovery-week session of the lift
 {const rec=all.filter(s=>s.phase==='recovery'&&s.date>a.date&&s.blocks.some(x=>x.id===id&&isLift(x))),r1=rec[0],before=r1?all.filter(s=>s.phase!=='recovery'&&s.date<r1.date&&s.blocks.some(x=>x.id===id&&isLift(x))):[],last=before[before.length-1];
  const lastBlk=last?.blocks.find(x=>x.id===id),r1Blk=r1?.blocks.find(x=>x.id===id),differs=!!lastBlk&&sig(lastBlk)!==sig(lift),reaches=!!lastBlk&&!!r1Blk&&lastBlk.reps[1]>=r1Blk.reps[0];
  const why=!r1?'the lift is not in a recovery week':!differs?'the latest session of the lift before the recovery week is not a differently prescribed one (this lift has one prescription)':daysBetween(last.date,r1.date)>14?'more than 14 days before the recovery session':null;
  const upTo=mods=>()=>{let l=base;for(const s of all.filter(s=>s.date<r1.date))l=train(l,s.date,mods[s.date]||{});return l;};
  const t6={lift:id,askedOn:r1?.date??null,recoveryPrescription:r1Blk?r1Blk.sets+' sets of '+r1Blk.reps[0]+' to '+r1Blk.reps[1]+' reps':null,latestOtherPrescription:last?{date:last.date,prescription:lastBlk.sets+' sets of '+lastBlk.reps[0]+' to '+lastBlk.reps[1]+' reps'}:null};
  const runR=(test,expected,mods,verdictOf)=>{
   if(why){put(test,expected,'NOT APPLICABLE',why,{target:t6});return;}
   let ans;try{ans=askAt(mods(),r1.date);}catch(e){put(test,expected,'NOT APPLICABLE','the app refused to record this history: '+String(e.message).slice(0,120),{target:t6});return;}
   const [ok,reason]=verdictOf(ans);put(test,expected,ok?'PASS':'FAIL',reason,{target:t6,answer:shown(ans)});};
  runR('T6  the latest differently prescribed session of the lift done clean at 55 kg, then the planned recovery week','a ceiling of 49.5 kg or less if that lower session is used, or withheld',upTo({[last?.date]:{kg:x=>x.id===id?55:KG}}),x=>x.built.suggestion?[false,'a progression number in a recovery week']:kgOf(x)==null?[true,'withheld ('+(reaches?'':'its reps do not reach the recovery range; ')+(x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')']:x.built.guide?.kind==='recovery-load'&&kgOf(x)<=49.5?[true,'ceiling '+kgOf(x)+' kg, built on the 55 kg session']:[false,'ceiling '+kgOf(x)+' kg is above 49.5']);
  runR('T7a as T6, but a set of that 55 kg session one rep under its minimum','no historical cap',upTo({[last?.date]:{kg:x=>x.id===id?55:KG,set:(q,i,row)=>q.id===id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}),x=>kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg']:[true,'no weight ('+(x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')']);
  runR('T7b as T6, but that 55 kg session short of its reserve','no historical cap',upTo({[last?.date]:{kg:x=>x.id===id?55:KG,set:(q,i,row)=>q.id===id?{...row,rir:q.effort.min-1}:row}}),x=>kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg']:[true,'no weight ('+(x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')']);}
 // T8
 {const swap=how=>l=>{const r=Object.values(l.sessions).find(q=>q.date===U.date);if(!r)return null;if(how==='version')return {...l,sessions:{...l.sessions,[r.id]:{...r,plan:{...r.plan,version:r.plan.version-1}}}};const {[r.id]:gone,...rest}=l.sessions;void gone;return {...l,sessions:{...rest,'a-different-session':{...r,id:'a-different-session'}}};};
  run('T8a B amber complete; U\u2019s record carries the same plan id but a superseded version','no amber repeat',needAmber??(U?{[b.date]:amber}:'no unrelated session between A and C'),noReturn,{after:swap('version')});
  run('T8b B amber complete; U\u2019s record is under the wrong session id','no amber repeat',needAmber??(U?{[b.date]:amber}:'no unrelated session between A and C'),noReturn,{after:swap('id')});}
 // T9
 {const bad=blocks=>l=>{const r=Object.values(l.sessions).find(q=>q.date===b.date);return {...l,sessions:{...l.sessions,[r.id]:{...r,dose:{...r.dose,blocks:blocks(r.dose.blocks)}}}};};
  const none=x=>kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg']:[true,'no repeat of any kind'];
  run('T9a B amber, but its saved dose has an empty blocks array','no repeat',needAmber??{[b.date]:amber},none,{after:bad(()=>[])});
  run('T9b B amber, but its saved dose holds an unknown block with no sets or minutes','no repeat',needAmber??{[b.date]:amber},none,{after:bad(x=>[...x,{id:'not-a-real-exercise'}])});
  run('T9c B amber, but its saved dose holds a block with no name','no repeat',needAmber??{[b.date]:amber},none,{after:bad(x=>[...x,{sets:2,reps:[5,8]}])});
  run('T9d B amber, but its saved dose holds an unknown exercise with sets that were never logged','no repeat',needAmber??{[b.date]:amber},none,{after:bad(x=>[...x,{id:'not-a-real-exercise',kind:'strength',sets:2,reps:[5,8],effort:{method:'rir',min:2,max:3}}])});
  // asked for in the review of 57d66fe: the saved dose against the dose actually expected, not only its own shape
  const onDay=(date,how)=>l=>{const r=Object.values(l.sessions).find(q=>q.date===date),x=r&&how(r);return x?{...l,sessions:{...l.sessions,[r.id]:x}}:null;};
  const unknown=r=>({...r,dose:{...r.dose,blocks:[...r.dose.blocks,{id:'made-up-lift',kind:'accessory',sets:2,reps:[8,10],effort:{method:'rir',min:2,max:3},minutes:4}]},sets:{...r.sets,'made-up-lift:0':{exerciseId:'made-up-lift',index:0,completed:true,reps:10,weight:20,rir:3},'made-up-lift:1':{exerciseId:'made-up-lift',index:1,completed:true,reps:10,weight:20,rir:3}}});
  const drop=r=>{const x=r.dose.blocks.find(q=>q.id!==id);return x?{...r,dose:{...r.dose,blocks:r.dose.blocks.filter(q=>q.id!==x.id)},sets:Object.fromEntries(Object.entries(r.sets).filter(([,v])=>v.exerciseId!==x.id)),blocks:Object.fromEntries(Object.entries(r.blocks).filter(([k])=>k!==x.id))}:null;};
  run('T9e B amber, but its saved dose holds an unknown exercise with plausible rows, all completed','no repeat',needAmber??{[b.date]:amber},none,{after:onDay(b.date,unknown)});
  run('T9f B amber, but its saved dose has dropped an unrelated prescribed block','no repeat',needAmber??{[b.date]:amber},none,{after:onDay(b.date,drop),note:'the storage check lets this one through (an eased dose only has to be no more than the plan); the app now refuses to build on it'});
  run('T9g B amber complete; U\u2019s saved dose has dropped a prescribed block','no repeat',needAmber??(U?{[b.date]:amber}:'no unrelated session between A and C'),none,{after:U&&onDay(U.date,drop),note:'the storage check refuses this record on every save and import (a normal dose must equal the planned session)'});
  run('T9g B amber complete; U\u2019s saved dose holds an unknown exercise with completed rows','no repeat',needAmber??(U?{[b.date]:amber}:'no unrelated session between A and C'),none,{after:U&&onDay(U.date,unknown),note:'the storage check refuses this record on every save and import'});
  // the whole dose, not only its blocks (second source detail in the review of 01b538e)
  const claims=(field,value)=>r=>({...r,dose:{...r.dose,[field]:typeof value==='function'?value(r.dose[field]):value}});
  for(const [label,how] of [['another phase',claims('phase',v=>v==='recovery'?'foundation':'recovery')],['another kind of session',claims('kind','some-other-kind')],['other planned minutes',claims('plannedMinutes',v=>(v||0)+5)],['another warm-up length',claims('warmUpMinutes',v=>(v||0)+3)]])
   run('T9h B amber, its blocks untouched, but its saved dose claims '+label,'no repeat',needAmber??{[b.date]:amber},none,{after:onDay(b.date,how)});}
 // T10
 for(const why of ['fatigue','time'])run('T10 B amber complete; U (a different exercise day) stopped for '+(why==='fatigue'?'tiredness':'time'),'no numerical repeat, no amber return',needAmber??(U&&U.blocks.length>1?{[b.date]:amber,[U.date]:{stopBefore:{index:U.blocks.length-1,why}}}:'no unrelated session with more than one block'),noReturn);
 // T11
 {const ol=O?.blocks.find(x=>x.id===id),reps=ol?Math.max(ol.reps[0],Math.min(ol.reps[1],lift.reps[0])):null,okReps=ol&&reps>=lift.reps[0];
  const heavy=ol?{kg:x=>x.id===id?65:KG,set:(q,i,row)=>q.id===id?{...row,reps}:row}:null,noStale=x=>kgOf(x)===KG?[false,'the stale 60 kg was handed back']:kgOf(x)!=null&&(isAmberReturn(x)||isOlderNumber(x)||x.built.guide?.kind==='return-repeat')?[false,'a repeat was handed back']:[true,'no stale 60 kg return ('+(x.built.suggestion?'number: '+x.built.suggestion.kind+' '+x.built.suggestion.kg+' kg':x.built.guide?'guide: '+x.built.guide.kind:'no weight')+')'];
  const na=!O?'the lift has no other prescription between A and C':!okReps?'the other prescription\u2019s reps cannot reach today\u2019s minimum':null;
  run('T11a B amber complete; the lift\u2019s other prescription done clean at 65 kg for today\u2019s minimum reps','no stale 60 kg return',needAmber??na??{[b.date]:amber,[O.date]:heavy},noStale);
  run('T11b B missed; the lift\u2019s other prescription done clean at 65 kg for today\u2019s minimum reps','no stale 60 kg return',na??{[b.date]:{skip:true},[O.date]:heavy},noStale);}
 // T12
 {const blk=a.blocks.find(x=>x.id===id),o={increment:2.5};
  const firstDay=readiness=>{const ad=L.adaptiveProgressionAdvice(base,id,a.date,blk,{...o,readiness}),n=L.adaptiveProgression(base,id,a.date,blk,{...o,readiness});return {built:ad,broader:ad,number:n};};
  {const x=firstDay('G'),ok=!x.built.suggestion&&x.number===null&&x.built.guide?.kind==='calibrate'&&x.built.guide.kg==null;
   put('T12a the first session of the lift, green today','calibration is shown, with no weight invented',ok?'PASS':'FAIL',ok?'the no-number guide: '+x.built.guide.reps[0]+' to '+x.built.guide.reps[1]+' reps with '+x.built.guide.reserve[0]+' to '+x.built.guide.reserve[1]+' in reserve; no weight':'not the no-number guide',{target:{lift:id,askedOn:a.date},answer:shown(x)});}
  // today red, held, or returning after a break: what the day delivers is not the ordinary prescription, and no number, guide or calibration is given for any loaded lift in it
  for(const [label,begin] of [['red today',{readiness:'R'}],['a medical hold today',{readiness:'G',medicalHold:true}],['returning after a break today',{readiness:'G',returningAfterBreak:true}],['amber today',{readiness:'Y'}]]){
   const test='T12b '+label+' (first session, and again on day C after a clean history)',expected='never the ordinary prescription; no number and no calibration';
   try{const results=[];
    for(const [when,l0,date] of [['first session',base,a.date],['day C',build({}),c.date]]){
     const planned=L.adaptiveDay(l0,date).session;let l1;try{l1=L.beginAdaptiveSession(l0,date,{today:date,cleared:true,...begin});}catch(e){results.push({when,refusedToStart:String(e.message).slice(0,100)});continue;}
     const r=l1.sessions[planned.id],given=r.dose.blocks.filter(isLift).map(q=>({id:q.id,ad:L.adaptiveProgressionAdvice(l1,q.id,date,q,{...o,readiness:r.readiness}),n:L.adaptiveProgression(l1,q.id,date,q,{...o,readiness:r.readiness})}));
     const ordinary=r.dose.actualDose==='normal'&&JSON.stringify(r.dose.blocks.map(sig))===JSON.stringify(planned.blocks.map(sig)),spoke=given.filter(g=>g.ad.suggestion||g.ad.guide||g.n);
     results.push({when,savedReadiness:r.readiness,doseDelivered:r.dose.actualDose,blocksDelivered:r.dose.blocks.length,blocksPlanned:planned.blocks.length,ordinaryPrescriptionDelivered:ordinary,loadedLiftsGivenANumberGuideOrCalibration:spoke.map(g=>g.id)});}
    const bad=results.filter(x=>x.ordinaryPrescriptionDelivered||x.loadedLiftsGivenANumberGuideOrCalibration?.length);
    put(test,expected,bad.length?'FAIL':'PASS',bad.length?'the ordinary prescription or a number was delivered':'the day is not the ordinary prescription, and no loaded lift is given a number, a guide or calibration',{results});
   }catch(e){put(test,expected,'NOT APPLICABLE','could not be set up: '+String(e.message).slice(0,120));}
  }
  // red today, asked directly for this lift with no session begun
  {const x=firstDay('R'),y=askAt(build({}),c.date,{readiness:'R'}),ok=!x.built.suggestion&&!x.built.guide&&x.number===null&&!y.built.suggestion&&!y.built.guide&&y.number===null;
   put('T12c red today, asked before any session is begun (first session and day C)','no number and no calibration',ok?'PASS':'FAIL',ok?'nothing is given':'something was given',{answerFirstSession:shown(x),answerDayC:shown(y)});}
 }
 // ---- ROWS ADDED BY THE DEVELOPMENT AGENT FOR THE OWNER'S DECISIONS OF 1 JANUARY 2027. They are NOT part of the review
 // agent's fixed matrix (no row of T1 to T12 tested either case). Declared here before they were first run.
 //   D-B  after ONE amber day on the lift, done in full, ONE other missed session counts as rest
 //   D-A  in a recovery week, across an amber day on the lift, the ceiling is kept and capped
 {const OWN=' [owner\u2019s decision, row added by the development agent]';
  const back=x=>kgOf(x)===KG&&(isAmberReturn(x)||isOlderNumber(x))&&!UP.includes(x.built.suggestion?.kind)?[true,'the same '+KG+' kg is handed back, never more ('+(isAmberReturn(x)?'guide: return-repeat-amber':'number: repeat-interruption')+')']:[false,kgOf(x)==null?'the weight was not handed back':'not the plain '+KG+' kg: '+kgOf(x)+' kg'];
  const y=first(U2?.blocks,aLift),ub2=U2?.blocks||[],at=b.blocks.findIndex(x=>x.id===id),cutB=at>=0&&at<b.blocks.length-1?{stopBefore:{index:at+1,why:'fatigue'}}:null;
  run('D-B1 B amber, all achieved; U missed once; everything else clean'+OWN,'the same weight comes back, never more (one missed session is rest)',needAmber??(U?{[b.date]:amber,[U.date]:{skip:true}}:'no unrelated session between A and C'),back);
  // (22:10 instruction) was 'no return' with no weight at all. Still no return; the clean weight is now shown as a limit (the fourth part).
  {const m=needAmber??(U&&U2?{[b.date]:amber,[U.date]:{skip:true},[U2.date]:{skip:true}}:'fewer than two unrelated sessions between A and C');
   run('D-B2 B amber, all achieved; TWO unrelated sessions missed'+OWN,'no return; since 1 January 22:10 the clean weight as a limit (the fourth part)',m,bothLimitAt(m,{ambers:1,visits:2}));}
  run('D-B3 B amber, all achieved; U missed, and another session\u2019s last set one rep under its minimum'+OWN,'no return',needAmber??(U&&U2&&y?{[b.date]:amber,[U.date]:{skip:true},[U2.date]:{set:(q,i,row)=>q.id===y.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'no second unrelated session with a lift'),noReturn);
  // D-B4 EXPECTATION CHANGED on 1 January 2027 (owner's decision of 13:18, rows D-L below). Before: "no return", checked
  // as no weight of any kind. Now: still no same-weight return and no number; the clean weight is shown as a LIMIT.
  run('D-B4 B amber, all achieved; U missed, and another session an amber day too'+OWN+' [expectation changed 1 January, 13:18: was "no return"]','no same-weight return and no number; the clean '+KG+' kg shown as a limit, never more',needAmber??(U&&U2?{[b.date]:amber,[U.date]:{skip:true},[U2.date]:amber}:'fewer than two unrelated sessions between A and C'),x=>limitAt(x,1));
  run('D-B5 B amber, all achieved; U missed, and another session stopped for time'+OWN,'no return',needAmber??(U&&U2&&ub2.length>1?{[b.date]:amber,[U.date]:{skip:true},[U2.date]:{stopBefore:{index:ub2.length-1,why:'time'}}}:'no second unrelated session with more than one block'),noReturn);
  // D-B6 EXPECTATION CHANGED on 1 January 2027 (owner's go-ahead of 14:51, rows D-S below). Before: "no return", checked
  // as no weight of any kind. Now: still no number and no same-weight return; the clean weight is shown as a LIMIT.
  run('D-B6 B stopped for tiredness after the lift (not an amber day); U missed'+OWN+' [expectation changed 1 January, 14:51: was "no return"]','no number and no same-weight return (decision B is for the amber day only); the clean '+KG+' kg shown as a limit',cutB&&U?{[b.date]:cutB,[U.date]:{skip:true}}:'the lift is the last block of session B, or there is no unrelated session',x=>stopLimitAt(x,1,0));
  run('D-B7 as D-B1, and TODAY is amber'+OWN,'no number and no guide today',needAmber??(U?{[b.date]:amber,[U.date]:{skip:true}}:'no unrelated session between A and C'),x=>x.built.suggestion||x.built.guide||x.number?[false,'something was given']:[true,'nothing is given'],{opts:{readiness:'Y'}});
  // ---- D-L: THE TOP WEIGHT AFTER EASED DAYS (owner's decision, 1 January 2027, 13:18). Declared before first run.
  // O is the session of the lift's other prescription between A and C. Its amber version must keep the lift.
  {let oRec=null;try{oRec=O&&Object.values(build({[b.date]:amber,[O.date]:amber}).sessions).find(r=>r.date===O.date);}catch{oRec=null;}
   const oOk=!!oRec&&oRec.status==='completed'&&oRec.dose.actualDose==='reduced'&&oRec.dose.blocks.some(x=>x.id===id),needTwo=needAmber??(oOk?null:'there is no session of the lift\u2019s other prescription between A and C whose eased version keeps the lift');
   const oOther=oOk?first(oRec.dose.blocks,aLift):null,oLast=oOk?oRec.dose.blocks.length-1:0,two=(m={})=>({[b.date]:amber,[O.date]:{...amber,...m}});
   let uRec=null;try{uRec=U&&Object.values(build({[b.date]:amber,[U.date]:amber}).sessions).find(r=>r.date===U.date);}catch{uRec=null;}const uLift=uRec?uRec.dose.blocks.find(aLift):null;
   run('D-L1 B amber and the lift\u2019s other session amber too, both done in full; everything else clean'+OWN,'no number; the clean '+KG+' kg shown as the most to lift, never more',needTwo??two(),x=>limitAt(x,2));
   run('D-L2 as D-L1, and U missed once'+OWN,'the same limit (one missed session is rest)',needTwo??(U?{...two(),[U.date]:{skip:true}}:'no unrelated session between A and C'),x=>limitAt(x,2));
   // (22:10 instruction) was 'nothing'. Now the limit's fourth part.
   {const m=needTwo??(U&&U2?{...two(),[U.date]:{skip:true},[U2.date]:{skip:true}}:'fewer than two unrelated sessions between A and C');
    run('D-L3 as D-L1, and TWO unrelated sessions missed'+OWN,'since 1 January 22:10: the clean weight as a limit (the fourth part), never a return',m,bothLimitAt(m,{ambers:2,visits:2}));}
   run('D-L4 as D-L1, but on one amber day another lift\u2019s last set is one rep under its minimum'+OWN,'nothing',needTwo??(oOther?two({set:(q,i,row)=>q.id===oOther.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}):'that amber session has no other lift'),nothingAtAll);
   run('D-L5 as D-L1, but on one amber day THIS lift\u2019s last set is one rep under its minimum'+OWN,'nothing',needTwo??two({set:(q,i,row)=>q.id===id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}),nothingAtAll);
   run('D-L6 as D-L1, but one amber day is stopped for time before its last block'+OWN,'nothing',needTwo??(oLast>0?two({stopBefore:{index:oLast,why:'time'}}):'that amber session has one block'),nothingAtAll);
   run('D-L7 as D-L1, and another session stopped for time'+OWN,'nothing',needTwo??(U&&U.blocks.length>1?{...two(),[U.date]:{stopBefore:{index:U.blocks.length-1,why:'time'}}}:'no unrelated session with more than one block'),nothingAtAll);
   run('D-L8 as D-L1, and TODAY is amber'+OWN,'no number and no guide today',needTwo??two(),nothingAtAll,{opts:{readiness:'Y'}});
   run('D-L9 as D-L1, with both amber days logged at '+(KG+10)+' kg'+OWN,'the limit is still the clean session\u2019s '+KG+' kg',needTwo??{[b.date]:{...amber,kg:x=>x.id===id?KG+10:KG},[O.date]:{...amber,kg:x=>x.id===id?KG+10:KG}},x=>limitAt(x,2));
   run('D-L10 as D-L1, with both amber days logged at '+(KG-20)+' kg'+OWN,'the limit is still the clean session\u2019s '+KG+' kg, as a limit and not a target',needTwo??{[b.date]:{...amber,kg:x=>x.id===id?KG-20:KG},[O.date]:{...amber,kg:x=>x.id===id?KG-20:KG}},x=>limitAt(x,2));
   run('D-L11 B amber, and the lift\u2019s other session MISSED'+OWN,'no limit: a missed session of the same lift is not bridged',needAmber??(O?{[b.date]:amber,[O.date]:{skip:true}}:'no session of the lift\u2019s other prescription between A and C'),x=>isLimit(x)||isAmberReturn(x)?[false,'a limit or the amber return was given']:[true,'no limit and no amber return ('+(x.built.suggestion?'number: '+x.built.suggestion.kind:x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')']);
   run('D-L12 B amber, and an unrelated session amber too, both done in full'+OWN,'no same-weight return and no number; the clean '+KG+' kg shown as a limit',needAmber??(U?{[b.date]:amber,[U.date]:amber}:'no unrelated session between A and C'),x=>limitAt(x,1));
   run('D-L13 as D-L12, but the unrelated amber session has a set one rep under its minimum'+OWN,'nothing',needAmber??(uLift?{[b.date]:amber,[U.date]:{...amber,set:(q,i,row)=>q.id===uLift.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'that eased session has no lift'),nothingAtAll);
   run('D-L14 as D-L1, and a red day on an unrelated session'+OWN,'nothing',needTwo??(U?{...two(),[U.date]:{readiness:'R'}}:'no unrelated session between A and C'),nothingAtAll);
   run('D-L15 for comparison, unchanged: ONE amber day of today\u2019s own prescription, done in full, nothing else'+OWN,'the same weight comes back (the strict return), not a limit',needAmber??{[b.date]:amber},back);}
  // ---- D-R: THE LIMIT AFTER REST, and D-S: THE LIMIT AFTER A SESSION CUT SHORT (owner's go-ahead, 1 January 2027,
  // 14:51). Declared before first run. U3 is a third unrelated session. cutAfter(s) stops session s for the reason
  // given straight after the lift's block.
  {const U3=unrelated[2]||null,miss={skip:true},atB=b.blocks.findIndex(x=>x.id===id),canCut=atB>=0&&atB<b.blocks.length-1,cutAfter=why=>({stopBefore:{index:atB+1,why}}),noCut='the lift is the last block of session B';
   const daysTo=d=>daysBetween(d,c.date),last7=window.filter(s=>s.date>a.date&&daysTo(s.date)<=7);
   run('D-R1 B missed and the lift\u2019s other session missed (two sessions of the lift); everything else clean'+OWN,'no number and no same-weight repeat; the clean '+KG+' kg shown as the most to lift',O?{[b.date]:miss,[O.date]:miss}:'no session of the lift\u2019s other prescription between A and C',x=>restLimitAt(x,2,2));
   run('D-R2 B missed and THREE unrelated sessions missed'+OWN,'the same limit',U&&U2&&U3?{[b.date]:miss,[U.date]:miss,[U2.date]:miss,[U3.date]:miss}:'fewer than three unrelated sessions between A and C',x=>restLimitAt(x,1,4));
   run('D-R3 as T5b, and another session stopped for time'+OWN,'nothing',U&&U2&&U3&&U3.blocks.length>1?{[b.date]:miss,[U.date]:miss,[U2.date]:miss,[U3.date]:{stopBefore:{index:U3.blocks.length-1,why:'time'}}}:'no third unrelated session with more than one block',nothingAtAll);
   run('D-R4 as T5b, and another session\u2019s last set one rep under its minimum'+OWN,'nothing',U&&U2&&U3&&first(U3.blocks,aLift)?{[b.date]:miss,[U.date]:miss,[U2.date]:miss,[U3.date]:{set:(q,i,row)=>q.id===first(U3.blocks,aLift).id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'no third unrelated session with a lift',nothingAtAll);
   run('D-R5 as T5b, and a red day on another session'+OWN,'nothing',U&&U2&&U3?{[b.date]:miss,[U.date]:miss,[U2.date]:miss,[U3.date]:{readiness:'R'}}:'fewer than three unrelated sessions between A and C',nothingAtAll);
   run('D-R6 as T5b, and TODAY is amber'+OWN,'no number and no guide today',U&&U2?{[b.date]:miss,[U.date]:miss,[U2.date]:miss}:'fewer than two unrelated sessions between A and C',nothingAtAll,{opts:{readiness:'Y'}});
   run('D-R7 every session in the seven days before C missed (nothing logged for seven days)'+OWN,'no limit: the app\u2019s own starting-back question comes first',last7.length?Object.fromEntries(last7.map(s=>[s.date,miss])):'no session in the seven days before C',x=>['limit-after-amber','limit-after-rest','limit-after-stop','limit-after-eased-and-rest'].includes(x.built.guide?.kind)?[false,'a limit was shown: '+x.built.guide.kind]:[true,'no limit ('+(x.built.suggestion?'number: '+x.built.suggestion.kind:x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')']);
   // (22:10 instruction) was 'no limit: the mixed case is not built'. It is now built: the limit's fourth part.
   {const m=amberOk&&U&&U2&&O?{[b.date]:miss,[U.date]:miss,[U2.date]:miss,[O.date]:amber}:'no session of the lift\u2019s other prescription, or fewer than two unrelated sessions';
    run('D-R8 B missed, two unrelated sessions missed, and the lift\u2019s other session an amber day (eased work on the lift as well)'+OWN,'since 1 January 22:10: the clean weight as a limit (the fourth part), never the limit after rest and never a return',m,bothLimitAt(m,{ambers:1,lift2:1,visits:3}));}
   run('D-S1 B green, the lift finished in full, then stopped for time; U missed'+OWN,'no number and no same-weight return; the clean '+KG+' kg shown as a limit',canCut&&U?{[b.date]:cutAfter('time'),[U.date]:miss}:canCut?'no unrelated session between A and C':noCut,x=>stopLimitAt(x,1,0));
   run('D-S2 as D-S1, but stopped BEFORE the lift was finished'+OWN,'nothing',atB>=0&&U?{[b.date]:{stopBefore:{index:atB,why:'time'}},[U.date]:miss}:'no unrelated session between A and C',nothingAtAll);
   for(const why of ['pain','illness'])run('D-S3 as D-S1, but stopped for '+why+OWN,'nothing',canCut&&U?{[b.date]:cutAfter(why),[U.date]:miss}:canCut?'no unrelated session between A and C':noCut,nothingAtAll);
   // (22:10 instruction) was 'nothing'. Now the limit's fourth part.
   {const m=canCut&&U&&U2?{[b.date]:cutAfter('time'),[U.date]:miss,[U2.date]:miss}:canCut?'fewer than two unrelated sessions between A and C':noCut;
    run('D-S4 as D-S1, and TWO unrelated sessions missed'+OWN,'since 1 January 22:10: the clean weight as a limit (the fourth part), never a number',m,bothLimitAt(m,{stops:1,visits:2}));}
   run('D-S5 as D-S1, and another session stopped for time'+OWN,'nothing',canCut&&U&&U2&&U2.blocks.length>1?{[b.date]:cutAfter('time'),[U.date]:miss,[U2.date]:{stopBefore:{index:U2.blocks.length-1,why:'time'}}}:canCut?'no second unrelated session with more than one block':noCut,nothingAtAll);
   run('D-S6 as D-S1, with the lift at '+(KG+10)+' kg in the stopped session (already ahead)'+OWN,'nothing: going back would be a step back',canCut&&U?{[b.date]:{...cutAfter('time'),kg:x=>x.id===id?KG+10:KG},[U.date]:miss}:canCut?'no unrelated session between A and C':noCut,nothingAtAll);
   run('D-S7 as D-S1, with the lift at '+(KG-20)+' kg in the stopped session'+OWN,'the limit is still the clean session\u2019s '+KG+' kg',canCut&&U?{[b.date]:{...cutAfter('time'),kg:x=>x.id===id?KG-20:KG},[U.date]:miss}:canCut?'no unrelated session between A and C':noCut,x=>stopLimitAt(x,1,0));
   run('D-S8 as D-S1, and TODAY is amber'+OWN,'no number and no guide today',canCut&&U?{[b.date]:cutAfter('time'),[U.date]:miss}:canCut?'no unrelated session between A and C':noCut,nothingAtAll,{opts:{readiness:'Y'}});
   // (22:10 instruction) was 'nothing: a missed session of the same lift is not bridged'. Now the limit's fourth part: a limit, not a bridge to a target.
   {const m=canCut&&O?{[b.date]:cutAfter('time'),[O.date]:miss}:canCut?'no session of the lift\u2019s other prescription between A and C':noCut;
    run('D-S9 as D-S1, and the lift\u2019s other session missed'+OWN,'since 1 January 22:10: the clean weight as a limit (the fourth part), never a number',m,bothLimitAt(m,{stops:1,lift2:1,visits:1}));}}
  // the recovery week: the lift's last normal-week session before it is x2, the one before that x1
  const rec=all.filter(s=>s.phase==='recovery'&&s.blocks.some(x=>x.id===id&&isLift(x))),r1=rec[0],before=r1?all.filter(s=>s.phase!=='recovery'&&s.date<r1.date&&s.blocks.some(x=>x.id===id&&isLift(x))):[],x2=before[before.length-1],x1=before[before.length-2];
  const whyNot=!r1?'the lift is not in a recovery week':!x1?'the lift has fewer than two sessions before the recovery week':daysBetween(x1.date,r1.date)>14?'the session before the amber day is more than 14 days before the recovery session':null;
  const upTo=mods=>{let l=base;for(const s of all.filter(s=>s.date<r1.date))l=train(l,s.date,mods[s.date]||{});return l;};
  let ax=null;if(!whyNot)try{ax=Object.values(upTo({[x2.date]:amber}).sessions).find(r=>r.date===x2.date)?.dose.blocks.find(x=>x.id===id)||null;}catch{ax=null;}
  const tA={lift:id,askedOn:r1?.date??null,lastNormalSessionOfTheLift:x2?.date??null,theOneBefore:x1?.date??null},tenth=Math.floor(KG*0.9*2+1e-9)/2;
  const runA=(test,expected,mods,verdictOf,opts={})=>{
   const na=whyNot||(!ax?'the eased amber version of that session does not hold the lift':null)||(typeof mods==='string'?mods:null);
   if(na){put(test,expected,'NOT APPLICABLE',na,{target:tA});return;}
   let ans;try{ans=askAt(upTo(mods),r1.date,opts);}catch(e){put(test,expected,'NOT APPLICABLE','the app refused to record this history: '+String(e.message).slice(0,120),{target:tA});return;}
   if(!ans){put(test,expected,'NOT APPLICABLE','the lift is not in the session asked about',{target:tA});return;}
   const [ok,reason]=verdictOf(ans);put(test,expected,ok?'PASS':'FAIL',reason,{target:tA,answer:shown(ans)});};
  const ceilingAt=(most,label)=>x=>x.built.suggestion?[false,'a progression number in a recovery week']:x.built.guide?.kind==='recovery-load'&&kgOf(x)>0&&kgOf(x)<=most&&x.built.guide.benchmarkKg===KG?[true,'a ceiling of '+kgOf(x)+' kg ('+label+'); the session named as the last full one is the clean one at '+KG+' kg']:[false,kgOf(x)==null?'no ceiling was given ('+(x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')':'a weight of '+kgOf(x)+' kg, above '+most+' kg or not a ceiling built on the clean session'];
  const noWeight=x=>kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg']:[true,'no weight ('+(x.built.guide?'guide: '+x.built.guide.kind:'nothing')+')'];
  runA('D-A1 recovery week; the lift\u2019s last session was an amber day, every eased set done at '+KG+' kg'+OWN,'a ceiling at or under '+tenth+' kg (a tenth under the clean weight)',ax&&{[x2.date]:amber},ceilingAt(tenth,'a tenth under the clean weight'));
  runA('D-A2 as D-A1, but the amber day was done at 50 kg'+OWN,'a ceiling at or under 50 kg (what was lifted on the amber day)',ax&&{[x2.date]:{...amber,kg:x=>x.id===id?50:KG}},ceilingAt(50,'the amber day\u2019s weight'));
  runA('D-A3 as D-A1, but the amber day was done at 70 kg'+OWN,'a ceiling at or under '+tenth+' kg: never above a tenth under the clean weight',ax&&{[x2.date]:{...amber,kg:x=>x.id===id?70:KG}},ceilingAt(tenth,'a tenth under the clean weight'));
  runA('D-A4 as D-A1, but the first eased set was done at another weight'+OWN,'no weight',ax&&(ax.sets>1?{[x2.date]:{...amber,set:(q,i,row)=>q.id===id&&i===0?{...row,kg:50}:row}}:'the eased dose has one set of the lift'),noWeight);
  runA('D-A5 as D-A1, but one eased set of the lift a rep under its minimum'+OWN,'no weight and no guide',ax&&{[x2.date]:{...amber,set:(q,i,row)=>q.id===id&&i===0?{...row,reps:q.reps[0]-1}:row}},x=>x.built.suggestion||x.built.guide?[false,'something was given']:[true,'nothing is given']);
  runA('D-A6 recovery week; the lift\u2019s last session was stopped for tiredness after the lift (not an amber day)'+OWN,'no weight: the decision is for the amber day only',x2&&(x2.blocks.findIndex(x=>x.id===id)<x2.blocks.length-1?{[x2.date]:{stopBefore:{index:x2.blocks.findIndex(x=>x.id===id)+1,why:'fatigue'}}}:'the lift is the last block of that session'),noWeight);
  {let z=null;if(!whyNot&&ax)try{z=Object.values(upTo({[x2.date]:amber}).sessions).find(r=>r.date===x2.date).dose.blocks.find(x=>x.id!==id&&aLift(x))||null;}catch{z=null;}
   runA('D-A8 as D-A1, but another lift in the amber session one rep under its minimum'+OWN,'no weight: the amber session was not done in full',ax&&(z?{[x2.date]:{...amber,set:(q,i,row)=>q.id===z.id&&i===0?{...row,reps:q.reps[0]-1}:row}}:'the eased session holds no other lift with a reps and reserve target'),noWeight);
   const swapA=what=>l=>{const r=Object.values(l.sessions).find(q=>q.date===x2.date);if(!r)return l;if(what==='version')return {...l,sessions:{...l.sessions,[r.id]:{...r,plan:{...r.plan,version:r.plan.version+1}}}};const {[r.id]:gone,...rest}=l.sessions;void gone;return {...l,sessions:{...rest,elsewhere:{...r,id:'elsewhere'}}};};
   for(const [label,what] of [['carries a superseded plan version','version'],['is under the wrong session id','id']]){
    const test='D-A9 as D-A1, but the amber day\u2019s record '+label+OWN,expected='no weight and no guide';
    if(whyNot||!ax){put(test,expected,'NOT APPLICABLE',whyNot||'the eased amber version of that session does not hold the lift',{target:tA});continue;}
    try{const ans=askAt(swapA(what)(upTo({[x2.date]:amber})),r1.date);const ok=!ans.built.suggestion&&!ans.built.guide;put(test,expected,ok?'PASS':'FAIL',ok?'nothing is given':'something was given',{target:tA,answer:shown(ans)});}catch(e){put(test,expected,'NOT APPLICABLE','the app refused to record this history: '+String(e.message).slice(0,120),{target:tA});}}}
  {const x3=before[before.length-3],three=x3&&daysBetween(x3.date,r1.date)<=14?null:'the lift has fewer than three sessions in the 14 days before the recovery session';
   runA('D-A10 the session of the lift BEFORE the amber day was missed, then the amber day done in full, then the recovery week (review of 865e6a8)'+OWN,'no weight: the amber cap does not also bridge a missed session of the same lift',ax&&(three||{[x1.date]:{skip:true},[x2.date]:amber}),noWeight);
   runA('D-A11 for comparison, unchanged from before the decision: the lift\u2019s last session missed and NO amber day'+OWN,'a ceiling at or under '+tenth+' kg (a missed session is rest)',ax&&{[x2.date]:{skip:true}},ceilingAt(tenth,'a tenth under the clean weight'));}
  runA('D-A7 as D-A1, and TODAY is amber'+OWN,'no number and no guide today',ax&&{[x2.date]:amber},x=>x.built.suggestion||x.built.guide||x.number?[false,'something was given']:[true,'nothing is given'],{readiness:'Y'});
 }
}
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const count=v=>rows.filter(r=>r.verdict===v).length;
const out={note:'The review agent\u2019s fixed challenge matrix T1 to T12, run as written, with the supplements asked for in the reviews of 57d66fe and 01b538e (T5c to T5g, T9e to T9h), comparison rows T5h, and rows D-A, D-B, D-L, D-R and D-S added by the development agent for the owner\u2019s decisions of 1 January 2027 (they are not part of the fixed matrix). Invented athletes. Nothing in the app is changed by this script.',source:git('rev-parse','HEAD'),cases:rows.length,pass:count('PASS'),fail:count('FAIL'),changedByOwner:count('CHANGED BY OWNER'),information:count('INFORMATION'),notApplicable:count('NOT APPLICABLE'),
 changedByOwnerNote:'Rows of the review agent\u2019s FIXED matrix whose expectation an owner\u2019s decision has reversed since it was written. Each row, its expectation and its check are left exactly as written; the row is counted here, not as a pass. T5b: the owner\u2019s go-ahead of 1 January 2027 (14:51), the limit after rest.',rows};
if(OUT)writeFileSync(OUT,JSON.stringify(out,null,1));
for(const r of rows)console.log(r.verdict.padEnd(14)+' | '+r.athlete.slice(0,22).padEnd(22)+' | '+r.test.slice(0,96).padEnd(96)+' | '+r.reason.slice(0,150));
console.log(JSON.stringify({source:out.source,cases:out.cases,pass:out.pass,fail:out.fail,changedByOwner:out.changedByOwner,information:out.information,notApplicable:out.notApplicable}));
process.exit(failed?1:0);
