// Claude, Cycle 8, compare-only. A diagnostic copy of ChatGPT's scripts/audit-cycle8-paired-lanes.mjs (fixed-draw ordinary
// model, branch fighter-cycle8-progression). Added here: a count of every repeat-after-an-interruption by whether it equals,
// exceeds or sits below what the athlete would otherwise have done; a compare-only guard (GUARD=1) that withholds the
// repeat when the same lift has since been done clean under another prescription and is already ahead of it;
// per-athlete output; and extra cohorts (EXTRA=1, EXTRA_ONLY=1): three hard days, and two gym days of 30 minutes.
// ENGINE_ROOT=<checkout> is required. PAIRED_SEED=17..24. COMPARE_LANE=base|t3|t1-only|t2-only as in the original.
// T1_FILTER=equal-only|differs-only|no-pullback isolates the classes. Nothing here is imported by the app.
// Fixed-draw 768-profile ordinary model; development measurement only.
// Run with PAIRED_SEED=17..24 COMPARE_LANE=base|t3|extra|t1-only|t2-only ENGINE_ROOT=<checkout>
// node scripts/audit-cycle8-paired-lanes.mjs <output.json>.
// Defaults to the candidate's actual advice. The comparison lanes are
// audit-only adapters and never imported by the app.
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const root=resolve(process.env.ENGINE_ROOT);const DIAG={equal:0,kgLower:0,kgHigher:0,repsLower:0,repsHigher:0,byGap:{},pullbackOtherDose:0,pullbackNoOtherDose:0};const SUB=process.env.T1_FILTER||'';
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
const engine=L; const LANE=process.env.COMPARE_LANE||'base',GUARD=process.env.GUARD==='1';let GUARDED=0;
// Claude, compare-only. A repeat after one interruption is withheld when the athlete has, SINCE the benchmark, done the same
// lift clean under another prescription of the same plan with at least the benchmark's weight for at least the repeat's reps,
// and more of one of them. The benchmark is then no longer the best clean evidence, and repeating it would be a step back.
const guardRepeat=(ledger,id,date,block,x)=>{
 if(!GUARD||x.suggestion?.kind!=='repeat-interruption')return x;
 const s=x.suggestion,B=Object.values(ledger.sessions).find(r=>r.date===x.benchmarkDate);
 const sig=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false]);
 const ident=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false]);
 for(const r of Object.values(ledger.sessions)){
  if(!(r.date>x.benchmarkDate&&r.date<date)||r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal'||r.dose.phase==='recovery'||JSON.stringify(r.plan)!==JSON.stringify(B.plan))continue;
  const b=r.dose.blocks.find(q=>q.id===id);if(!b||ident(b)!==ident(block)||sig(b)===sig(block)||!Array.isArray(b.reps)||b.effort?.method!=='rir')continue;
  const rows=Object.values(r.sets||{}).filter(q=>q.exerciseId===id).sort((a,c)=>a.index-c.index);
  if(rows.length!==b.sets||rows.some(q=>!q.completed||!(q.weight>0)||q.weight!==rows[0].weight||q.reps<b.reps[0]||!Number.isFinite(q.rir)||q.rir<b.effort.min))continue;
  const kg=rows[0].weight,reps=Math.min(...rows.map(q=>q.reps));
  // GUARD_B=1 is the recommended, slightly wider rule: a heavier weight for at least today's lowest reps, or the same weight
  // for more reps counted up to today's top of range.
  const capped=Math.min(block.reps[1],reps);
  if(process.env.GUARD_B==='1'?(kg>s.kg&&reps>=block.reps[0]||kg===s.kg&&capped>s.targetReps):(kg>=s.kg&&reps>=s.targetReps&&(kg>s.kg||reps>s.targetReps))){GUARDED++;return {suggestion:null,benchmarkDate:null,context:'newer-clean-other-prescription'};}
 }
 return x;
};
const advise=(ledger,id,date,block,options)=>{const x=guardRepeat(ledger,id,date,block,engine.adaptiveProgressionAdvice(ledger,id,date,block,options));return (LANE==='t1-only'&&x.suggestion?.kind==='repeat-calibration'||LANE==='t2-only'&&x.suggestion?.kind==='repeat-interruption')?{suggestion:null,benchmarkDate:null,context:'comparison-only-suppressed'}:LANE==='t3'?compareMissedRep(ledger,date,block,x):LANE==='extra'?compareExtra(ledger,date,block,options,x):x;};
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
function run(raw,seed,perfect=false){
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});
 const state={},stats={};let eligible=0,numeric=0,increases=0;
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n),day=L.adaptiveDay(ledger,date);if(!day.session||(!perfect&&rand(raw.id,seed,date,'miss')<.10))continue;
  const s=day.session,chance=rand(raw.id,seed,date,'readiness'),readiness=perfect?'G':chance<.025?'R':chance<.125?'Y':'G';
  ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness,cleared:true});const rec=ledger.sessions[s.id];
  for(const b of rec.dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const st=state[b.id]??={kg:startKg(b.id),reps:b.reps[0]},normal=readiness==='G'&&s.phase!=='recovery'&&rec.dose.actualDose==='normal';
   const planned=s.blocks.find(p=>p.id===b.id);
   let kg=st.kg,reps=Math.max(b.reps[0],Math.min(b.reps[1],st.reps));
   if(normal&&planned?.progression==='double-progression'){
    eligible++;const A=advise(ledger,b.id,date,b,{readiness,increment:stepKg(b.id)});let a=A.suggestion;
    if(a?.kind==='repeat-interruption'||a?.kind==='compare-missed-rep'){
     const cls=a.kg<kg?'kgLower':a.kg>kg?'kgHigher':a.targetReps<reps?'repsLower':a.targetReps>reps?'repsHigher':'equal';DIAG[cls]++;
     if(cls!=='equal'){
      const between=Object.values(ledger.sessions).filter(r=>r.date>A.benchmarkDate&&r.date<date&&r.dose.blocks.some(x=>x.id===b.id));
      const otherDose=between.some(r=>r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.dose.phase!=='recovery'&&dose(r.dose.blocks.find(x=>x.id===b.id))!==dose(b));
      const k=cls+(otherDose?' | another prescription of the same lift was done clean in between':' | no other prescription in between');DIAG.byGap[k]=(DIAG.byGap[k]||0)+1;
      if(!otherDose&&(DIAG.examples??=[]).length<4)DIAG.examples.push({who:raw.id,date,id:b.id,cls,advice:a,state:{kg,reps,stReps:st.reps},range:b.reps,benchmark:A.benchmarkDate,between:between.map(r=>[r.date,r.status,r.readiness,r.dose.actualDose,r.dose.phase,r.dose.kind])});
     }
     if(SUB==='equal-only'&&cls!=='equal'||SUB==='differs-only'&&cls==='equal'||SUB==='no-pullback'&&(cls==='kgLower'||cls==='repsLower'))a=null;
    }
    if(a?.kg!=null){numeric++;if(UP.includes(a.kind))increases++;}
    if(a&&(perfect||rand(raw.id,seed,date,b.id,'follow')<.9)){
     if(a.kg!=null)kg=a.kg;
     if(a.targetReps!=null)reps=a.targetReps;
     else if(UP.includes(a.kind)||a.kind==='reduce')reps=b.reps[0];
    }
   }
   for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:b.effort.min+2,completed:true});
   if(normal){const x=stats[b.id]??={first:kg,last:kg};x.last=kg;st.kg=kg;st.reps=reps;}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);
 }
 return {eligible,numeric,increases,stats};
}
const result={},PER=[];let profile=0;const perfect=process.argv.includes('--perfect');
const KITNAME=new Map(Object.entries(kits).map(([k,v])=>[v,k]));
for(const [group,[combat,combatMinutes]] of Object.entries(process.env.EXTRA_ONLY==='1'?{}:COMBAT)){
 const g=result[group]={athletes:0,eligible:0,numeric:0,increases:0,lifts:0,heavier:0,kg:0,main:0,mainHeavier:0,benchKg:0};
 for(const equipment of Object.values(kits))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
  const raw={id:'ordinary-'+(++profile),version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
  const v=run(raw,Number(process.env.PAIRED_SEED||17),perfect);PER.push({id:raw.id,group,kit:KITNAME.get(equipment),days:days.join('+'),priority,experience,minutes,stats:v.stats,eligible:v.eligible,numeric:v.numeric});g.athletes++;g.eligible+=v.eligible;g.numeric+=v.numeric;g.increases+=v.increases;
  for(const [id,s] of Object.entries(v.stats)){g.lifts++;g.heavier+=+(s.last>s.first);g.kg+=s.last-s.first;if(MAIN_LEG.has(id)){g.main++;g.mainHeavier+=+(s.last>s.first);}if(id==='bench')g.benchKg+=s.last-s.first;}
 }
 console.log(group,JSON.stringify(g));
}
// Claude: extra invented athletes, reported apart from the four standard groups so the standard totals stay comparable.
if(process.env.EXTRA==='1'){
 const CON=[['mon','wed','sat'],['mon','wed','fri'],['wed','fri','sun'],['mon','wed','fri','sat']],TWO=[['mon','thu'],['tue','fri'],['wed','sat'],['mon','fri']];
 const more={'three hard (Mon Wed Fri)':[CON,[45,60,90],{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],'three hard (Tue Thu Sat)':[CON,[45,60,90],{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}],
  'two gym days of 30 minutes, no combat':[TWO,[30],{},{}],'two gym days of 30 minutes, one hard':[TWO,[30],{wed:'hard'},{wed:90}],'two gym days of 30 minutes, two hard':[TWO,[30],{sun:'hard',wed:'hard'},{sun:90,wed:90}]};
 for(const [group,[lay,mins,combat,combatMinutes]] of Object.entries(more)){
  const g=result[group]={athletes:0,eligible:0,numeric:0,increases:0,lifts:0,heavier:0,kg:0,main:0,mainHeavier:0,benchKg:0,extra:true};
  for(const equipment of Object.values(kits))for(const days of lay)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of mins){
   const raw={id:'extra-'+(++profile),version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
   let v;try{v=run(raw,Number(process.env.PAIRED_SEED||17),perfect);}catch(e){g.failed=(g.failed||0)+1;continue;}
   PER.push({id:raw.id,group,kit:KITNAME.get(equipment),days:days.join('+'),priority,experience,minutes,stats:v.stats,eligible:v.eligible,numeric:v.numeric});g.athletes++;g.eligible+=v.eligible;g.numeric+=v.numeric;g.increases+=v.increases;
   for(const [id,s] of Object.entries(v.stats)){g.lifts++;g.heavier+=+(s.last>s.first);g.kg+=s.last-s.first;if(MAIN_LEG.has(id)){g.main++;g.mainHeavier+=+(s.last>s.first);}if(id==='bench')g.benchKg+=s.last-s.first;}
  }
  console.log(group,JSON.stringify(g));
 }
}
console.log('T1 classes',JSON.stringify(DIAG),'guarded',GUARDED);const source=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();writeFileSync(process.argv[2],JSON.stringify({source,perProfile:PER,diag:DIAG,filter:SUB,guard:GUARD,guarded:GUARDED,lane:LANE,seed:Number(process.env.PAIRED_SEED||17),model:perfect?'perfect':'ordinary, one deterministic seed per profile, 10% missed 10% amber 2.5% red, 90% follows, common choices',result},null,2));
