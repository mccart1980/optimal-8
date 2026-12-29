// Claude, Cycle 8 final retest. Compare-only: invented athletes, not imported by the app, changes nothing.
//
// "Two phones." An athlete trains a week on the new build, accepts the lifting swap as a SECOND programme, then does a
// whole week of workouts on a phone still running Cycle 7, then comes back to the new build, trains a third week, and
// finally goes back to the app's own week as a THIRD programme. After every hand-over the record must be byte-for-byte
// what the other build saved, every earlier programme and workout must be untouched, and each build must show exactly
// the sessions that were saved.
//
//   node scripts/audit-cycle8-claude-two-phones.mjs <candidate checkout> <cycle 7 checkout at 90f2062> [out.json]
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const [newArg,oldArg,out]=process.argv.slice(2);
if(!newArg||!oldArg)throw Error('Pass the candidate checkout and a Cycle 7 checkout (90f2062).');
const NEW=resolve(newArg),OLD=resolve(oldArg);
const sha=r=>execFileSync('git',['-C',r,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const mod=(r,n)=>import(pathToFileURL(r+'/src/'+n));
const [nL,oL,nB,oB,core,offer]=await Promise.all([mod(NEW,'adaptive-ledger.js'),mod(OLD,'adaptive-ledger.js'),mod(NEW,'adaptive-backup-schema.js'),mod(OLD,'adaptive-backup-schema.js'),mod(NEW,'adaptive-prescription-core.js'),mod(NEW,'adaptive-availability-option.js')]);
const W=['mon','tue','wed','thu','fri','sat','sun'],prev=d=>W[(W.indexOf(d)+6)%7],next=d=>W[(W.indexOf(d)+1)%7];
const triples=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<7;c++)triples.push([W[a],W[b],W[c]]);
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const LENGTHS=[45,60,90,[45,45,90],[45,90,45],[90,45,45],[45,60,90]];
const S='2026-12-28',add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const json=x=>JSON.parse(JSON.stringify(x)),text=x=>JSON.stringify(x);
const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
const BAR=new Set(['back-squat','bench','trap-deadlift','front-squat','deadlift','overhead-press','push-press']);
const startKg=id=>id==='back-squat'?60:id==='bench'?50:id==='trap-deadlift'?80:20,stepKg=id=>BAR.has(id)?2.5:2;
const advise=(L,ledger,id,date,b,o)=>L.adaptiveProgressionAdvice?L.adaptiveProgressionAdvice(ledger,id,date,b,o):{suggestion:L.adaptiveProgression(ledger,id,date,b,o)};
// One whole workout through a build's own record functions. `tally` counts the advice that build gave.
function train(L,ledger,date,state,tally){
 const day=L.adaptiveDay(ledger,date);if(!day.session)return ledger;const s=day.session;
 ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});const rec=ledger.sessions[s.id];
 for(const b of rec.dose.blocks){
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
  if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
  if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
  const st=state[b.id]??={kg:startKg(b.id),reps:b.reps[0]};let kg=st.kg,reps=Math.max(b.reps[0],Math.min(b.reps[1],st.reps));
  if(s.phase!=='recovery'&&b.progression==='double-progression'){
   const tip=advise(L,ledger,b.id,date,b,{readiness:'G',increment:stepKg(b.id)}).suggestion;tally.lifts++;
   if(tip){tally.withANumber++;tally.kinds[tip.kind]=(tally.kinds[tip.kind]||0)+1;if(tip.kg!=null)kg=tip.kg;if(tip.targetReps)reps=Math.max(b.reps[0],Math.min(b.reps[1],tip.targetReps));}
  }
  for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:b.effort.min+2,completed:true});
  st.kg=kg;st.reps=reps;
 }
 tally.workouts++;return L.completeAdaptiveSession(ledger,s.id);
}
const shown=(L,ledger,plan,from,days)=>{for(let n=0;n<days;n++){const date=add(from,n),saved=plan.weeks.flatMap(w=>w.sessions).find(x=>x.date===date)??null;assert.deepEqual(L.adaptiveDay(ledger,date).session??null,saved);}};
const bare=p=>p.weeks[0].sessions.map(s=>({day:s.day,kind:s.kind,blocks:s.blocks.map(b=>[b.id,b.sets??null,b.reps??null])}));
const tallies=()=>({workouts:0,lifts:0,withANumber:0,kinds:{}});
const R={note:'Claude, Cycle 8 final retest: two phones. Invented athletes only.',candidate:sha(NEW),cycle7:sha(OLD),profilesTried:0,swapsAccepted:0,
 step1_weekOneOnTheNewBuild:0,step2_swapSavedAsASecondProgramme:0,step3_cycle7OpensItUnchanged:0,step4_cycle7ShowsTheSavedSessions:0,step5_aWholeWeekOfWorkoutsOnCycle7:0,step6_newBuildOpensCycle7sRecordUnchanged:0,
 step7_earlierProgrammeAndWeekOneRecordsUntouched:0,step8_weekThreeOnTheNewBuild:0,step9_thirdProgrammeWithoutTheSwapIsTheAppsOwnWeek:0,step10_cycle7OpensTheThreeProgrammeRecord:0,
 markInTheProfileRefusedByCycle7:0,markInTheProfileRefusedByTheCandidate:0,
 adviceOnCycle7DuringTheSwappedWeek:tallies(),adviceOnTheNewBuildAfterComingBack:tallies(),byLengths:{},byKit:{},errors:[]};
