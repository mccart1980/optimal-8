// Fixed-draw 1,344-profile ordinary model; development measurement only.
// Run with PAIRED_SEED=17..24 COMPARE_LANE=base|t3|boundary|boundary+t3|extra|t1-only|t2-only ENGINE_ROOT=<checkout>
// node scripts/audit-cycle8-expanded-paired.mjs <output.json>.
// Defaults to the candidate's actual advice. The comparison lanes are
// audit-only adapters and never imported by the app.
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
const engine=L; const LANE=process.env.COMPARE_LANE||'base'; const advise=(ledger,id,date,block,options)=>{const x=engine.adaptiveProgressionAdvice(ledger,id,date,block,options);return (LANE==='t1-only'&&x.suggestion?.kind==='repeat-calibration'||LANE==='t2-only'&&x.suggestion?.kind==='repeat-interruption')?{suggestion:null,benchmarkDate:null,context:'comparison-only-suppressed'}:LANE==='boundary'?compareBoundary(ledger,date,block,x):LANE==='boundary+t3'?compareBoundary(ledger,date,block,compareMissedRep(ledger,date,block,x)):LANE==='t3'?compareMissedRep(ledger,date,block,x):LANE==='extra'?compareExtra(ledger,date,block,options,x):x;};
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const COMBAT={'no combat':[{},{}],'one hard':[{thu:'hard'},{thu:90}],'two hard':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard + moderate':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const BAR=new Set(['back-squat','bench','trap-deadlift','front-squat','deadlift','overhead-press','push-press']);
const MAIN_LEG=new Set(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split']);
const startKg=id=>id==='back-squat'?60:id==='bench'?50:id==='trap-deadlift'?80:20,stepKg=id=>BAR.has(id)?2.5:2;
const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
const UP=['increase','trial-increase'];
const dose=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.loadingIntent??null]);
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};


const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const compareDose=b=>[b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null];
const rowsOf=(r,id)=>Object.values(r.sets||{}).filter(s=>s.exerciseId===id).sort((a,b)=>a.index-b.index);

const planOn=(ledger,date)=>ledger.plans.filter(p=>p.effective<=date).sort((a,b)=>b.effective.localeCompare(a.effective))[0]||null;
const scheduledOn=(ledger,date,id)=>{const p=planOn(ledger,date),x=p?.weeks.flatMap(w=>w.sessions.map(q=>({...q,phase:w.phase}))).find(q=>q.date===date);return x&&x.blocks.some(b=>b.id===id)?{plan:p,session:x,block:x.blocks.find(b=>b.id===id)}:null;};
const recordOn=(ledger,date)=>Object.values(ledger.sessions).find(r=>r.date===date)||null;
const cleanSets=(r,b,id)=>{const m=rowsOf(r,id);return !!b.reps&&m.length===b.sets&&m.every(x=>x.completed&&x.reps>=b.reps[0]&&x.weight>0&&x.weight===m[0].weight&&(b.effort?.method!=='rir'||Number.isFinite(x.rir)&&x.rir>=b.effort.min));};

const exactDose=b=>[...compareDose(b),b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false];
// A separate, deliberately stricter comparison lane: the existing T1
// repeat must be due to exactly one unlogged scheduled exposure, with two
// preceding clean, exact matching normal sessions at the same weight,
// sufficient extra reserve, no other interrupted exposure, and room for
// one rep within today's existing prescribed range. No app code uses it.
function compareMissedRep(l,date,b,a){
 const s=a.suggestion;if(s?.kind!=='repeat-interruption'||!b.reps||s.targetReps>=b.reps[1])return a;
 const R=recordOn(l,a.benchmarkDate),today=engine.adaptiveDay(l,date),matching=r=>r&&r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&same(r.plan,today.plan)&&r.dose.phase===today.session.phase&&(!b.loadingIntent||r.dose.kind===today.session.kind)&&r.dose.blocks.some(x=>x.id===b.id&&same(exactDose(x),exactDose(b)))&&cleanSets(r,b,b.id)&&rowsOf(r,b.id).every(x=>x.weight===s.kg&&x.rir>=b.effort.min+1);
 if(!matching(R))return a;
 let misses=0;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(l,d),p=scheduledOn(l,d,b.id);if(!p&&!r?.dose.blocks.some(x=>x.id===b.id))continue;
  if(!p||r||!same(exactDose(p.block),exactDose(b)))return a;misses++;
 }
 if(misses!==1)return a;
 for(let d=addDays(R.date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const r=recordOn(l,d),p=scheduledOn(l,d,b.id);
  if(r&&(r.readiness==='R'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))return a;
  if(!p&&!r?.dose.blocks.some(x=>x.id===b.id))continue;
  if(!p||!matching(r))return a;
  return {...a,suggestion:{...s,kind:'compare-missed-rep',targetReps:s.targetReps+1}};
 }
 return a;
}


