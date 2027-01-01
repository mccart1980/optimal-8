// Claude, 1 January 2027 (owner's instruction of 22:10). Compare-only. Invented athletes.
// Can an OLDER build of the app open, use, save, export and restore records that hold a stand-in day, and does this
// build then read that day back exactly? Each older checkout's REAL code is run: its record store, its checker, its
// workout functions and its weight advice.
//   node scripts/audit-stand-in-rollback-proof.mjs <older checkout> [<another> ...] [--first-form=<checkout that saved the first form>]
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const args=process.argv.slice(2),firstArg=args.find(a=>a.startsWith('--first-form=')),olds=args.filter(a=>!a.startsWith('--')).map(x=>resolve(x));
if(!olds.length)throw Error('Pass at least one older checkout.');
const repo=resolve(new URL('..',import.meta.url).pathname);
const mod=(r,n)=>import(pathToFileURL(r+'/src/'+n)),sha=r=>execFileSync('git',['-C',r,'rev-parse','--short=7','HEAD'],{encoding:'utf8'}).trim();
const SWITCH='sparring-day-strength';   // the athlete's own switch: strength on a hard sparring day
const load=async r=>({root:r,sha:sha(r),knowsTheSwitch:((await mod(r,'adaptive-catalog.js')).preferenceIds||[]).includes(SWITCH),L:await mod(r,'adaptive-ledger.js'),B:await mod(r,'adaptive-backup-schema.js'),St:await mod(r,'adaptive-storage.js')});
const N={...await load(repo),R:await mod(repo,'adaptive-records.js'),K:await mod(repo,'adaptive-kit-swap.js'),X:await mod(repo,'adaptive-stand-in-store.js')};
const O=[];for(const o of olds)O.push(await load(o));
const F=firstArg?await load(resolve(firstArg.slice(13))):null;
const KEY=N.B.ADAPTIVE_ATHLETE_KEY;
const canon=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
// a storage that behaves like the phone's: one value per key, replaced only if it is still what the writer read
const phone=(first=null)=>{const m=new Map(first===null?[]:[[KEY,first]]);let fail=null;return {async get(k){return m.has(k)?{key:k,value:m.get(k)}:null;},
 async compareAndSet(k,expected,value){if(fail==='before')throw Error('closed before the write');if((m.has(k)?m.get(k):null)!==expected)throw Error('Saved records changed.');m.set(k,value);if(fail==='after')throw Error('closed after the write');},
 text:()=>m.get(KEY)??null,failing:x=>{fail=x;}};};
const kit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const start='2026-12-28',profiles=[];
for(const priority of ['balanced','strength','power','engine','physique'])for(const minutes of [30,45,60,90])for(const [days,combat,experience,equipment] of [[['mon','wed','fri'],{},'experienced',kit],[['tue','thu'],{mon:'hard',wed:'hard',fri:'moderate'},'experienced',kit],[['mon','thu','sat'],{},'new',['dumbbells','bench-adjustable']],[['mon','wed','fri','sat'],{tue:'hard'},'some',['dumbbells','bench-adjustable','barbell','rack']]])profiles.push({priority,minutes,days,combat,experience,equipment});
// the same athletes with a hard sparring day on a gym day, once without the switch and once with it
for(const priority of ['balanced','strength','physique'])for(const minutes of [45,60,90])for(const [days,combat] of [[['mon','thu'],{tue:'hard',thu:'hard'}],[['tue','thu'],{tue:'hard'}],[['tue','sat'],{tue:'hard',thu:'hard'}]])for(const on of [false,true])profiles.push({days,minutes,priority,experience:'some',combat,equipment:on?[...kit,SWITCH]:kit,switch:on});
// every function takes the build whose code does the work
const logBlock=(M,l,id,b,kg)=>{
 if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=M.L.logAdaptiveInterval(l,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});return l;}
 if(b.sets){for(let i=0;i<b.sets;i++)l=M.L.logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:b.unloaded||b.kind==='core'?null:kg,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});return l;}
 return M.L.logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});};
const begin=(M,l,date)=>M.L.beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});
const fill=(M,l,id,kg=40)=>{for(const b of l.sessions[id].dose.blocks)if(!Object.values(l.sessions[id].sets).some(s=>s.exerciseId===b.id)&&!l.sessions[id].blocks[b.id])l=logBlock(M,l,id,b,kg);return l;};
const train=(M,l,s)=>M.L.completeAdaptiveSession(fill(M,begin(M,l,s.date),s.id),s.id);
const save=async(M,p,l)=>{const store=M.St.createAdaptiveAthleteStore(p);return store.save(l,await store.read());};
const read=(M,p)=>M.St.createAdaptiveAthleteStore(p).read();

