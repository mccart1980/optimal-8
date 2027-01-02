import {validCoachEdits} from './coach-adjustments.js';
import {loadStepPreferenceValid} from './adaptive-load-steps.js';
import {healthScreenShape} from './adaptive-health-screen.js';
// Pure versioned training backup validation. No Vite/raw file imports.
import {adaptiveActiveFrom,adaptivePlanForDate,adaptivePlanIdentity} from './adaptive-plan-identity.js';
import {logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession} from './adaptive-records.js';
import {ADAPTIVE_CATALOG,equipmentIds,exerciseAvailable,conditioningMode} from './adaptive-catalog.js';
import {WEEKDAYS,normalizeSchedule,lowSportFor} from './adaptive-schedule.js';
import {learningValid,practiceValid,practiceCheckValid} from './adaptive-learning.js';
import {supportsFixedDumbbellBridge} from './adaptive-prescription-core.js';
import {shortMarkValid} from './adaptive-short-session.js';
import {kitSwapValid,KIT_SWAPS_MOST} from './adaptive-kit-swap-rule.js';
export const ADAPTIVE_ATHLETE_KEY='o8s-adaptive-ledger';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fail=()=>{throw Error('Invalid adaptive workout records; the saved copy has not been replaced.');};
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const known=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const text=x=>typeof x==='string'&&x.length>0&&x.length<=300;
function preparationValid(s){if(!Array.isArray(s.warmUpSteps)||s.warmUpSteps.length<2||s.warmUpSteps.length>4||s.warmUpSteps.some(x=>!obj(x)||!integer(x.minutes,1,20)||!text(x.cue))||s.warmUpSteps.reduce((n,x)=>n+x.minutes,0)!==s.warmUpMinutes)fail();}
function blocksValid(blocks,plan=null){
 if(!Array.isArray(blocks)||!blocks.length||blocks.length>20||new Set(blocks.map(b=>b?.id)).size!==blocks.length)fail();
 for(const b of blocks){const e=known.get(b?.id);if(!e||b.library!==e.name||b.kind!==e.kind||b.pattern!==e.pattern||b.clip!==e.clip||!integer(b.minutes,1,90)||!obj(b.effort))fail();
  // New equipment-confirmed snapshots are checked against their actual
  // declared capabilities. Older immutable snapshots deliberately retain
  // their historical block identities without retroactive reinterpretation.
  if(e.unloaded===true&&(b.unloaded!==true||b.effort.method!=='quality'||!['quality-only','hold'].includes(b.progression)))fail();
  if(plan?.motionSafetySchema===1&&b.id==='broad-jump'&&!plan.equipment.includes('landing-ready'))fail();
  if(b.id==='light-push-press'&&(plan?.profile?.experience!=='experienced'||!['barbell','rack','barbell-technique-ready','push-press-ready'].every(g=>plan?.equipment?.includes(g))))fail();
  if(plan?.noviceBarbellSchema===1&&plan.profile.experience==='new'&&e.gear.some(g=>['barbell','trapbar'].includes(g))&&!plan.equipment.includes('barbell-technique-ready'))fail();
  if(plan?.equipmentSchema===2&&(!exerciseAvailable(e,plan.equipment)||(e.unloaded!==true&&b.unloaded===true)||(['aerobic','interval'].includes(b.kind)&&b.conditioningMode!==conditioningMode(plan.equipment,b.kind))))fail();
  if(b.sets!==undefined&&(!integer(b.sets,1,10)||!integer(b.restSeconds,60,300)||!(Array.isArray(b.reps)&&b.reps.length===2&&b.reps.every(x=>integer(x,1,100))&&b.reps[0]<=b.reps[1]||integer(b.holdSeconds,1,300)||integer(b.distanceM,1,500))))fail();
  if(plan?.preparationSchema===1&&b.sets!==undefined){
   if(b.fixedDumbbellBridge!==undefined&&(b.fixedDumbbellBridge!==true||!supportsFixedDumbbellBridge(b.id)||!e.gear.includes('dumbbells')||!lowSportFor(plan.profile)||b.loadingIntent==='primary-strength'||!['double-progression','hold'].includes(b.progression)))fail();
   if(b.coarseBridge!==undefined&&(b.coarseBridge!==true||plan.profile.experience!=='experienced'||b.kind!=='accessory'||!['hammer','legcurl'].includes(b.id)))fail();
   if(b.loadingIntent!==undefined&&!['primary-strength','secondary-strength','foundation-strength','technique-foundation'].includes(b.loadingIntent))fail();
   if(!integer(b.setupSeconds,45,180)||!Array.isArray(b.rampPrep)||b.rampPrep.length<1||b.rampPrep.length>3||b.rampPrep.some(r=>!obj(r)||!integer(r.seconds,45,150)||!integer(r.reps,1,12)||!text(r.cue)))fail();
   const ramp=b.rampPrep.reduce((n,r)=>n+r.seconds,0),loaded=e.gear.some(g=>['barbell','trapbar','dumbbells','cable','medball'].includes(g));
   if(loaded&&ramp<90)fail();
   if(loaded&&b.reps?.[1]<=6&&b.restSeconds>=150&&b.effort?.method==='rir'&&b.effort.min<=3&&(ramp<300||b.rampPrep.length<3))fail();
   const work=b.holdSeconds?b.holdSeconds*(b.id==='neck-gentle'?4:2):b.distanceM?60:b.reps[1]*4*(b.unilateral?2:1);
   if(b.minutes*60<b.setupSeconds+ramp+b.sets*work+(b.sets-1)*b.restSeconds)fail();
  }
  if(b.intervals&&(!integer(b.intervals.count,1,10)||!integer(b.intervals.workSeconds,1,600)||!integer(b.intervals.restSeconds,1,600)))fail();
 }
}
export function validateAdaptiveLedger(ledger,{syntheticOnly=false,excludeSynthetic=false}={}){
 if(!obj(ledger)||ledger.schema!==1||!Array.isArray(ledger.plans)||ledger.plans.length>100||!obj(ledger.sessions)||Object.keys(ledger.sessions).length>10000)fail();
 if(ledger.screening!==undefined&&!healthScreenShape(ledger.screening))fail();
 if(ledger.learning!==undefined&&!learningValid(ledger.learning))fail();
 if(ledger.practiceCheck!==undefined&&!practiceCheckValid(ledger.practiceCheck))fail();
 if(ledger.loadSteps!==undefined&&!loadStepPreferenceValid(ledger.loadSteps))fail();
 if(ledger.checks!==undefined){if(!obj(ledger.checks)||Object.keys(ledger.checks).length>10000)fail();for(const [d,check] of Object.entries(ledger.checks)){if(!date(d)||!obj(check)||!Array.isArray(check.answers)||check.answers.length!==5||check.answers.some(x=>!['y','n'].includes(x))||typeof check.medicalRestriction!=='boolean'||(check.painConcern!==undefined&&typeof check.painConcern!=='boolean')||(check.returningAfterBreak!==undefined&&typeof check.returningAfterBreak!=='boolean')||(check.returningBreakWeeks!==undefined&&(![1,2,4].includes(check.returningBreakWeeks)||check.returningAfterBreak!==true))||(check.baseLevel!==undefined&&!['','G','Y','R'].includes(check.baseLevel))||(check.sportChange!==undefined&&!['near','today'].includes(check.sportChange))||(check.sportChange==='near'&&check.level==='G')||(check.sportChange==='today'&&['G','Y'].includes(check.level))||typeof check.cleared!=='boolean'||!['','G','Y','R'].includes(check.level)||check.cleared&&(check.medicalRestriction||check.painConcern===true||check.answers[4]==='y'||!check.level))fail();}}
 const sessions=new Map();let previous=null;
 for(const p of ledger.plans){
  if(!obj(p)||typeof p.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(p.id)||(syntheticOnly&&p.id!=='synthetic-preview')||(excludeSynthetic&&p.id==='synthetic-preview')||!integer(p.version,1,100)||!date(p.effective)||p.developmentOnly!==true||!Array.isArray(p.weeks)||p.weeks.length!==12||!Array.isArray(p.profile?.days)||p.profile.days.length<1||p.profile.days.length>6||new Set(p.profile.days).size!==p.profile.days.length||p.profile.days.some(d=>!WEEKDAYS.includes(d))||new Date(p.effective+'T12:00:00Z').getUTCDay()!==1)fail();
  try{if(!same(p.profile,normalizeSchedule(p.profile)))fail();}catch{fail();}
  if(p.preparationSchema!==undefined&&p.preparationSchema!==1)fail();
  if(p.equipmentSchema!==undefined&&(p.equipmentSchema!==2||!Array.isArray(p.equipment)))fail();
  if(p.motionSafetySchema!==undefined&&p.motionSafetySchema!==1)fail();
  if(p.doseTierSchema!==undefined&&![1,2].includes(p.doseTierSchema))fail();
  if(p.phasePolicy!==undefined&&p.phasePolicy!==1)fail();
  if(p.continuesFrom!==undefined&&!integer(p.continuesFrom,2,12))fail();
 if(p.noviceBarbellSchema!==undefined&&p.noviceBarbellSchema!==1)fail();
 if(p.coachAdjustments!==undefined&&(!validCoachEdits(p.coachAdjustments)||p.coachAdjustments.some(e=>!p.weeks.some(w=>w?.phase!=='recovery'&&Array.isArray(w?.sessions)&&w.sessions.some(s=>s?.date===e.date&&Array.isArray(s.blocks)&&s.blocks.some(b=>b?.id===(e.replacement||e.exerciseId)))))))fail();
 if(p.coachAmendment!==undefined){const a=p.coachAmendment;
  if(!obj(a)||Object.keys(a).sort().join(',')!=='baseAssignment,baseManifestSha256,baseRef,baseSourceCommit,from,reason'||typeof a.baseAssignment!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(a.baseAssignment)||typeof a.baseRef!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(a.baseRef)||!/^[a-f0-9]{40}$/.test(a.baseSourceCommit)||!/^[a-f0-9]{64}$/.test(a.baseManifestSha256)||!date(a.from)||a.from<p.effective||a.from>add(p.effective,83)||!['equipment','training-review','visit-workload','time'].includes(a.reason)||!Array.isArray(p.coachAdjustments)||p.coachAdjustments.length!==1||p.coachAdjustments[0].date!==a.from)fail();
 }

  if(p.equipment!==undefined&&(!Array.isArray(p.equipment)||new Set(p.equipment).size!==p.equipment.length||p.equipment.some(e=>!equipmentIds.includes(e))))fail();
  if(p.coachSource!==undefined){const c=p.coachSource,uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
   if(syntheticOnly||!obj(c)||Object.keys(c).sort().join(',')!=='assignment,manifestSha256,ref,remoteEffective,remoteId,remoteVersion,sourceCommit,team'||!uuid(c.assignment)||!uuid(c.team)||!/^[-a-zA-Z0-9_]{1,64}$/.test(c.remoteId)||!integer(c.remoteVersion,1,100)||c.ref!==c.remoteId+'-v'+c.remoteVersion||c.remoteEffective!==p.effective||!/^[a-f0-9]{64}$/.test(c.manifestSha256)||!/^[a-f0-9]{40}$/.test(c.sourceCommit)||!date(p.activeFrom)||p.activeFrom<p.effective||p.activeFrom>add(p.effective,83))fail();
   if(p.coachAmendment&&p.activeFrom!==p.coachAmendment.from)fail();
   if(p.coachEndedFrom!==undefined&&(!date(p.coachEndedFrom)||p.coachEndedFrom<p.activeFrom))fail();
  }else if(p.activeFrom!==undefined||p.coachEndedFrom!==undefined)fail();
  if(previous?(p.id!==previous.id||p.version!==previous.version+1||adaptiveActiveFrom(p)<=adaptiveActiveFrom(previous)):p.version!==1)fail();
  p.weeks.forEach((w,i)=>{if(w.week!==i+1||!Array.isArray(w.sessions)||w.sessions.length!==p.profile.days.length||new Set(w.sessions.map(s=>s.day)).size!==w.sessions.length)fail();
   for(const s of w.sessions){if(!p.profile.days.includes(s.day)||s.date!==add(p.effective,i*7+WEEKDAYS.indexOf(s.day))||s.id!==p.id+'-v'+p.version+'-'+s.date||sessions.has(s.id)||!integer(s.minutes,20,90)||s.minutes!==p.profile.minutes[s.day]||!integer(s.plannedMinutes,1,s.minutes)||!integer(s.warmUpMinutes,1,20)||!integer(s.coolDownMinutes,1,20)||!integer(s.setupBufferMinutes,0,20))fail();
    if(p.preparationSchema===1)preparationValid(s);blocksValid(s.blocks,p);if(s.plannedMinutes!==s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((sum,b)=>sum+b.minutes,0))fail();sessions.set(s.id,{s,p});}
  });previous=p;
 }
 for(const [id,r] of Object.entries(ledger.sessions)){
  const original=sessions.get(id);if(!original||!obj(r)||id!==r.id||r.date!==original.s.date||!same(r.plan,adaptivePlanIdentity(original.p))||!['started','stopped','completed'].includes(r.status)||!['G','Y','R'].includes(r.readiness)||!obj(r.dose)||!obj(r.sets)||!obj(r.blocks))fail();
  const current=adaptivePlanForDate(ledger,r.date);if(current?.version!==r.plan.version||current?.id!==r.plan.id)fail();
  const expected=original.s,dose=r.dose;if(dose.id!==id||dose.date!==r.date||!['normal','reduced','recovery'].includes(dose.actualDose))fail();if(original.p.preparationSchema===1)preparationValid(dose);blocksValid(dose.blocks,original.p);if(!practiceValid(r))fail();
  if(dose.returningAfterBreak!==undefined&&(dose.returningAfterBreak!==true||dose.actualDose!=='reduced'||dose.blocks.some(b=>b.sets&&b.sets>Math.max(1,Math.ceil((expected.blocks.find(x=>x.id===b.id)?.sets||0)/2)))))fail();
  // Kit taken: a stand-in for today only. The record may differ from the plan's session in the declared exercises
  // alone, each stand-in must pass the record-level rule, and only a normal day that is not a short session may hold any.
  let planned=expected;
  if(r.swaps!==undefined){
   if(!Array.isArray(r.swaps)||!r.swaps.length||r.swaps.length>KIT_SWAPS_MOST||dose.actualDose!=='normal'||r.short!==undefined||!Array.isArray(dose.blocks)||dose.blocks.length!==expected.blocks.length)fail();
   const blocks=expected.blocks.slice();
   for(const x of r.swaps){
    if(!obj(x)||Object.keys(x).sort().join(',')!=='from,to'||typeof x.from!=='string'||typeof x.to!=='string')fail();
    const k=expected.blocks.findIndex(b=>b.id===x.from);
    if(k<0||blocks[k]!==expected.blocks[k]||dose.blocks[k]?.id!==x.to||!kitSwapValid(expected.blocks[k],dose.blocks[k],expected,original.p))fail();
    blocks[k]=dose.blocks[k];
   }
   planned={...expected,blocks};
  }
  if(dose.actualDose==='normal'&&(r.readiness!=='G'||!same(dose,{...planned,actualDose:'normal'})))fail();
  if(dose.actualDose==='reduced'&&(r.readiness!=='Y'||dose.stress==='hard'||!integer(dose.plannedMinutes,1,expected.plannedMinutes)||dose.blocks.some(b=>['power','interval'].includes(b.kind)||b.effort.method==='rir'&&b.effort.min<4||!expected.blocks.some(x=>x.id===b.id&&b.minutes<=x.minutes&&(b.sets??0)<=(x.sets??0)&&(b.restSeconds??0)>=(x.restSeconds??0)&&same(b.reps??null,x.reps??null)&&(original.p.preparationSchema!==1||same(b.rampPrep??null,x.rampPrep??null)&&b.setupSeconds===x.setupSeconds&&b.loadingIntent===x.loadingIntent)))))fail();
  if(dose.actualDose==='reduced'&&original.p.preparationSchema===1&&!same(dose.warmUpSteps,expected.warmUpSteps))fail();
  if(dose.actualDose==='recovery'&&(r.readiness!=='R'||dose.stress!=='easy'||!integer(dose.plannedMinutes,1,expected.minutes)||dose.blocks.some(b=>!['mobility','aerobic'].includes(b.kind)||b.sets||b.intervals)))fail();
  // Reuse actual log validators; never trust arbitrary keys inside a backup.
  let copy={...ledger,sessions:{[id]:{...r,status:'started',sets:{},blocks:{}}}};
  for(const [k,v] of Object.entries(r.sets)){if(!obj(v)||k!==v.exerciseId+':'+v.index)fail();copy=logAdaptiveSet(copy,id,{...v,kg:v.weight},{restoring:true});}
  let legacyIntervals=false;
  for(const [k,v] of Object.entries(r.blocks)){
   if(!obj(v))fail();const b=dose.blocks.find(x=>x.id===k);if(!b)fail();
   if(b.intervals&&v.intervals!==undefined){if(!obj(v.intervals)||!Object.keys(v.intervals).length)fail();if(v.legacyElapsed!==undefined){const old=v.legacyElapsed;if(!obj(old)||!Number.isFinite(old.seconds)||old.seconds<=0||old.seconds>7200||typeof old.completed!=='boolean'||Object.keys(old).some(key=>!['seconds','completed'].includes(key)))fail();copy.sessions[id].blocks[k]=old;}for(const [index,row] of Object.entries(v.intervals)){if(!obj(row)||String(row.index)!==index)fail();copy=logAdaptiveInterval(copy,id,{...row,exerciseId:k});}if(!same(copy.sessions[id].blocks[k],v))fail();}
   else if(b.intervals){if(!Number.isFinite(v.seconds)||v.seconds<=0||v.seconds>7200||typeof v.completed!=='boolean'||Object.keys(v).some(key=>!['seconds','completed'].includes(key)))fail();legacyIntervals=true;copy.sessions[id].blocks[k]=v;}
   else copy=logAdaptiveBlock(copy,id,{...v,exerciseId:k});
  }
  if(r.status==='completed'){
   if(!legacyIntervals)completeAdaptiveSession(copy,id);
   else{ // Preserve old aggregate-only completed records, without claiming a verified interval dose.
    for(const b of dose.blocks){if(b.sets&&r.practice&&Object.hasOwn(r.practice,b.id))continue;if(b.sets){for(let i=0;i<b.sets;i++)if(!copy.sessions[id].sets[b.id+':'+i]?.completed)fail();}else if(!copy.sessions[id].blocks[b.id]?.completed)fail();}
   }
  }
  if(r.status==='stopped'&&!['fatigue','pain','illness','time','other'].includes(r.stopReason))fail();
  // A short session's mark must be the one the day's own dose gives; nothing else may sit there.
  if(r.short!==undefined&&!shortMarkValid(r.short,dose))fail();
 }
 return ledger;
}

export function validateAdaptiveBackup(value){
 if(!obj(value)||value.schema!==1||!integer(value.revision,1,1000000)||!obj(value.ledger))fail();
 if(JSON.stringify(value).length>12_000_000)fail();
 validateAdaptiveLedger(value.ledger,{excludeSynthetic:true});
 return value;
}