// Measured only: a completed scheduled recovery week, same current plan/role/identity/dose,
// no barrier anywhere between benchmark and today's visit. No load increase, only one rep.
function compareBoundary(l,date,b,a){
 const s=a.suggestion;if(s?.kind!=='repeat-boundary'||!b.reps||s.targetReps>=b.reps[1]||b.effort?.method!=='rir')return a;
 const R=recordOn(l,a.benchmarkDate),today=engine.adaptiveDay(l,date);
 if(!R||!same(R.plan,today.plan)||daysBetween(R.date,date)>14||R.status!=='completed'||R.readiness!=='G'||R.dose.actualDose!=='normal'||R.dose.phase==='recovery'||(b.loadingIntent&&R.dose.kind!==today.session.kind))return a;
 const rb=R.dose.blocks.find(x=>x.id===b.id);if(!rb||!same(exactDose(rb),exactDose(b))||!cleanSets(R,b,b.id)||rowsOf(R,b.id).some(x=>x.weight!==s.kg||x.reps!==s.targetReps||x.rir<b.effort.min+1))return a;
 let recovery=0;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(l,d),p=scheduledOn(l,d,b.id),block=r?.dose.blocks.find(x=>x.id===b.id);
  if(r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))return a;
  if(!p&&!block)continue;
  if(!p||!r||!block||p.session.phase!=='recovery'||!same(r.plan,today.plan)||r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal'||!same(exactDose(p.block),exactDose(block))||!cleanSets(r,block,b.id))return a;
  recovery++;
 }
 return recovery?{...a,suggestion:{...s,kind:'compare-boundary-rep',targetReps:s.targetReps+1}}:a;
}

const identityDose=b=>[b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false,b.loadingIntent??null];
const hardStop=r=>r&&(r.readiness==='R'||r.readiness==='ill'||['hold','recovery'].includes(r.dose.actualDose)&&r.dose.phase!=='recovery'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason));
// Comparative only: one interrupted different prescribed dose of same lift
// and loading role, OR wholly completed planned recovery and clean normal
// other-dose exposures. No new advice for red/symptoms/unknown/multiple.
function compareExtra(l,date,b,o,a){
 if(a.suggestion||o?.readiness!=='G'||!['missing-log','reduced-or-incomplete','phase-change','planned-recovery','different-dose'].includes(a.context)||b.unloaded||b.progression!=='double-progression'||b.effort?.method!=='rir'||!b.reps)return a;
 const day=engine.adaptiveDay(l,date);if(!day.session||day.session.phase==='recovery')return a;
 let gap=null,recovery=0,other=0,priorRows=[];
 for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const p=scheduledOn(l,d,b.id),r=recordOn(l,d),rb=r?.dose.blocks.find(x=>x.id===b.id);
  if(hardStop(r))return a;if(!p&&!rb)continue;
  if(!p||p.plan.version!==day.plan.version||p.plan.id!==day.plan.id||!same(p.plan.coachSource,day.plan.coachSource)||!same(identityDose(p.block),identityDose(b))||b.loadingIntent&&p.session.kind!==day.session.kind)return a;
  if(r&&(!same(r.plan,day.plan)||r.id!==p.session.id||r.dose.phase!==p.session.phase||r.dose.kind!==p.session.kind||!rb||!same(identityDose(rb),identityDose(b))))return a;
  if(r?.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'){
    if(!same(exactDose(rb),exactDose(p.block))||!cleanSets(r,rb,b.id))return a;
    if(p.session.phase==='recovery'){recovery++;continue;}
    if(!same(exactDose(rb),exactDose(b))){other++;continue;}
    const rows=rowsOf(r,b.id);if(!rows.every((x,i)=>x.index===i)||rows.some(x=>x.reps<b.reps[0]))return a;
    const lane=gap&&gap.other&&!recovery&&p.session.phase===day.session.phase?'compare-different-gap':!gap&&recovery&&other?'compare-clean-recovery-other':null;
    if(!lane||gap&&gap.lower&&priorRows.some(x=>x.weight<rows[0].weight))return a;
    return {suggestion:{kind:lane,kg:rows[0].weight,targetReps:Math.min(b.reps[1],...rows.map(x=>x.reps))},benchmarkDate:r.date,context:null};
  }
  if(gap||recovery||p.session.phase!==day.session.phase||same(exactDose(p.block),exactDose(b)))return a;
  if(!r){gap={other:true,lower:false};continue;}
  const amber=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced',stopped=r.status==='stopped'&&['time','fatigue'].includes(r.stopReason)&&['G','Y'].includes(r.readiness)&&['normal','reduced'].includes(r.dose.actualDose);
  if(!amber&&!stopped||!rb.reps||rb.effort?.method!=='rir')return a;
  const rows=rowsOf(r,b.id);if(amber&&rows.length!==rb.sets||rows.some((x,i)=>!x.completed||x.index!==i||!(x.weight>0)||x.weight!==rows[0].weight||x.reps<rb.reps[0]||!Number.isFinite(x.rir)||x.rir<rb.effort.min))return a;
  gap={other:true,lower:stopped};priorRows=rows;
 }
 return a;
}

