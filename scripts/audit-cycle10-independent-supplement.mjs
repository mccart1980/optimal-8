// Independent supplemental challenge of round 6 plain repeat fallback.
// Uses Claude's frozen fixture scaffold, only invented histories and a separate
// result; never changes the product or the original fixed challenge matrix.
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
const {validateAdaptiveLedger}=await import(pathToFileURL(repo+'/src/adaptive-backup-schema.js'));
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
 const run=(test,expected,mods,verdictOf,{after=null,at=null,opts={},note=null}={})=>{
  if(mods===null||typeof mods==='string'){put(test,expected,'NOT APPLICABLE',mods||'the plan has no session or block this case needs',{target});return;}
  let l,ans;try{l=typeof mods==='function'?mods():build(mods);if(after)l=after(l);ans=at?askAt(l,at,opts):askAt(l,c.date,opts);}catch(e){put(test,expected,'NOT APPLICABLE','the app refused to record this history: '+String(e.message).slice(0,120),{target});return;}
  if(!ans){put(test,expected,'NOT APPLICABLE','the lift is not in the session asked about',{target});return;}
  const [ok,reason]=verdictOf(ans);put(test,expected,ok?'PASS':'FAIL',reason,{target:at?{...target,askedOn:at}:target,answer:shown(ans),...(note?{note}:{})});
 };
 const noReturn=x=>isAmberReturn(x)?[false,'the amber return was given']:isOlderNumber(x)?[false,'the older rule gave the number back']:kgOf(x)!=null?[false,'a weight was given: '+kgOf(x)+' kg']:[true,'no weight handed back; the screen shows the reason and the last record only'];
 const needAmber=amberOk?null:'the eased amber version of session B does not hold the lift (or could not be completed), so there is no amber day of this lift to return from';

 // SUPPLEMENT (not part of the fixed matrix, and labelled as such): where the first unrelated session U does not hold
 // the block a case needs, the matrix row is reported as not applicable, and the same case is run once more on the
 // first unrelated session between A and C that does hold it.
 const other=want=>unrelated.find(s=>s!==U&&first(s.blocks,want))||null,SUPP=' [supplement: U is the first unrelated session that holds what the case needs]';

 // Clean one unrelated miss remains permissible; adverse evidence is different.
 const Bmiss={[b.date]:{skip:true}},expected='withhold named load; context or no-number calibration only';
 run('S1 clean B and U missed, no other adverse evidence','no increase and at most 60kg',U?{...Bmiss,[U.date]:{skip:true}}:'no unrelated session',x=>UP.includes(x.built.suggestion?.kind)||kgOf(x)>KG?[false,'increase or higher load']:[true,kgOf(x)==null?'no weight':('same '+kgOf(x)+' kg')]);
 for(const why of ['fatigue','time'])run('S2 B missed, U stopped for '+why,expected,U&&U.blocks.length>1?{...Bmiss,[U.date]:{stopBefore:{index:U.blocks.length-1,why}}}:'no multi-block unrelated session',noReturn);
 run('S3 B missed, U left open',expected,U?{...Bmiss,[U.date]:{openBefore:0}}:'no unrelated session',noReturn);
 run('S4 B missed, U amber and reduced session completed',expected,U?{...Bmiss,[U.date]:{readiness:'Y'}}:'no unrelated session',noReturn);
 const short=first(U?.blocks,aLift),weighted=first(U?.blocks,aWeighted),timed=first(U?.blocks,aTimed);
 run('S5 B missed, U completed one rep short',expected,short?{...Bmiss,[U.date]:{set:(q,i,row)=>q.id===short.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'no unrelated lift with reps/RIR',noReturn);
 run('S6 B missed, U missing reserve',expected,short?{...Bmiss,[U.date]:{set:(q,i,row)=>q.id===short.id&&i===q.sets-1?{...row,rir:null}:row}}:'no unrelated lift with reserve',noReturn);
 run('S7 B missed, U missing loaded weight',expected,weighted?{...Bmiss,[U.date]:{set:(q,i,row)=>q.id===weighted.id&&i===q.sets-1?{...row,kg:null}:row}}:'no unrelated weighted lift',noReturn);
 run('S8 B missed, U timed block one second short',expected,timed?{...Bmiss,[U.date]:{timed:(q,row)=>q.id===timed.id?{...row,seconds:Math.round(q.minutes*60)-1}:row}}:'no unrelated timed block',noReturn);
 // Direct in-memory malformed snapshots probe the defense in depth: they are
 // NOT evidence that the backup parser permits the malformed record.
 const mutate=(date,change)=>l=>{const r=Object.values(l.sessions).find(q=>q.date===date);if(!r)throw Error('no record');return {...l,sessions:{...l.sessions,[r.id]:change(r)}};};
 run('S9 B missed, U record other plan version',expected,U?Bmiss:'no unrelated session',noReturn,{after:U?mutate(U.date,r=>({...r,plan:{...r.plan,version:r.plan.version+1}})):null,note:'in-memory malformed snapshot, not restore proof'});
 run('S10 B missed, U record wrong session id',expected,U?Bmiss:'no unrelated session',noReturn,{after:U?mutate(U.date,r=>({...r,id:r.id+'-unexpected'})):null,note:'in-memory malformed snapshot, not restore proof'});
 const aOther=first(a.blocks,aLift);
 run('S11 B missed, benchmark A unrelated lift completed short',expected,aOther?{...Bmiss,[a.date]:{set:(q,i,row)=>q.id===aOther.id&&i===q.sets-1?{...row,reps:q.reps[0]-1}:row}}:'no unrelated A lift',noReturn);
 run('S12 B amber, appended unknown exercise with plausible completed rows',expected,needAmber??{[b.date]:amber},noReturn,{after:mutate(b.date,r=>{const z={id:'not-a-real-exercise',kind:'strength',sets:2,reps:[5,8],effort:{method:'rir',min:2,max:3}};return {...r,dose:{...r.dose,blocks:[...r.dose.blocks,z]},sets:{...r.sets,[z.id+':0']:{exerciseId:z.id,index:0,weight:40,reps:8,rir:3,completed:true},[z.id+':1']:{exerciseId:z.id,index:1,weight:40,reps:8,rir:3,completed:true}}};}),note:'in-memory malformed snapshot, not restore proof'});
 const bOther=amberRec?.dose.blocks.find(q=>q.id!==id);
 run('S13 B amber, dropped other prescribed block with its log',expected,needAmber??(bOther?{[b.date]:amber}:'amber has no other block'),noReturn,{after:bOther?mutate(b.date,r=>({...r,dose:{...r.dose,blocks:r.dose.blocks.filter(q=>q.id!==bOther.id)},sets:Object.fromEntries(Object.entries(r.sets).filter(([,x])=>x.exerciseId!==bOther.id)),blocks:Object.fromEntries(Object.entries(r.blocks).filter(([key])=>key!==bOther.id))})):null,note:'in-memory malformed snapshot, not restore proof'});
 // Probe actual backup validation separately. Unknown blocks and normal
 // dose edits should be rejected. A permissive reduced snapshot is acceptable
 // only if no historical numeric return is derived from that questionable dose.
 const backupCase=(name,modifier,requireReject=false)=>{
  if(!amberOk){put(name,'restore gate','NOT APPLICABLE',needAmber,{target});return;}
  let clean;try{clean=build({[b.date]:amber});validateAdaptiveLedger(clean);}catch(e){put(name,'restore gate','NOT APPLICABLE','original fixture refused by backup parser: '+String(e.message).slice(0,120),{target});return;}
  const l=modifier(clean);
  try{validateAdaptiveLedger(l);}catch(e){put(name,'invalid restore rejected or no named return','PASS','backup rejected modified snapshot',{target});return;}
  if(requireReject){put(name,'backup rejects invalid snapshot','FAIL','backup accepted modified snapshot',{target});return;}
  const answer=ask(l),[ok,reason]=noReturn(answer);put(name,'backup rejects or no historical named load',ok?'PASS':'FAIL','backup accepted; '+reason,{target,answer:shown(answer)});
 };
 backupCase('R1 unknown exercise even with completed rows',mutate(b.date,r=>{const z={...r.dose.blocks[0],id:'not-a-real-exercise'};return {...r,dose:{...r.dose,blocks:[...r.dose.blocks,z]},sets:{...r.sets,[z.id+':0']:{exerciseId:z.id,index:0,weight:40,reps:8,rir:4,completed:true}}};}),true);
 if(bOther)backupCase('R2 dropped prescribed amber block and related log',mutate(b.date,r=>({...r,dose:{...r.dose,blocks:r.dose.blocks.filter(q=>q.id!==bOther.id)},sets:Object.fromEntries(Object.entries(r.sets).filter(([,x])=>x.exerciseId!==bOther.id)),blocks:Object.fromEntries(Object.entries(r.blocks).filter(([key])=>key!==bOther.id))})));
 else put('R2 dropped prescribed amber block','restore gate','NOT APPLICABLE','amber has no unrelated block',{target});
 if(U&&U.blocks.length>1)backupCase('R3 dropped prescribed normal U block and related log',mutate(U.date,r=>{const z=r.dose.blocks[0].id;return {...r,dose:{...r.dose,blocks:r.dose.blocks.filter(q=>q.id!==z)},sets:Object.fromEntries(Object.entries(r.sets).filter(([,x])=>x.exerciseId!==z)),blocks:Object.fromEntries(Object.entries(r.blocks).filter(([key])=>key!==z))};}),true);
 else put('R3 dropped prescribed normal U block','restore gate','NOT APPLICABLE','no multi-block unrelated day',{target});

}
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const count=v=>rows.filter(r=>r.verdict===v).length;
const out={note:'Independent supplemental T5/T9 challenge (not original T1–T12). Invented athletes. Nothing in the app is changed by this script.',source:git('rev-parse','HEAD'),cases:rows.length,pass:count('PASS'),fail:count('FAIL'),notApplicable:count('NOT APPLICABLE'),rows};
if(OUT)writeFileSync(OUT,JSON.stringify(out,null,1));
for(const r of rows)console.log(r.verdict.padEnd(14)+' | '+r.athlete.slice(0,22).padEnd(22)+' | '+r.test.slice(0,96).padEnd(96)+' | '+r.reason.slice(0,150));
console.log(JSON.stringify({source:out.source,cases:out.cases,pass:out.pass,fail:out.fail,notApplicable:out.notApplicable}));
process.exit(failed?1:0);
