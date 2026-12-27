// Reproducible synthetic Z1/Z2 regression audit. Compare exact prior
// Cycle 2 and final frozen Cycle 3 trees with the working generator.
import { createAdaptivePrescription as current } from '../src/adaptive-prescription-core.js';
import { writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const repo=fileURLToPath(new URL('../',import.meta.url)),git=(...a)=>execFileSync('git',a,{cwd:repo,encoding:'utf8'}).trim();
const oldRef='f6ffc8ad25dbcd59061219bb12ff7b669753aabe',priorRef='fc2e3955138cb8edaad1be6ae15e360aa55d4e05';
const temp=mkdtempSync(join(tmpdir(),'fighter-z-audit-'));
const imports=async(ref,key)=>{const dir=join(temp,key);const {mkdirSync}=await import('node:fs');mkdirSync(dir);writeFileSync(join(dir,'package.json'),'{"type":"module"}');for(const file of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(dir,file),execFileSync('git',['show',ref+':src/'+file],{cwd:repo,maxBuffer:1024*1024}));return {create:(await import(pathToFileURL(join(dir,'adaptive-prescription-core.js')))).createAdaptivePrescription,gear:(await import(pathToFileURL(join(dir,'adaptive-catalog.js')))).equipmentIds};};
const old=await imports(oldRef,'old'),prior=await imports(priorRef,'prior');
const full=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space','legcurl','pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready'];
const daySets=[['tue','thu','sat'],['mon','tue','thu','sat'],['mon','wed','fri','sat'],['mon','tue','wed','thu','fri','sat']];
const sports=[['hard2',{tue:'hard',thu:'hard'}],['hard2mod',{tue:'hard',thu:'hard',sat:'moderate'}],['moderate2',{tue:'moderate',thu:'moderate'}]];
const raw={id:'z1z2',version:1,start:'2026-12-28',age:30};
const generate=x=>[old.create({...x,equipment:x.equipment.filter(e=>old.gear.includes(e))}),prior.create({...x,equipment:x.equipment.filter(e=>prior.gear.includes(e))}),current(x)];
const bs=w=>w.sessions.flatMap(s=>s.blocks),name=['old','prior','current'];
const keys=['neck-gentle','rear-foot-split','copenhagen-knee','legcurl','face-pull','floor-calf'];
const fighter={cases:0,groups:{},newPrimaryLoss:0,neckUnsafe:0,neckOverTwo:0,neckRecovery:0,time:0};
const weekdays=['mon','tue','wed','thu','fri','sat','sun'],near=(a,b)=>[0,1,6].includes(Math.abs(weekdays.indexOf(a)-weekdays.indexOf(b)));
for(const [sport,combat] of sports)for(const days of daySets)for(const minutes of [30,45,60,90])for(const experience of ['some','experienced'])for(const priority of ['balanced','strength']){
 const x={...raw,days,minutes,experience,priority,equipment:full,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,60]))},plans=generate(x);fighter.cases++;
 const group=fighter.groups[sport]??={cases:0,old:{},prior:{},current:{},cycleOld:{},cyclePrior:{},cycleCurrent:{},profilesWithMoreDistinct:0,profilesWithFewerDistinct:0};group.cases++;
 for(let n=0;n<3;n++)for(const id of keys){
  group[name[n]][id]=(group[name[n]][id]||0)+Number(bs(plans[n].weeks[4]).some(b=>b.id===id));
  const cycle=group['cycle'+name[n][0].toUpperCase()+name[n].slice(1)];
  cycle[id]=(cycle[id]||0)+plans[n].weeks.filter(w=>w.phase!=='recovery').reduce((a,w)=>a+Number(bs(w).some(b=>b.id===id)),0);
 }
 const distinct=p=>keys.filter(id=>p.weeks.some(w=>w.phase!=='recovery'&&bs(w).some(b=>b.id===id))).length;
 if(distinct(plans[2])>distinct(plans[1]))group.profilesWithMoreDistinct++;
 if(distinct(plans[2])<distinct(plans[1]))group.profilesWithFewerDistinct++;
 for(const w of plans[2].weeks){const orig=plans[1].weeks[w.week-1];const neck=bs(w).filter(b=>b.id==='neck-gentle');if(neck.length>2)fighter.neckOverTwo++;if(w.phase==='recovery'&&neck.length)fighter.neckRecovery++;
  for(const s of w.sessions){if(s.plannedMinutes>s.minutes)fighter.time++;if(s.blocks.some(b=>b.id==='neck-gentle')&&Object.keys(combat).some(d=>combat[d]==='hard'&&near(d,s.day)))fighter.neckUnsafe++;
   for(const b of orig.sessions.find(t=>t.day===s.day).blocks.filter(b=>b.kind==='strength'&&!b.unloaded&&['back-squat','trap-deadlift','bench','chest-row','goblet','rdl','db-rdl','flat-db','incline-db'].includes(b.id)))if((s.blocks.find(v=>v.id===b.id)?.sets||0)<b.sets)fighter.newPrimaryLoss++;
  }
 }
}
const power={cases:0,oldToPriorDown:0,oldToCurrentDown:0,priorToCurrentDown:0,priorToCurrentUp:0,oldBestSum:0,priorBestSum:0,currentBestSum:0,time:0,unsafe:0,foundationLoss:0,examples:[]};
const gear=[['space','landing-ready'],['medball','wall','space'],['dumbbells','bench-flat','space','landing-ready'],full,['barbell','rack','push-press-ready','barbell-technique-ready','space'],['barbell','rack','bench-flat','push-press-ready','barbell-technique-ready'],['barbell','rack','push-press-ready','barbell-technique-ready'],['space','fast-stand-ready']];
const maxReps=p=>Math.max(...p.weeks.filter(w=>w.phase!=='recovery').map(w=>bs(w).filter(b=>b.kind==='power'&&!b.techniqueOnly).reduce((n,b)=>n+b.sets*b.reps[1]*(b.unilateral?2:1),0)));
for(const days of [['mon'],['mon','thu'],['mon','wed','fri'],['mon','tue','thu','sat']])for(const equipment of gear)for(const experience of ['some','experienced'])for(const [sport,combat] of [['none',{}],['hard1',{sat:'hard'}],['hard2',{tue:'hard',thu:'hard'}]]){
 const x={...raw,days,minutes:30,experience,priority:'power',equipment,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,60]))},plans=generate(x),[a,b,c]=plans.map(maxReps);power.cases++;power.oldBestSum+=a;power.priorBestSum+=b;power.currentBestSum+=c;if(b<a)power.oldToPriorDown++;if(c<a)power.oldToCurrentDown++;if(c<b){power.priorToCurrentDown++;if(power.examples.length<8)power.examples.push({days,equipment,experience,sport,a,b,c});}if(c>b)power.priorToCurrentUp++;
 for(const w of plans[2].weeks)for(const s of w.sessions){if(s.plannedMinutes>s.minutes)power.time++;if(s.blocks.some(b=>b.kind==='power')&&(w.phase==='recovery'||Object.keys(combat).some(d=>combat[d]==='hard'&&near(d,s.day))))power.unsafe++;
 const previous=plans[1].weeks[w.week-1].sessions.find(t=>t.day===s.day);for(const pattern of ['push','pull','trunk'])if(previous.blocks.some(b=>b.pattern===pattern)&&!s.blocks.some(b=>b.pattern===pattern))power.foundationLoss++;
 }
}
const result={oldRef,oldTree:git('rev-parse',oldRef+'^{tree}'),priorRef,priorTree:git('rev-parse',priorRef+'^{tree}'),currentTree:git('rev-parse','HEAD^{tree}'),worktreeDirty:!!git('status','--short'),fighter,power};
console.log(JSON.stringify(result,null,2));const out=process.argv[2];if(out)writeFileSync(out,JSON.stringify(result,null,2));rmSync(temp,{recursive:true,force:true});