// Independent paired model: common deterministic random choices per profile,
// date and exercise, not conditional on whether an advice object exists.
const rand=(...parts)=>{let h=2166136261;for(const c of parts.join('|')){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return (h>>>0)/4294967296;};
// Joint cross-audit PREPARATION in scratch only. Do not interpret a
// provisional programme branch as a handoff or freeze. Same declared profile,
// date, movement identity and seed produce identical draws in every lane.
// Exact movement identity is retained instead of conflating changed variants.
const liftKey=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false,b.loadingIntent??null]);
const seed=Number(process.env.PAIRED_SEED||17),perfect=process.argv.includes('--perfect'),limit=Number(process.env.LIMIT_PER_GROUP||0);
function run(raw,seed,perfect=false){
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});
 const plan=ledger.plans[0],state={},stats={},weekdays=['mon','tue','wed','thu','fri','sat','sun'],hard=weekdays.filter(d=>raw.combat[d]==='hard'),calendarEligibleDays=raw.days.filter(d=>!hard.some(h=>[0,1,6].includes((weekdays.indexOf(h)-weekdays.indexOf(d)+7)%7))),weekly=plan.weeks.filter(w=>w.phase!=='recovery').map(w=>{
   const power=w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='power'&&!b.techniqueOnly&&Array.isArray(b.reps));
   const reps=i=>power.reduce((n,b)=>n+b.sets*b.reps[i]*(b.unilateral?2:1),0);
   return {week:w.week??w.number??null,min:reps(0),max:reps(1),hasPower:power.length>0,reasons:[...new Set(w.sessions.flatMap(s=>s.warnings||[]).filter(t=>/explosive|power|pull/i.test(t)))]};
 });
 const frequency={}; for(const w of plan.weeks.filter(w=>w.phase!=='recovery')){const counts={};for(const s of w.sessions)for(const b of s.blocks.filter(loaded)){const k=liftKey(b);counts[k]=(counts[k]||0)+1;}for(const [k,c] of Object.entries(counts))(frequency[k]??=[]).push(c);} const freqLabel=k=>{const n=frequency[k]||[];return n.length===9&&n.every(c=>c===1)?'strict-weekly':n.length===9&&n.every(c=>c>=2)?'twice-plus':'changing-or-introduced';}; const byFreq={};let boundarySteps=0,t3Steps=0; let eligible=0,numeric=0,increases=0,plannedDays=0,missed=0,amber=0,red=0,repeat=0;
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n),day=L.adaptiveDay(ledger,date);if(!day.session)continue;plannedDays++;
  if(!perfect&&rand(raw.id,seed,date,'miss')<.10){missed++;continue;}
  const s=day.session,chance=rand(raw.id,seed,date,'readiness'),readiness=perfect?'G':chance<.025?'R':chance<.125?'Y':'G';
  amber+=+(readiness==='Y');red+=+(readiness==='R');
  ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness,cleared:true});const rec=ledger.sessions[s.id];
  for(const b of rec.dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const key=liftKey(b),st=state[key]??={kg:startKg(b.id),reps:b.reps[0]},normal=readiness==='G'&&s.phase!=='recovery'&&rec.dose.actualDose==='normal';
   const planned=s.blocks.find(p=>p.id===b.id);
   let kg=st.kg,reps=Math.max(b.reps[0],Math.min(b.reps[1],st.reps));
   if(normal&&planned?.progression==='double-progression'){
    eligible++;const a=advise(ledger,b.id,date,b,{readiness,increment:stepKg(b.id)}).suggestion;
    const f=byFreq[freqLabel(key)]??={eligible:0,numeric:0,boundary:0,t3:0};f.eligible++;if(['compare-boundary-rep','boundary-rep'].includes(a?.kind)){boundarySteps++;f.boundary++;}if(a?.kind==='compare-missed-rep'){t3Steps++;f.t3++;} if(a?.kg!=null){numeric++;f.numeric++;if(UP.includes(a.kind))increases++;if(a.kind==='repeat-interruption')repeat++;}
    if(a&&(perfect||rand(raw.id,seed,date,key,'follow')<.9)){
     if(a.kg!=null)kg=a.kg;
     if(a.targetReps!=null)reps=a.targetReps;
     else if(UP.includes(a.kind)||a.kind==='reduce')reps=b.reps[0];
    }
   }
   for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:b.effort.min+2,completed:true});
   if(normal){const x=stats[key]??={id:b.id,first:kg,last:kg,firstReps:reps,lastReps:reps,exposures:0,frequency:freqLabel(key)};x.last=kg;x.lastReps=reps;x.exposures++;st.kg=kg;st.reps=reps;}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);
 }
 return {eligible,numeric,increases,repeat,plannedDays,missed,amber,red,calendarEligibleDays,weekly,stats,byFreq,boundarySteps,t3Steps};
}
const CONGESTED=[['mon','wed','sat'],['mon','wed','fri'],['wed','fri','sun'],['mon','wed','fri','sat']];
const SHORT=[['mon','wed'],['tue','thu'],['mon','sat'],['wed','sun']];
const groups=[
 ...Object.entries(COMBAT).map(([name,[combat,minutes]])=>({name,combat,combatMinutes:minutes,layouts,minutes:[45,60,90]})),
 {name:'three hard Mon Wed Fri',combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90},layouts:CONGESTED,minutes:[45,60,90]},
 {name:'three hard Tue Thu Sat',combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90},layouts:CONGESTED,minutes:[45,60,90]},
 ...[
  ['two hard+moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],
  ['three hard Mon Wed Fri',{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],
  ['three hard Tue Thu Sat',{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]
 ].map(([name,combat,combatMinutes])=>({name:'30 min fixed two day: '+name,combat,combatMinutes,layouts:SHORT,minutes:[30]}))
];
const result=[];
for(const g of groups){
 if(process.env.NEW_COHORTS_ONLY==='1'&&Object.hasOwn(COMBAT,g.name))continue;
 let count=0;const kitCounts={};
 for(const [kit,equipment] of Object.entries(kits))for(const days of g.layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of g.minutes){
  if(limit&&(kitCounts[kit]||0)>=limit)continue;
  const id='joint-'+createHash('sha256').update([g.name,kit,days.join(','),priority,experience,minutes].join('|')).digest('hex').slice(0,32);
  const raw={id,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat:g.combat,combatMinutes:g.combatMinutes};
  const v=run(raw,seed,perfect);result.push({id,group:g.name,kit,days,priority,experience,minutes,...v});count++;kitCounts[kit]=(kitCounts[kit]||0)+1;
 }
 console.log(g.name,count);
}
const source=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
writeFileSync(process.argv[2],JSON.stringify({source,lane:LANE,seed,perfect,smoke:!!limit,model:'paired per-profile/date/lift-identity draws, 10% missed 10% amber 2.5% red, 90% adherence, simulated; min/max programmed explosive reps only',result}));
