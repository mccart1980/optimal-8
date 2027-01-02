// Independent proof of the exact installed-source rollback parser. Invented records only.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {register} from 'node:module';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,stopAdaptiveSession}=await import('../src/adaptive-ledger.js');
const {markAdaptiveShort,finishAdaptiveShort}=await import('../src/adaptive-records.js');
const {validateAdaptiveLedger}=await import('../src/adaptive-backup-schema.js');
const {shortPlan,shortSessionDone}=await import('../src/adaptive-short-session.js');

const oldRoot=process.argv[2];if(!oldRoot)throw Error('Pass the exact prior source checkout.');
const {validateAdaptiveLedger:oldValidate}=await import(pathToFileURL(join(oldRoot,'src/adaptive-backup-schema.js')).href);
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'short-rollback',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}};
const base=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
const selected=adaptiveDay(base,start).session.id;
function block(l,b){
 if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=logAdaptiveInterval(l,selected,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});return l;}
 if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,selected,{exerciseId:b.id,index:i,kg:b.unloaded?null:60,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});return l;}
 return logAdaptiveBlock(l,selected,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
}
const results=[];
for(const readiness of ['G','Y','R']){
 const started=beginAdaptiveSession(base,start,{today:start,readiness,cleared:true});
 const dose=started.sessions[selected].dose;if(!shortPlan(dose))continue;
 const open=markAdaptiveShort(started,selected),r=open.sessions[selected];
 let kept=open;for(const b of r.dose.blocks.slice(0,r.short.keep))kept=block(kept,b);
 const complete=finishAdaptiveShort(kept,selected),abandoned=stopAdaptiveSession(open,selected,'time');
 for(const [caseName,ledger] of [['open',open],['finished',complete],['abandoned',abandoned]]){
  const record=ledger.sessions[selected],before=JSON.stringify(ledger);
  validateAdaptiveLedger(ledger);oldValidate(ledger);
  assert.equal(JSON.stringify(ledger),before,'Validators mutated record');
  assert.deepEqual(record.dose,dose,'Short record changed its prescribed dose');
  assert.equal(shortSessionDone(record),caseName==='finished');
  if(caseName==='finished')assert.deepEqual([record.status,record.stopReason],['stopped','time']);
  results.push({readiness,case:caseName,priorParserAccepted:true,status:record.status});
 }
}
assert.ok(results.length>=3,'No short session cases');
console.log(JSON.stringify({priorSourceAccepted:results.length,results}));
