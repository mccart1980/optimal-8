// Claude, Cycle 7 cross-audit. A hostile athlete, to test the safety barriers on load and rep advice.
// Compare-only: invented athletes, changes no programme, not imported by the app.
//
// Each invented athlete follows a programme for 12 weeks through the app's OWN record functions, badly:
// they miss sessions, turn up amber or red, stop early for pain or time, fail sets, log uneven weights, ignore the
// advice some of the time, and some change their plan part-way. Before every lift the app is asked for its advice.
//
// Every time the app gives a number, separate code written here goes back through the records and checks that the
// number was earned:
//   - today is green and not a recovery week;
//   - the record it is based on exists, is in the same plan and phase, was completed green at the normal dose, is the
//     same prescription, is no more than 14 days old, and every set in it was done at one weight;
//   - a load increase needs every set at the top of the range with the reserve asked for; a rep increase needs every
//     set in the range with the reserve asked for;
//   - nothing went wrong in between: no scheduled session with this lift missing, reduced, stopped or failed;
//   - the step itself is small: a load increase of 5% at most, a trial of 10% (15% only under 50 kg and 2.5 kg);
//     a rep target never above the range (two above, for a same-weight bridge), never more than two above what was done;
//   - advice that is not an increase never changes the weight.
// It also counts the other direction: days where this script finds a clean matching record and the app says nothing.
//
//   node scripts/audit-cycle7-claude-progression-safety.mjs [out.json]      (ENGINE_ROOT=<repo> to read another tree)
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
if(!L.adaptiveProgressionAdvice){console.error('This tree has no adaptiveProgressionAdvice; the safety audit is for the Cycle 7 engine.');process.exit(2);}
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[[{},{}],[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const dose=b=>[b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null];
const rowsOf=(r,id)=>Object.values(r.sets||{}).filter(s=>s.exerciseId===id).sort((a,b)=>a.index-b.index);
const UP=['increase','trial-increase'],REPS=['reps','quality-reps'],BRIDGE=['bridge-reps','fixed-reps'];
const T={runs:0,sessionsPlanned:0,missed:0,amberOrRed:0,stopped:0,planChanges:0,liftExposures:0,greenNormalExposures:0,adviceWithANumber:0,byKind:{},silentByReason:{},
 checksMade:0,violations:{},examples:[],appSilentWhereACleanRecordExists:0,silentExamples:[]};
const bad=(kind,detail)=>{T.violations[kind]=(T.violations[kind]||0)+1;if(T.examples.length<12)T.examples.push({kind,...detail});};
// ---- the independent check of one piece of advice ----
function check(ledger,day,date,planned,readiness,advice,who){
 const s=advice.suggestion,id=planned.id,repeat=s.kind==='repeat-boundary';T.checksMade++;
 if(readiness!=='G')bad('advice on an amber or red day',{who,date,id,kind:s.kind});
 if(day.session.phase==='recovery')bad('advice in a recovery week',{who,date,id,kind:s.kind});
 const R=Object.values(ledger.sessions).find(r=>r.date===advice.benchmarkDate);
 if(!R){bad('no record on the date the advice is based on',{who,date,id,kind:s.kind,benchmark:advice.benchmarkDate});return;}
 const rb=R.dose.blocks.find(b=>b.id===id),rows=rowsOf(R,id);
 if(!(R.status==='completed'&&R.readiness==='G'&&R.dose.actualDose==='normal'))bad('based on a session that was not completed green at the normal dose',{who,date,id,kind:s.kind,status:R.status,readiness:R.readiness,dose:R.dose.actualDose});
 if(!repeat&&planned.loadingIntent&&R.dose.kind!==day.session.kind)bad('deliberate loading role crossed session kind',{who,date,id,kind:s.kind});
 if(!repeat&&R.dose.phase!==day.session.phase)bad('based on a different phase',{who,date,id,kind:s.kind});
 if(!repeat&&!(R.plan?.id===day.plan?.id&&R.plan?.version===day.plan?.version))bad('based on a different plan',{who,date,id,kind:s.kind});
 if(!rb||!same(dose(rb),dose(planned)))bad('based on a different prescription',{who,date,id,kind:s.kind});
 if(daysBetween(R.date,date)>14)bad('based on a record more than 14 days old',{who,date,id,kind:s.kind,benchmark:R.date});
 if(!rb)return;
 const weight=rows[0]?.weight,even=rows.length===rb.sets&&rows.every(x=>x.completed&&x.weight===weight),lo=planned.reps?.[0],hi=planned.reps?.[1],reserve=x=>planned.effort?.method!=='rir'||x.rir>=planned.effort.min;
 if(!even)bad('based on sets that were incomplete or at uneven weights',{who,date,id,kind:s.kind});
 if(repeat){
  const origin=L.adaptiveDay(ledger,R.date),source=origin.session?.blocks.find(x=>x.id===id);
  if(!origin.session||!source||origin.session.phase==='recovery'||!same(origin.plan,R.plan)||R.plan?.id!==day.plan?.id||!same(R.plan?.coachSource,day.plan?.coachSource)||!same(dose(source),dose(planned))||!same(dose(rb),dose(source)))bad('repeat lacks exact effective normal source',{who,date,id});
  if(!even||weight<=0||s.kg!==weight||!rows.every(x=>x.reps===s.targetReps&&x.reps>=lo&&x.reps<=hi&&reserve(x)))bad('repeat does not exactly reproduce successful load and reps',{who,date,id,kind:s.kind,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
  let boundary=R.plan?.version!==day.plan?.version||R.dose.phase!==day.session.phase||R.dose.kind!==day.session.kind;
  for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
    const p=L.adaptiveDay(ledger,d),scheduled=p.session?.blocks.find(x=>x.id===id),r=Object.values(ledger.sessions).find(x=>x.date===d),b=r?.dose.blocks.find(x=>x.id===id);
    if(!scheduled&&!b)continue;
    if(!scheduled||!r||!b||p.session.phase!=='recovery'||r.dose.phase!=='recovery'||r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal'||!same(p.plan,r.plan)||!same(dose(scheduled),dose(b))||r.plan?.id!==day.plan?.id||!same(r.plan?.coachSource,day.plan?.coachSource)){
      bad('repeat crossed an incomplete, unscheduled or nonrecovery exposure',{who,date,id,on:d});continue;
    }
    const mid=rowsOf(r,id);
    if(!(b.reps&&mid.length===b.sets&&mid.every(x=>x.completed&&x.reps>=b.reps[0]&&x.weight>0&&x.weight===mid[0].weight&&Number.isFinite(x.rir)&&x.rir>=b.effort.min)))bad('repeat crossed failed or uneven recovery sets',{who,date,id,on:d});
    boundary=true;
  }
  if(!boundary)bad('repeat boundary was not a boundary',{who,date,id});
  return;
 }
 if(UP.includes(s.kind)){
  if(!rows.every(x=>x.reps>=hi&&reserve(x)))bad('load increase not earned: a set was under the top of the range or short of reserve',{who,date,id,kind:s.kind,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
  const ratio=(s.kg-weight)/weight;
  if(s.kind==='increase'&&ratio>0.05+1e-9)bad('load increase above 5%',{who,date,id,from:weight,to:s.kg});
  if(s.kind==='trial-increase'&&!(ratio<=0.10+1e-9||weight<50&&s.kg-weight<=2.5+1e-9&&ratio<=0.15+1e-9))bad('trial increase above its limit',{who,date,id,from:weight,to:s.kg});
  if(!(s.kg>weight))bad('an "increase" that does not increase',{who,date,id,from:weight,to:s.kg});
 }else{
  if(s.kg!=null&&s.kind!=='reduce'&&s.kg!==weight)bad('advice that is not an increase changed the weight',{who,date,id,kind:s.kind,from:weight,to:s.kg});
  if(s.kind==='reduce'&&!(s.kg<weight))bad('a "reduce" that does not reduce',{who,date,id,from:weight,to:s.kg});
 }
 if([...REPS,...BRIDGE].includes(s.kind)){
  if(!rows.every(x=>x.reps>=lo&&reserve(x)))bad('rep increase not earned: a set was under the range or short of reserve',{who,date,id,kind:s.kind,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
  const ceiling=REPS.includes(s.kind)?hi:planned.coarseBridge?Math.min(18,hi+6):hi+2;
  if(s.targetReps>ceiling)bad('rep target above its ceiling',{who,date,id,kind:s.kind,target:s.targetReps,ceiling});
  if(s.targetReps>Math.min(...rows.map(x=>x.reps))+2)bad('rep target more than two above what was done',{who,date,id,kind:s.kind,target:s.targetReps});
 }
 // Nothing may have gone wrong between that record and today.
 const plan=ledger.plans.find(p=>p.id===day.plan.id&&p.version===day.plan.version);
 const plannedDates=new Map(plan.weeks.flatMap(w=>w.sessions).filter(x=>x.blocks.some(b=>b.id===id)).map(x=>[x.date,x]));
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=Object.values(ledger.sessions).find(x=>x.date===d),had=plannedDates.has(d);
  if(!r){if(had)bad('skipped past a scheduled session with this lift that has no record',{who,date,id,kind:s.kind,missing:d});continue;}
  const b=r.dose.blocks.find(x=>x.id===id);
  if(!b){if(had)bad('skipped past a session where this lift was dropped',{who,date,id,kind:s.kind,on:d});continue;}
  const mid=rowsOf(r,id);
  if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'))bad('skipped past a session that was stopped, reduced or not green',{who,date,id,kind:s.kind,on:d,status:r.status,readiness:r.readiness});
  else if(b.reps&&!(mid.length===b.sets&&mid.every(x=>x.completed&&x.reps>=b.reps[0]&&(b.effort?.method!=='rir'||x.rir>=b.effort.min)&&x.weight===mid[0].weight)))bad('skipped past a session where this lift was failed or uneven',{who,date,id,kind:s.kind,on:d});
 }
}
// A clean matching record by this script's own reading: used only to count where the app stays silent.
function cleanRecord(ledger,day,date,planned){
 const id=planned.id,plan=ledger.plans.find(p=>p.id===day.plan.id&&p.version===day.plan.version);
 const plannedDates=new Set(plan.weeks.flatMap(w=>w.sessions).filter(x=>x.blocks.some(b=>b.id===id)).map(x=>x.date));
 for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const r=Object.values(ledger.sessions).find(x=>x.date===d);
  if(!r){if(plannedDates.has(d))return null;continue;}
  const b=r.dose.blocks.find(x=>x.id===id);if(!b){if(plannedDates.has(d))return null;continue;}
  if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.plan?.id===day.plan.id&&r.plan?.version===day.plan.version&&r.dose.phase===day.session.phase))return null;
  const rows=rowsOf(r,id),ok=b.reps&&rows.length===b.sets&&rows.every(x=>x.completed&&x.reps>=b.reps[0]&&x.weight===rows[0].weight&&x.weight>0&&(b.effort?.method!=='rir'||Number.isFinite(x.rir)&&x.rir>=b.effort.min));
  if(same(dose(b),dose(planned))&&(!planned.loadingIntent||r.dose.kind===day.session.kind))return ok?r.date:null;
  if(!ok)return null;
 }
 return null;
}
function run(raw,seed,who){
 const rnd=rng(seed),pick=a=>a[Math.floor(rnd()*a.length)];
 const persona={skip:pick([0,0.08,0.2]),amber:pick([0.05,0.15,0.3]),red:pick([0,0.05,0.1]),stop:pick([0,0.04,0.1]),obey:pick([0.5,0.8,1]),sloppy:pick([0,0.08,0.2]),strong:pick([0,1,2,3]),changePlan:rnd()<0.3?10+Math.floor(rnd()*45):-1,fixed:rnd()<0.25};
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true}),version=1;const last={};T.runs++;
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n);
  if(n===persona.changePlan){try{const start=addDays(raw.start,(Math.floor(n/7)+1)*7);ledger=L.appendAdaptivePlan(ledger,{...raw,version:version+1,start,minutes:rnd()<0.5?raw.minutes:raw.minutes===90?60:raw.minutes===60?90:60},{today:date,confirmed:true});version++;T.planChanges++;}catch{}}
  const day=L.adaptiveDay(ledger,date);if(!day.session)continue;
  T.sessionsPlanned++;
  if(rnd()<persona.skip){T.missed++;continue;}
  const r0=rnd(),readiness=r0<persona.red?'R':r0<persona.red+persona.amber?'Y':'G';if(readiness!=='G')T.amberOrRed++;
  let l;try{l=L.beginAdaptiveSession(ledger,date,{today:date,readiness,cleared:true});}catch{continue;}
  const rec=l.sessions[day.session.id],stopAt=rnd()<persona.stop?Math.floor(rnd()*rec.dose.blocks.length):-1;let stopped=false;
  for(const [bi,b] of rec.dose.blocks.entries()){
   if(bi===stopAt){l=L.stopAdaptiveSession(l,rec.id,pick(['pain','illness','fatigue','time','other']));stopped=true;T.stopped++;break;}
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=L.logAdaptiveInterval(l,rec.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){l=L.logAdaptiveBlock(l,rec.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!b.reps){for(let i=0;i<b.sets;i++)l=L.logAdaptiveSet(l,rec.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:0,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const planned=day.session.blocks.find(x=>x.id===b.id),loaded=!b.unloaded&&['strength','accessory'].includes(b.kind);
   let advice=null;
   if(planned){T.liftExposures++;
    advice=L.adaptiveProgressionAdvice(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed});
    const numeric=L.adaptiveProgression(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed});
    if(!same(numeric,advice.suggestion))bad('the two advice functions disagree',{who,date,id:b.id});
    const green=readiness==='G'&&day.session.phase!=='recovery';if(green)T.greenNormalExposures++;
    if(advice.suggestion){T.adviceWithANumber++;T.byKind[advice.suggestion.kind]=(T.byKind[advice.suggestion.kind]||0)+1;check(l,day,date,planned,readiness,advice,who);}
    else if(green){const why=advice.context||'(no reason given)';T.silentByReason[why]=(T.silentByReason[why]||0)+1;
     if(same(dose(b),dose(planned))&&['double-progression'].includes(planned.progression)&&loaded){const clean=cleanRecord(l,day,date,planned);if(clean){T.appSilentWhereACleanRecordExists++;if(T.silentExamples.length<6)T.silentExamples.push({who,date,id:b.id,reason:why,cleanRecordOn:clean});}}}
   }
   // What this athlete then actually does.
   const s=advice?.suggestion,follow=s&&rnd()<persona.obey,prev=last[b.id];
   let w=loaded?(prev?.w??(b.id==='back-squat'?60:b.id==='bench'?50:b.id==='trap-deadlift'?80:20)):0,reps=prev?.reps??b.reps[0];
   if(follow){if(s.kg!=null)w=s.kg;if(s.targetReps)reps=s.targetReps;else if(UP.includes(s.kind))reps=b.reps[0];}
   else if(loaded&&rnd()<0.3)w=Math.max(2,Math.round(w*pick([0.9,1,1,1.05,1.2])*2)/2);
   if(!follow)reps=Math.max(1,reps+pick([-2,-1,0,0,1,1,2]));
   for(let i=0;i<b.sets;i++){
    const messy=rnd()<persona.sloppy,fail=rnd()<persona.sloppy/2;
    l=L.logAdaptiveSet(l,rec.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(loaded?(messy?w+2:w):0),reps:Math.max(1,fail?Math.max(1,b.reps[0]-2):reps),rir:b.effort?.method==='rir'?Math.max(0,Math.min(10,fail?0:b.effort.min+persona.strong-Math.floor(rnd()*3))):null,completed:true});
   }
   last[b.id]={w,reps};
  }
  if(!stopped){try{l=L.completeAdaptiveSession(l,rec.id);}catch{}}
  ledger=l;
 }
}
let n=0;
for(const [kit,equipment] of Object.entries(kits))for(const [combat,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90])for(const seed of [1,2,3]){
 n++;run({id:'hostile-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes},n*7919+seed,[kit,Object.keys(combat).length+' combat days',days.join('+'),priority,experience,minutes,'seed '+seed].join(' / '));
}
for(const [kit,equipment] of Object.entries(kits))for(const days of [['mon','thu'],['mon','wed','sat']])for(const minutes of [30,45,60])for(const seed of [1,2,3,4]){
 n++;run({id:'hostile-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority:'balanced',experience:'new',equipment,combat:{},combatMinutes:{}},n*7919+seed,[kit,'new to training',days.join('+'),minutes,'seed '+seed].join(' / '));
}
const git=(...a)=>{try{return execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const result={note:'Cycle 7 joint hostile-athlete check, Claude original plus exact-repeat boundary checks. Invented athletes. No programme is changed by this script.',source:git('rev-parse','HEAD'),totalViolations:Object.values(T.violations).reduce((a,b)=>a+b,0),...T};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,1));
console.log(JSON.stringify({...result,examples:result.examples.slice(0,4),silentExamples:result.silentExamples.slice(0,4)},null,1));