const R={candidate:N.sha,invented:{profiles:profiles.length,plansBuilt:0,standInDays:0,ofWhichWithTheSparringDaySwitchOn:0,ofWhichOnTheSparringDayItself:0,plansTheSwitchChanged:0},
 thisBuild:{savedInTheSavedForm:0,readsItsOwnSaveBackExactly:0,closedBeforeTheWrite_bytesUnchanged:0,closedAfterTheWrite_opensAsTheSameRecords:0,aDayThatCannotBeConverted_saveRefusedWithAReason_bytesUnchanged:0,thenTheAthleteCarriesOnWithoutTheStandIn:0,anotherVersionsNote_keptAsItIsAndSaidToBeThere:0},older:{},firstForm:null,anythingLost:0,firstProblem:null};
const problem=(where,e)=>{R.anythingLost++;R.firstProblem??=where+': '+String(e?.message??e).slice(0,160);};
for(const o of O)R.older[o.sha]={finishedDay:{opens:0,refuses:0,opensByteForByte:0,weightAdviceRunsForTheNextSession:0,trainsTheNextSessionAndSaves:0,noteStillThereAfterItsSave:0,exportAcceptedAndRestored:0,thenThisBuildShowsTheStandInDayExactlyAsBefore:0,thenThisBuildsRecordsEqualNeverHavingLeft:0,thenThisBuildSavesAgainAndTheDayIsSavedTheSame:0},
 openDayThenTheOlderBuildLogsThePlannedExercise:{cases:0,olderBuildFinishesAndSaves:0,thisBuildReadsTheDayAsTheOlderBuildLeftIt:0,standInSetsStillKeptInTheNote:0,stillKeptAfterThisBuildSavesAgain:0,theKeptSetsAreShownOnTheirOwn:0,theWeightAdviceIsTheSameWithAndWithoutTheNote:0},
 knowsTheSparringDaySwitch:o.knowsTheSwitch,plansNotTriedBecauseThisOlderBuildDoesNotKnowTheSwitch:0};
if(F)R.firstForm={savedBy:F.sha,records:0,thisBuildOpensThem:0,readingWritesNothing:0,closedBeforeTheWrite_savedCopyUntouchedAndOpens:0,closedAfterTheWrite_newCopyOpensAsTheSameRecords:0,nextOrdinarySaveWritesTheSavedForm:0,olderBuildsThenOpenIt:Object.fromEntries(O.map(o=>[o.sha,0]))};

