// Reproducible synthetic differential audit; no user data.
// Run: node scripts/audit-cycle4-engine.mjs --baseline-ref <audited Git SHA> --out <path>
// The default audited revision is the exact Cycle 3 final frozen remote commit.
import {createAdaptivePrescription as current} from '../src/adaptive-prescription-core.js';
import {focusDelivery as currentDelivery,focusGoalUnavailable as currentUnavailable} from '../src/adaptive-focus-delivery.js';
import {hypotheticalAmberThrow} from './compare-cycle4-amber.mjs';
import {ADAPTIVE_CATALOG,exerciseAvailable} from '../src/adaptive-catalog.js';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};
const baselineRef=arg('--baseline-ref','fc2e3955138cb8edaad1be6ae15e360aa55d4e05');
if(!/^[a-f0-9]{7,40}$/.test(baselineRef))throw Error('Use an exact Git revision ID.');
const out=arg('--out','cycle4-engine-matrix-result.json');
const repo=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();
const baselineTree=git('rev-parse',baselineRef+'^{tree}'),sourceTree=git('rev-parse','HEAD^{tree}'),worktreeDirty=!!git('status','--short');
const temp=mkdtempSync(join(tmpdir(),'fighter-audit-'));
writeFileSync(join(temp,'package.json'),JSON.stringify({type:'module'}));
for(const file of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(temp,file),execFileSync('git',['show',baselineRef+':src/'+file],{cwd:repo,maxBuffer:1024*1024}));
const {createAdaptivePrescription:baseline}=await import(pathToFileURL(join(temp,'adaptive-prescription-core.js')));
const {focusDelivery:baseDelivery,focusGoalUnavailable:baseUnavailable}=await import(pathToFileURL(join(temp,'adaptive-focus-delivery.js')));
const {equipmentIds:baseIds}=await import(pathToFileURL(join(temp,'adaptive-catalog.js')));
const daySets=[['mon'],['mon','thu'],['mon','wed','fri'],['mon','tue','thu','sat'],['mon','tue','wed','fri','sat'],['mon','tue','wed','thu','fri','sat']];
const full=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space','legcurl'];
const gears=[['none',[]],['db-flat',['dumbbells','bench-flat','space']],['full-kit',full],['full-confirmed',[...full,'pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready']],['barbell-coached',['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready','overhead-press-ready']],['no-ball-landing',['dumbbells','bench-flat','space','landing-ready','fast-stand-ready','outdoor-route']]];
const sports=[['none',{}],['light3',{mon:'light',wed:'light',fri:'light'}],['hard1',{sat:'hard'}],['hard2-moderate',{tue:'hard',sat:'hard',thu:'moderate'}],['moderate4',{mon:'moderate',tue:'moderate',thu:'moderate',sat:'moderate'}],['dense',{mon:'hard',tue:'moderate',wed:'hard',thu:'moderate',fri:'hard',sat:'moderate'}]];
const weekDays=['mon','tue','wed','thu','fri','sat','sun'];
const catalog=new Map(ADAPTIVE_CATALOG.map(b=>[b.id,b]));
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery');
const bs=w=>w.sessions.flatMap(s=>s.blocks);
const reps=w=>bs(w).filter(b=>b.kind==='power'&&!b.techniqueOnly).reduce((n,b)=>n+b.sets*b.reps[1]*(b.unilateral?2:1),0);
const interval=w=>bs(w).filter(b=>b.intervals).reduce((n,b)=>n+b.intervals.count*b.intervals.workSeconds/60,0);
const setCount=w=>bs(w).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+b.sets,0);
const futureSignature=w=>JSON.stringify(w.sessions.map(s=>[s.kind,s.stress,s.plannedMinutes,s.blocks.map(b=>[b.id,b.sets,b.reps,b.restSeconds,b.minutes,b.effort?.method,b.effort?.min,b.effort?.max,b.intervals])]));
const stat=()=>({n:0,blockedPower:0,powerAnyExplosive:0,powerOnlyTechnique:0,powerBelow12:0,powerFalseFull:0,blockedEngine:0,engineAnyInterval:0,engineBelow6:0,engineFalseFull:0,staticW1W9:0,powerTier:{unavailable:0,foundation:0,working:0,advanced:0,legacy:0},engineTier:{unavailable:0,foundation:0,working:0,advanced:0,legacy:0},compactEngineProfiles:0});
const stats={baseline:stat(),current:stat()},by={},errors={overflow:0,math:0,gear:0,duplicate:0,cardioOrder:0,powerNearHard:0,powerRecovery:0,hardGymNearHard:0,wrongHardSpacing:0,donorFloor:0,calfSquat:0,lightVolumeIncrease:0,rest:0,prep:0}; let processed=0,sessions=0;const samples=[];
const compact={eligible:0,moreIntervalWeeks:0,lessIntervalWeeks:0,missingPriorPatterns:0,missingPriorLoadedPatterns:0,lostOverOneStrengthSet:0,moreHardVisits:0,changedRecovery:0};
const powerLoaded={profiles:0,pressWeeksBefore:0,pressWeeksAfter:0,pressWeekGains:0,pressWeekLosses:0,bestPowerDeclined:0,bestPowerImproved:0};
const ruleB={profiles:0,priorProfiles:0,currentProfiles:0,heavyBlocks:0,invalid:0};
const amberCompare={sessions:0,eligible:0,qualityReps:0,invalid:0};
const loadedSetLoss={profiles:0,examples:[]};
const novice={profiles:0,baselineDeclining:0,currentDeclining:0,improvedWeek9:0,declinedWeek9:0};
const external=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&!['pushup','lunge','ring-row','pullup','calf'].includes(b.id);
const resisted=w=>bs(w).filter(b=>['strength','accessory'].includes(b.kind)&&!b.unloaded).reduce((n,b)=>n+b.sets,0);
const movementPatterns=w=>new Set(bs(w).filter(b=>['strength','accessory'].includes(b.kind)).map(b=>b.pattern));
const loadedPatterns=w=>new Set(bs(w).filter(b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&!['pushup','lunge'].includes(b.id)).map(b=>b.pattern));
function record(st,p,delivery,unavailable){
 st.n++;const w=normal(p),d=delivery(p),kind=p.profile.priority;
 if(kind==='power'){
  st.powerTier[d.doseTier||'legacy']++;
  if(unavailable(p))st.blockedPower++;
  if(w.some(x=>reps(x)>0))st.powerAnyExplosive++;
  if(w.some(x=>bs(x).some(b=>b.techniqueOnly))&&!w.some(x=>reps(x)>0))st.powerOnlyTechnique++;
  if(w.some(x=>reps(x)<12)){st.powerBelow12++;if(!d.limited)st.powerFalseFull++;}
 }
 if(kind==='engine'){
  st.engineTier[d.doseTier||'legacy']++;if(w.some(x=>x.sessions.some(s=>s.kind==='engine-priority-mixed')))st.compactEngineProfiles++;
  if(unavailable(p))st.blockedEngine++;
  if(w.some(x=>interval(x)>0))st.engineAnyInterval++;
  if(w.some(x=>interval(x)<6)){st.engineBelow6++;if(!d.limited)st.engineFalseFull++;}
 }
 if(futureSignature(p.weeks[0])===futureSignature(p.weeks[8]))st.staticW1W9++;
}
function bad(key,context){errors[key]++;if(samples.length<18)samples.push({key,...context});}
const close=(a,b)=>[0,1,6].includes(Math.abs(weekDays.indexOf(a)-weekDays.indexOf(b)));
const snapshot=()=>({baselineRef,baselineTree,sourceTree,worktreeDirty,auditedRemote:baselineRef,processed,sessions,stats,by,errors,samples,compact,powerLoaded,novice,ruleB,amberCompare,loadedSetLoss});
for(const priority of ['balanced','strength','engine','power','physique'])for(const experience of ['new','some','experienced'])for(const days of daySets)for(const minutes of [30,45,60,90])for(const [gear,equipment] of gears){
 const common={id:'matrix',version:1,start:'2026-12-28',age:30,priority,experience,days,minutes,equipment};
 let fresh;
 for(const [sport,combat] of sports){
  const combatMinutes=Object.fromEntries(Object.entries(combat).map(([d,l])=>[d,l==='light'?30:60]));
  const raw={...common,combat,combatMinutes};const p=current(raw),q=baseline({...raw,equipment:equipment.filter(x=>baseIds.includes(x))});
  if(sport==='none')fresh=p;
  const key=priority+'|'+gear+'|'+sport; if(!by[key])by[key]={baseline:stat(),current:stat()};record(stats.current,p,currentDelivery,currentUnavailable);record(stats.baseline,q,baseDelivery,baseUnavailable);record(by[key].current,p,currentDelivery,currentUnavailable);record(by[key].baseline,q,baseDelivery,baseUnavailable);
  if(priority==='strength'&&Object.values(combat).includes('hard')){
   ruleB.profiles++;const heavy=x=>x.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks.filter(b=>b.loadingIntent==='primary-strength')));
   ruleB.priorProfiles+=Number(heavy(q).length>0);ruleB.currentProfiles+=Number(heavy(p).length>0);ruleB.heavyBlocks+=heavy(p).length;
  }
  if(priority==='power'&&equipment.some(x=>['barbell','dumbbells','trapbar'].includes(x))){
   const loaded=x=>bs(x.weeks[4]).filter(external).reduce((n,b)=>n+b.sets,0);
   if(loaded(p)<loaded(q)){loadedSetLoss.profiles++;if(loadedSetLoss.examples.length<20)loadedSetLoss.examples.push({priority,experience,days,minutes,gear,sport,before:loaded(q),after:loaded(p)});}
  }
  if(priority==='power'&&equipment.some(x=>['barbell','dumbbells','trapbar'].includes(x))){
   powerLoaded.profiles++;
   const best=a=>Math.max(...normal(a).map(reps));
   if(best(p)>best(q))powerLoaded.bestPowerImproved++;
   if(best(p)<best(q))powerLoaded.bestPowerDeclined++;
   for(const w of normal(p)){
    const old=q.weeks[w.week-1],press=b=>external(b)&&b.pattern==='push';
    const before=bs(old).some(press),after=bs(w).some(press);
    powerLoaded.pressWeeksBefore+=Number(before);powerLoaded.pressWeeksAfter+=Number(after);
    if(before&&!after)powerLoaded.pressWeekLosses++;
    if(!before&&after)powerLoaded.pressWeekGains++;
   }
  }
  if(experience==='new'&&sport==='none'&&['balanced','strength'].includes(priority)&&minutes===30){
   novice.profiles++;
   const first=resisted(p.weeks[0]),last=resisted(p.weeks[8]),oldFirst=resisted(q.weeks[0]),oldLast=resisted(q.weeks[8]);
   if(oldLast<oldFirst)novice.baselineDeclining++;if(last<first)novice.currentDeclining++;
   if(last>oldLast)novice.improvedWeek9++;if(last<oldLast)novice.declinedWeek9++;
  }
  if(priority==='engine'&&p.weeks.some(w=>w.sessions.some(s=>s.kind==='engine-priority-mixed'))){
   compact.eligible++;
   for(const w of p.weeks){const old=q.weeks[w.week-1];
    if(w.phase==='recovery'){if(JSON.stringify(w.sessions)!==JSON.stringify(old.sessions))compact.changedRecovery++;continue;}
    if(interval(w)>interval(old))compact.moreIntervalWeeks++;
    if(interval(w)<interval(old))compact.lessIntervalWeeks++;
    if([...movementPatterns(old)].some(pattern=>!movementPatterns(w).has(pattern)))compact.missingPriorPatterns++;
    if([...loadedPatterns(old)].some(pattern=>!loadedPatterns(w).has(pattern)))compact.missingPriorLoadedPatterns++;
    if(setCount(old)-setCount(w)>1)compact.lostOverOneStrengthSet++;
    if(w.sessions.filter(s=>s.stress==='hard').length>old.sessions.filter(s=>s.stress==='hard').length)compact.moreHardVisits++;
   }
  }
  for(const w of p.weeks){
   if(sport==='light3'&&w.phase!=='recovery'&&setCount(w)>setCount(fresh.weeks[w.week-1]))bad('lightVolumeIncrease',{priority,experience,days,minutes,gear,sport,week:w.week,prior:setCount(fresh.weeks[w.week-1]),actual:setCount(w)});
   const hardGym=w.sessions.filter(s=>s.stress==='hard');
   for(const s of w.sessions){sessions++;const context={priority,experience,days,minutes,gear,sport,week:w.week,day:s.day};
    amberCompare.sessions++;const sim=hypotheticalAmberThrow({profile:p.profile,session:s,age:30,readiness:'Y',previous:'G',reasons:['sleep'],cleared:true,medicalHold:false,returningAfterBreak:false});
    if(sim.eligible){amberCompare.eligible++;amberCompare.qualityReps+=sim.reps;if(sim.reps>12||sim.sets*2>s.blocks[0].sets||sim.restSeconds!==s.blocks[0].restSeconds)amberCompare.invalid++;}
    if(s.blocks.some(b=>b.loadingIntent==='primary-strength')&&Object.values(combat).includes('hard')){
     const invalid=w.phase==='recovery'||s.stress!=='hard'||s.minutes!==90||Object.keys(combat).filter(h=>combat[h]==='hard').length!==1||Object.keys(combat).some(h=>combat[h]==='hard'&&(Math.min(Math.abs(weekDays.indexOf(h)-weekDays.indexOf(s.day)),7-Math.abs(weekDays.indexOf(h)-weekDays.indexOf(s.day)))<3||[-2,-1,1,2].some(offset=>(combat[weekDays[(weekDays.indexOf(h)+offset+7)%7]]||'none')!=='none'))) || (combat[s.day]||'none')!=='none';
     if(invalid)ruleB.invalid++;
    }
    if(s.plannedMinutes>s.minutes)bad('overflow',context);if(s.plannedMinutes!==s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0))bad('math',context);
    if(new Set(s.blocks.map(b=>b.id)).size!==s.blocks.length)bad('duplicate',context);
    for(const b of s.blocks){
     if(!exerciseAvailable(catalog.get(b.id),equipment))bad('gear',{...context,id:b.id});
     if(b.kind==='power'&&Object.keys(combat).some(h=>combat[h]==='hard'&&close(h,s.day)))bad('powerNearHard',context);
     if(w.phase==='recovery'&&['power','interval'].includes(b.kind))bad('powerRecovery',context);
     if(b.sets&&b.restSeconds<60)bad('rest',context);
     if(b.sets){const work=b.holdSeconds?b.holdSeconds*(b.id==='neck-gentle'?4:2):b.distanceM?60:b.reps[1]*4*(b.unilateral?2:1);if(b.minutes*60<b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*work+(b.sets-1)*b.restSeconds)bad('prep',context);}
    }
    const first=s.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind));if(first>=0&&s.blocks.slice(first+1).some(b=>['strength','accessory','power'].includes(b.kind)))bad('cardioOrder',context);
    if(s.stress==='hard'&&Object.keys(combat).some(h=>combat[h]==='hard'&&close(h,s.day)))bad('hardGymNearHard',context);
    if(s.stress==='hard'&&hardGym.some(h=>h.day!==s.day&&close(h.day,s.day)))bad('wrongHardSpacing',context);
    for(const warning of s.warnings){if(/calf.*replaces.*squat/i.test(warning))bad('calfSquat',context);const m=warning.match(/replaces one surplus set of (.*?)\. Primary/);if(m){const donor=s.blocks.find(b=>b.library.toLowerCase()===m[1]);if(donor?.kind==='strength'&&donor.sets<2)bad('donorFloor',context);}}
   }
  }
  processed++;
  if(processed%360===0)console.error(processed);
 }
}
// Additional sole-lower emphasis audit across age, experience, kit and
// short/long calendars. Counts exactly which generated normal weeks have
// a lower-bias issue; this is not a statement of muscle growth.
const groupedCounts=w=>bs(w).filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>{const v=b.sets||0;if(['squat','hinge','legs'].includes(b.pattern))n.lower+=v;else if(['push','pull','shoulders','chest','arms'].includes(b.pattern))n.upper+=v;return n;},{lower:0,upper:0});
const lower={cases:0,baselineBias:0,currentBias:0,currentFalseFull:0,overflow:0,math:0,unavailableGear:0,hardDayStrength:0,byAge:{}};
for(const age of [30,50,70])for(const experience of ['some','experienced'])for(const days of [daySets[1],daySets[2],daySets[4]])for(const minutes of [30,45,60,90])for(const equipment of [['dumbbells'],gears[1][1],gears[3][1]])for(const [sport,combat] of sports.slice(0,3)){
 const raw={id:'lower-matrix',version:1,start:'2026-12-28',age,priority:'physique',physiqueFocus:['lower'],experience,days,minutes,equipment,combat,combatMinutes:Object.fromEntries(Object.entries(combat).map(([d,l])=>[d,l==='light'?30:60]))};
 const p=current(raw),q=baseline({...raw,equipment:equipment.filter(x=>baseIds.includes(x))});const bias=x=>normal(x).every(w=>{const n=groupedCounts(w);return n.lower>n.upper});
 lower.cases++;const row=lower.byAge[age]??={n:0,baseline:0,current:0};row.n++;
 if(bias(q)){lower.baselineBias++;row.baseline++;}if(bias(p)){lower.currentBias++;row.current++;}
 if(!bias(p)&&!currentDelivery(p).limited)lower.currentFalseFull++;
 for(const w of p.weeks)for(const s of w.sessions){if(s.plannedMinutes>s.minutes)lower.overflow++;if(s.plannedMinutes!==s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0))lower.math++;if(s.blocks.some(b=>!exerciseAvailable(catalog.get(b.id),equipment)))lower.unavailableGear++;if(combat[s.day]==='hard'&&s.blocks.some(b=>['strength','accessory','power','interval'].includes(b.kind)))lower.hardDayStrength++;}
}
const result={...snapshot(),lower};writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify({processed,sessions,stats,errors,samples,lower,compact,powerLoaded,novice,ruleB,amberCompare,loadedSetLoss},null,2));rmSync(temp,{recursive:true,force:true});