assert.equal(R.cycle7,'90f2062660863e7717c9dcfbc84f0157febc6822');
for(const hard of triples)for(const gym of triples){
 if(!gym.some(d=>!hard.includes(d)&&hard.includes(prev(d))&&!hard.includes(next(d)))||!gym.some(d=>hard.includes(prev(d))&&hard.includes(next(d))))continue;
 for(const [kit,equipment] of Object.entries(KITS))for(const len of LENGTHS)for(const priority of ['balanced','strength','power'])for(const experience of ['some','experienced']){
  const minutes=Array.isArray(len)?Object.fromEntries(gym.map((d,i)=>[d,len[i]])):len;
  const raw={id:'athlete-local',version:1,start:S,age:30,physiqueFocus:[],days:gym,minutes,priority,experience,equipment,combat:Object.fromEntries(hard.map(d=>[d,'hard'])),combatMinutes:Object.fromEntries(hard.map(d=>[d,90]))};
  R.profilesTried++;let own,choice;try{own=core.createAdaptivePrescription(raw);choice=offer.liftAfterHardDayOffer(raw,own);}catch{continue;}
  if(!choice)continue;R.swapsAccepted++;const key=Array.isArray(len)?len.join('/'):String(len);R.byLengths[key]=(R.byLengths[key]||0)+1;R.byKit[kit]=(R.byKit[kit]||0)+1;
  let at='';
  try{
   // 1. Week one on the new build, on the app's own week.
   at='step 1';let l=nL.appendAdaptivePlan(nL.emptyAdaptiveLedger(),raw,{today:S,confirmed:true});const state={},t0=tallies();
   assert.equal('liftAfterHardDay' in l.plans[0],false);
   for(let n=0;n<7;n++)l=train(nL,l,add(S,n),state,t0);R.step1_weekOneOnTheNewBuild++;
   // 2. The athlete accepts the swap from next week: a second programme.
   at='step 2';l=nL.appendAdaptivePlan(l,{...raw,version:2,start:add(S,7),liftAfterHardDay:true},{today:add(S,6),confirmed:true});
   assert.equal(l.plans[1].liftAfterHardDay,true);assert.deepEqual(l.plans[1].profile,l.plans[0].profile);assert.equal('liftAfterHardDay' in l.plans[1].profile,false);
   const A=text({schema:1,revision:1,ledger:l});assert.equal(text(nB.validateAdaptiveBackup(JSON.parse(A))),A);R.step2_swapSavedAsASecondProgramme++;
   // 3-4. The Cycle 7 phone opens it and shows the saved sessions, old week and swapped week.
   at='step 3';const oA=oB.validateAdaptiveBackup(JSON.parse(A));assert.equal(text(oA),A);R.step3_cycle7OpensItUnchanged++;
   at='step 4';shown(oL,oA.ledger,l.plans[0],S,7);shown(oL,oA.ledger,l.plans[1],add(S,7),77);R.step4_cycle7ShowsTheSavedSessions++;
   // 5. A whole week of workouts on Cycle 7, on the swapped week.
   at='step 5';let o=oA.ledger;for(let n=7;n<14;n++)o=train(oL,o,add(S,n),state,R.adviceOnCycle7DuringTheSwappedWeek);
   const B=text({schema:1,revision:2,ledger:o});assert.equal(text(oB.validateAdaptiveBackup(JSON.parse(B))),B);R.step5_aWholeWeekOfWorkoutsOnCycle7++;
   // 6-7. Back on the new build: the record is what Cycle 7 saved, and nothing earlier has changed.
   at='step 6';const back=nB.validateAdaptiveBackup(JSON.parse(B));assert.equal(text(back),B);assert.equal(back.ledger.plans[1].liftAfterHardDay,true);R.step6_newBuildOpensCycle7sRecordUnchanged++;
   at='step 7';assert.equal(text(back.ledger.plans[0]),text(l.plans[0]));assert.equal(text(back.ledger.plans[1]),text(l.plans[1]));
   for(const [id,rec] of Object.entries(l.sessions))assert.equal(text(back.ledger.sessions[id]),text(rec));
   shown(nL,back.ledger,l.plans[1],add(S,7),77);R.step7_earlierProgrammeAndWeekOneRecordsUntouched++;
   // 8. Week three on the new build, with the new build's advice reading Cycle 7's records.
   at='step 8';let m=back.ledger;for(let n=14;n<21;n++)m=train(nL,m,add(S,n),state,R.adviceOnTheNewBuildAfterComingBack);R.step8_weekThreeOnTheNewBuild++;
   // 9. The athlete goes back to the app's own week: a third programme, with no mark, and the same week as the first.
   at='step 9';m=nL.appendAdaptivePlan(m,{...raw,version:3,start:add(S,21)},{today:add(S,20),confirmed:true});
   assert.equal('liftAfterHardDay' in m.plans[2],false);assert.deepEqual(m.plans[2].profile,m.plans[0].profile);assert.deepEqual(bare(m.plans[2]),bare(m.plans[0]));
   assert.notDeepEqual(bare(m.plans[1]),bare(m.plans[0]));assert.equal(text(m.plans[0]),text(l.plans[0]));assert.equal(text(m.plans[1]),text(l.plans[1]));R.step9_thirdProgrammeWithoutTheSwapIsTheAppsOwnWeek++;
   // 10. Cycle 7 opens the three-programme record and shows the third programme's sessions.
   at='step 10';const C=text({schema:1,revision:3,ledger:m});const oC=oB.validateAdaptiveBackup(JSON.parse(C));assert.equal(text(oC),C);shown(oL,oC.ledger,m.plans[2],add(S,21),14);R.step10_cycle7OpensTheThreeProgrammeRecord++;
   // The superseded placement (mark inside the profile) must be refused, by both builds.
   at='negative';const wrong=JSON.parse(A);wrong.ledger.plans[1].profile.liftAfterHardDay=true;delete wrong.ledger.plans[1].liftAfterHardDay;
   try{oB.validateAdaptiveBackup(json(wrong));}catch{R.markInTheProfileRefusedByCycle7++;}
   try{nB.validateAdaptiveBackup(json(wrong));}catch{R.markInTheProfileRefusedByTheCandidate++;}
  }catch(e){R.errors.push({at,hard,gym,kit,minutes,priority,experience,reason:String(e.message).slice(0,240)});}
 }
}
console.log(JSON.stringify({...R,errors:R.errors.length,firstErrors:R.errors.slice(0,3)},null,1));if(out)writeFileSync(out,JSON.stringify(R,null,1)+'\n');
if(!R.swapsAccepted||R.errors.length)process.exitCode=1;