let prior=null;
for(const [n,p] of profiles.entries()){
 let base;try{base=N.L.appendAdaptivePlan(N.L.emptyAdaptiveLedger(),{id:'rollback'+n,version:1,start,age:30,...(({switch:on,...rest})=>rest)(p),combatMinutes:Object.fromEntries(Object.keys(p.combat).map(d=>[d,90]))},{today:start,confirmed:true});}catch{continue;}
 R.invented.plansBuilt++;if(p.switch&&prior&&JSON.stringify(base.plans[0].weeks.map(w=>w.sessions.map(s=>s.blocks)))!==prior)R.invented.plansTheSwitchChanged++;prior=JSON.stringify(base.plans[0].weeks.map(w=>w.sessions.map(s=>s.blocks)));const plan=base.plans[0],all=plan.weeks.flatMap(w=>w.sessions);
 for(const [k,day] of plan.weeks[0].sessions.entries()){
  const from=day.blocks.find(b=>N.K.kitSwapFor(plan,day.date,b.id,30));if(!from)continue;
  R.invented.standInDays++;if(p.switch){R.invented.ofWhichWithTheSparringDaySwitchOn++;if(p.combat[day.day]==='hard')R.invented.ofWhichOnTheSparringDayItself++;}const to=N.K.kitSwapFor(plan,day.date,from.id,30),next=all[all.indexOf(day)+1],after=all[all.indexOf(day)+2];
  const before=plan.weeks[0].sessions.slice(0,k).reduce((l,s)=>train(N,l,s),base);
  const open=N.R.swapAdaptiveBlockToday(begin(N,before,day.date),day.id,from.id,to);
  const done=N.L.completeAdaptiveSession(fill(N,open,day.id),day.id);
  // this build saves; its own read gives back exactly what it had
  const p1=phone();try{await save(N,p1,done);}catch(e){problem('this build saving',e);continue;}
  const t1=p1.text(),saved1=JSON.parse(t1).ledger.sessions[day.id];
  if(saved1.standIn&&!saved1.swaps)R.thisBuild.savedInTheSavedForm++;
  if(canon((await read(N,p1)).ledger)===canon(done))R.thisBuild.readsItsOwnSaveBackExactly++;else problem('this build reading its own save','not the same');
  const neverLeft=train(N,done,next);
  // this build alone: the app closed before and after a write, a day that cannot be converted, another version's note
  {const B=R.thisBuild;
   const a=phone(t1),ga=await read(N,a);a.failing('before');await N.St.createAdaptiveAthleteStore(a).save(neverLeft,ga).then(()=>problem('closed before','did not fail'),()=>{});a.failing(null);
   if(a.text()===t1&&canon((await read(N,a)).ledger)===canon(done))B.closedBeforeTheWrite_bytesUnchanged++;else problem('this build','closed before the write');
   const b=phone(t1),gb=await read(N,b);b.failing('after');await N.St.createAdaptiveAthleteStore(b).save(neverLeft,gb).catch(()=>{});b.failing(null);
   if(canon((await read(N,b)).ledger)===canon(neverLeft))B.closedAfterTheWrite_opensAsTheSameRecords++;else problem('this build','closed after the write');
   const first=phone();await save(N,first,before);const tb=first.text(),c=phone(tb),gc=await read(N,c);
   const stuck={...done,sessions:{...done.sessions,[day.id]:{...done.sessions[day.id],standIn:{v:2,kept:'from another version'}}}};
   const e=await N.St.createAdaptiveAthleteStore(c).save(stuck,gc).then(()=>null,x=>x);
   if(e?.code==='stand-in-not-saved'&&c.text()===tb)B.aDayThatCannotBeConverted_saveRefusedWithAReason_bytesUnchanged++;else problem('this build','a day that cannot be converted was not refused');
   await N.St.createAdaptiveAthleteStore(c).save(train(N,before,day),await read(N,c));if(canon((await read(N,c)).ledger)===canon(train(N,before,day)))B.thenTheAthleteCarriesOnWithoutTheStandIn++;else problem('this build','could not carry on');
   const other=JSON.parse(t1);other.ledger.sessions[day.id].standIn={v:2,something:{new:true}};const d=phone(JSON.stringify(other)),gd=await read(N,d),more=train(N,gd.ledger,next);await N.St.createAdaptiveAthleteStore(d).save(more,gd);
   if(canon(JSON.parse(d.text()).ledger.sessions[day.id])===canon(other.ledger.sessions[day.id])&&N.X.standInKept(gd.ledger.sessions[day.id])?.kind==='another-version')B.anotherVersionsNote_keptAsItIsAndSaidToBeThere++;else problem('this build','another version’s note');}
  for(const o of O){const T=R.older[o.sha].finishedDay;
   if(p.switch&&!o.knowsTheSwitch){R.older[o.sha].plansNotTriedBecauseThisOlderBuildDoesNotKnowTheSwitch++;continue;}
   try{
    const p2=phone(t1);let g;try{g=await read(o,p2);T.opens++;}catch(e){T.refuses++;problem(o.sha+' opening',e);continue;}
    if(JSON.stringify(g.ledger)===JSON.stringify(JSON.parse(t1).ledger))T.opensByteForByte++;
    for(const b of next.blocks.filter(b=>b.sets))o.L.adaptiveProgressionAdvice(g.ledger,b.id,next.date,b,{readiness:'G',increment:2.5});
    T.weightAdviceRunsForTheNextSession++;
    const oNext=train(o,g.ledger,next);await o.St.createAdaptiveAthleteStore(p2).save(oNext,g);T.trainsTheNextSessionAndSaves++;
    const t2=p2.text();if(canon(JSON.parse(t2).ledger.sessions[day.id])===canon(saved1))T.noteStillThereAfterItsSave++;else problem(o.sha+' keeping the note','changed');
    // export, then restore onto a clean phone: the older build checks the entry and writes it back as it is
    const exported=JSON.parse(JSON.stringify({adaptiveLedger:JSON.parse(t2)}));o.B.validateAdaptiveBackup(exported.adaptiveLedger);
    const p3=phone(JSON.stringify(exported.adaptiveLedger));await read(o,p3);T.exportAcceptedAndRestored++;
    // forward again to this build
    const back=await read(N,p3);
    if(canon(back.ledger.sessions[day.id])===canon(done.sessions[day.id]))T.thenThisBuildShowsTheStandInDayExactlyAsBefore++;else problem(o.sha+' then this build','the stand-in day is not as it was');
    if(canon(back.ledger)===canon(neverLeft))T.thenThisBuildsRecordsEqualNeverHavingLeft++;
    if(after){const more=train(N,back.ledger,after);await N.St.createAdaptiveAthleteStore(p3).save(more,back);if(canon(JSON.parse(p3.text()).ledger.sessions[day.id])===canon(saved1))T.thenThisBuildSavesAgainAndTheDayIsSavedTheSame++;else problem(o.sha+' then this build saving','the day is saved differently');}
    else T.thenThisBuildSavesAgainAndTheDayIsSavedTheSame++;
   }catch(e){problem(o.sha+' finished day',e);}
   // the open day: the older build shows the planned exercise, the athlete does it there, and finishes
   const C=R.older[o.sha].openDayThenTheOlderBuildLogsThePlannedExercise;C.cases++;
   try{
    const oneSet=N.L.logAdaptiveSet(open,day.id,{exerciseId:to.id,index:0,kg:20,reps:to.reps[1],rir:to.effort.min+1,seconds:null,distanceM:null,completed:true});
    const p4=phone();await save(N,p4,oneSet);const note=JSON.parse(p4.text()).ledger.sessions[day.id].standIn;
    const g=await read(o,p4),finished=o.L.completeAdaptiveSession(fill(o,g.ledger,day.id),day.id);await o.St.createAdaptiveAthleteStore(p4).save(finished,g);C.olderBuildFinishesAndSaves++;
    const back=await read(N,p4),r=back.ledger.sessions[day.id];
    if(r.status==='completed'&&r.swaps===undefined&&Object.values(r.sets).filter(s=>s.exerciseId===from.id).length===from.sets)C.thisBuildReadsTheDayAsTheOlderBuildLeftIt++;else problem(o.sha+' open day','not read as the older build left it');
    if(canon(r.standIn)===canon(note)&&Object.keys(note.swaps[0].sets).length===1)C.standInSetsStillKeptInTheNote++;else problem(o.sha+' open day','the note was lost');
    const shown=N.X.standInKept(r);if(shown?.kind==='apart'&&!shown.unread&&shown.items.length===1&&shown.items[0].to===to.id&&shown.items[0].sets.length===1&&shown.items[0].sets[0].weight===20)C.theKeptSetsAreShownOnTheirOwn++;else problem(o.sha+' open day','the kept sets are not shown');
    {const {standIn,...bare}=r;void standIn;const without={...back.ledger,sessions:{...back.ledger.sessions,[day.id]:bare}};if(next.blocks.filter(b=>b.sets).every(b=>canon(N.L.adaptiveProgressionAdvice(back.ledger,b.id,next.date,b,{readiness:'G',increment:2.5}))===canon(N.L.adaptiveProgressionAdvice(without,b.id,next.date,b,{readiness:'G',increment:2.5}))))C.theWeightAdviceIsTheSameWithAndWithoutTheNote++;else problem(o.sha+' open day','the note changed the advice');}
    const more=train(N,back.ledger,next);await N.St.createAdaptiveAthleteStore(p4).save(more,back);
    if(canon(JSON.parse(p4.text()).ledger.sessions[day.id].standIn)===canon(note))C.stillKeptAfterThisBuildSavesAgain++;else problem(o.sha+' open day','the note was lost on the next save');
   }catch(e){problem(o.sha+' open day',e);}
  }
  // the first form, written by the real build that had no saved form
  if(F){const Q=R.firstForm;try{
   const p5=phone();await save(F,p5,done);const t=p5.text();Q.records++;
   const got=await read(N,p5);if(canon(got.ledger)===canon(done))Q.thisBuildOpensThem++;else problem('first form','not read as it was');
   if(p5.text()===t)Q.readingWritesNothing++;
   const store=N.St.createAdaptiveAthleteStore(p5),change=train(N,got.ledger,next);
   p5.failing('before');await store.save(change,got).then(()=>problem('first form','a failed write did not fail'),()=>{});p5.failing(null);
   if(p5.text()===t&&canon((await read(N,p5)).ledger)===canon(done))Q.closedBeforeTheWrite_savedCopyUntouchedAndOpens++;else problem('first form','closed before the write');
   const p6=phone(t),g6=await read(N,p6);p6.failing('after');await N.St.createAdaptiveAthleteStore(p6).save(change,g6).catch(()=>{});p6.failing(null);
   if(canon((await read(N,p6)).ledger)===canon(change))Q.closedAfterTheWrite_newCopyOpensAsTheSameRecords++;else problem('first form','closed after the write');
   await store.save(change,await read(N,p5));const now=JSON.parse(p5.text()).ledger.sessions[day.id];
   if(now.standIn&&!now.swaps&&canon((await read(N,p5)).ledger)===canon(change))Q.nextOrdinarySaveWritesTheSavedForm++;else problem('first form','the next save');
   for(const o of O){if(p.switch&&!o.knowsTheSwitch)continue;try{await read(o,phone(p5.text()));Q.olderBuildsThenOpenIt[o.sha]++;}catch(e){problem(o.sha+' opening after the move',e);}}
  }catch(e){problem('first form',e);}}
 }
}
console.log(JSON.stringify(R,null,1));
if(R.anythingLost)process.exitCode=1;
