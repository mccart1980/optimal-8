// Versioned single-record persistence proof on the actual storage abstraction.
// Fictional development data is deliberately outside the athlete backup keys.
import {emptyAdaptiveLedger,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession} from './adaptive-ledger.js';
import {ADAPTIVE_CATALOG} from './adaptive-prescription.js';
import {WEEKDAYS} from './adaptive-schedule.js';
export const ADAPTIVE_DEV_KEY='optimal-fighter-dev-adaptive-v1';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fail=()=>{throw Error('Invalid adaptive workout records; the saved copy has not been replaced.');};
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const known=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
function blocksValid(blocks){
 if(!Array.isArray(blocks)||!blocks.length||blocks.length>20||new Set(blocks.map(b=>b?.id)).size!==blocks.length)fail();
 for(const b of blocks){const e=known.get(b?.id);if(!e||b.library!==e.name||b.kind!==e.kind||b.pattern!==e.pattern||b.clip!==e.clip||!integer(b.minutes,1,90)||!obj(b.effort))fail();
  if(b.sets!==undefined&&(!integer(b.sets,1,10)||!integer(b.restSeconds,60,300)||!(Array.isArray(b.reps)&&b.reps.length===2&&b.reps.every(x=>integer(x,1,100))&&b.reps[0]<=b.reps[1]||integer(b.holdSeconds,1,300)||integer(b.distanceM,1,500))))fail();
  if(b.intervals&&(!integer(b.intervals.count,1,10)||!integer(b.intervals.workSeconds,1,600)||!integer(b.intervals.restSeconds,1,600)))fail();
 }
}
export function validateAdaptiveLedger(ledger,{syntheticOnly=false}={}){
 if(!obj(ledger)||ledger.schema!==1||!Array.isArray(ledger.plans)||ledger.plans.length>100||!obj(ledger.sessions)||Object.keys(ledger.sessions).length>10000)fail();
 const sessions=new Map();let previous=null;
 for(const p of ledger.plans){
  if(!obj(p)||typeof p.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(p.id)||syntheticOnly&&p.id!=='synthetic-preview'||!integer(p.version,1,100)||!date(p.effective)||p.developmentOnly!==true||!Array.isArray(p.weeks)||p.weeks.length!==12||!Array.isArray(p.profile?.days)||p.profile.days.length<1||p.profile.days.length>6||new Set(p.profile.days).size!==p.profile.days.length||p.profile.days.some(d=>!WEEKDAYS.includes(d))||new Date(p.effective+'T12:00:00Z').getUTCDay()!==1)fail();
  if(previous?(p.id!==previous.id||p.version!==previous.version+1||p.effective<=previous.effective):p.version!==1)fail();
  p.weeks.forEach((w,i)=>{if(w.week!==i+1||!Array.isArray(w.sessions)||w.sessions.length!==p.profile.days.length||new Set(w.sessions.map(s=>s.day)).size!==w.sessions.length)fail();
   for(const s of w.sessions){if(!p.profile.days.includes(s.day)||s.date!==add(p.effective,i*7+WEEKDAYS.indexOf(s.day))||s.id!==p.id+'-v'+p.version+'-'+s.date||sessions.has(s.id)||!integer(s.minutes,30,90)||!integer(s.plannedMinutes,1,s.minutes)||!integer(s.warmUpMinutes,1,20)||!integer(s.coolDownMinutes,1,20)||!integer(s.setupBufferMinutes,0,20))fail();
    blocksValid(s.blocks);if(s.plannedMinutes!==s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((sum,b)=>sum+b.minutes,0))fail();sessions.set(s.id,{s,p});}
  });previous=p;
 }
 for(const [id,r] of Object.entries(ledger.sessions)){
  const original=sessions.get(id);if(!original||!obj(r)||id!==r.id||r.date!==original.s.date||!same(r.plan,{id:original.p.id,version:original.p.version,effective:original.p.effective})||!['started','stopped','completed'].includes(r.status)||!['G','Y','R'].includes(r.readiness)||!obj(r.dose)||!obj(r.sets)||!obj(r.blocks))fail();
  const expected=original.s,dose=r.dose;if(dose.id!==id||dose.date!==r.date||!['normal','reduced','recovery'].includes(dose.actualDose))fail();blocksValid(dose.blocks);
  if(dose.actualDose==='normal'&&(r.readiness!=='G'||!same(dose,{...expected,actualDose:'normal'})))fail();
  if(dose.actualDose==='reduced'&&(r.readiness!=='Y'||dose.blocks.some(b=>['power','interval'].includes(b.kind)||!expected.blocks.some(x=>x.id===b.id&&b.minutes<=x.minutes&&(b.sets??0)<=(x.sets??0)))))fail();
  if(dose.actualDose==='recovery'&&(r.readiness!=='R'||dose.blocks.some(b=>!['mobility','aerobic'].includes(b.kind))))fail();
  // Reuse actual log validators; never trust arbitrary keys inside a backup.
  let copy={...ledger,sessions:{[id]:{...r,status:'started',sets:{},blocks:{}}}};
  for(const [k,v] of Object.entries(r.sets)){if(!obj(v)||k!==v.exerciseId+':'+v.index)fail();copy=logAdaptiveSet(copy,id,{...v,kg:v.weight});}
  for(const [k,v] of Object.entries(r.blocks)){if(!obj(v))fail();copy=logAdaptiveBlock(copy,id,{...v,exerciseId:k});}
  if(r.status==='completed')completeAdaptiveSession(copy,id);
  if(r.status==='stopped'&&!['fatigue','pain','illness','time','other'].includes(r.stopReason))fail();
 }
 return ledger;
}
const queues=new WeakMap();
export function createAdaptiveDevStore(storage){
 const read=async()=>{const row=await storage.get(ADAPTIVE_DEV_KEY);if(!row)return {revision:0,ledger:emptyAdaptiveLedger()};if(typeof row.value!=='string'||row.value.length>12_000_000)fail();const e=JSON.parse(row.value);if(!obj(e)||!integer(e.revision,1,1000000))fail();return {revision:e.revision,ledger:validateAdaptiveLedger(e.ledger,{syntheticOnly:true})};};
 return {read,save(next,expectedRevision){const snapshot=JSON.parse(JSON.stringify(next));const job=(queues.get(storage)||Promise.resolve()).then(async()=>{validateAdaptiveLedger(snapshot,{syntheticOnly:true});const old=await read();if(old.revision!==expectedRevision)throw Error('Test history changed. Reopen the panel before trying again.');const envelope={revision:old.revision+1,ledger:snapshot};const serialized=JSON.stringify(envelope);if(serialized.length>12_000_000)fail();await storage.set(ADAPTIVE_DEV_KEY,serialized);return envelope;});queues.set(storage,job.catch(()=>{}));return job;}};
}

// Browser development uses direct atomic localStorage (no volatile success
// fallback). Native development uses the same durable bridge as real logs.
export function currentAdaptiveDevStore(){
 const storage=window.storage;
 if(typeof storage?.transaction==='function')return createAdaptiveDevStore(storage);
 return createAdaptiveDevStore({async get(key){const value=window.localStorage.getItem(key);return value===null?null:{key,value};},async set(key,value){window.localStorage.setItem(key,value);}});
}
