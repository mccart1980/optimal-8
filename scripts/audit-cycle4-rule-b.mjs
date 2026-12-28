// Owner-authorised stricter Rule B. Synthetic checks only. No real data.
// Independent of the original broad matrix, specifically includes single
// light/moderate combat days around every hard-sparring weekday.
import {createAdaptivePrescription as current} from '../src/adaptive-prescription-core.js';
import {WEEKDAYS} from '../src/adaptive-schedule.js';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const repo=fileURLToPath(new URL('../',import.meta.url));
const git=(...a)=>execFileSync('git',a,{cwd:repo,encoding:'utf8'}).trim();
const refs={before:'b2899372feb1aa1215aaabc2df13b257ecd8a6eb',cycle3:'fc2e3955138cb8edaad1be6ae15e360aa55d4e05',older:'f6ffc8ad25dbcd59061219bb12ff7b669753aabe'};
const temp=mkdtempSync(join(tmpdir(),'rule-b-audit-'));
const imports=async(key)=>{const dir=join(temp,key);mkdirSync(dir);writeFileSync(join(dir,'package.json'),'{"type":"module"}');for(const name of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(dir,name),git('show',refs[key]+':src/'+name));return {make:(await import(pathToFileURL(join(dir,'adaptive-prescription-core.js')))).createAdaptivePrescription,ids:(await import(pathToFileURL(join(dir,'adaptive-catalog.js')))).equipmentIds};};
const before=await imports('before'),cycle3=await imports('cycle3'),older=await imports('older');
const full=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space','legcurl','pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready'];
const raw={id:'rule-b-diff',version:1,start:'2027-01-04',age:30,priority:'strength',experience:'experienced',equipment:full,minutes:90};
const primary=p=>p.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks.filter(b=>b.loadingIntent==='primary-strength').map(b=>({week:w.week,phase:w.phase,day:s.day,minutes:s.minutes,stress:s.stress,id:b.id,rest:b.restSeconds,prep:b.rampPrep.reduce((n,r)=>n+r.seconds,0)}))));
const day=(h,offset)=>WEEKDAYS[(WEEKDAYS.indexOf(h)+offset+7)%7];
const make=(raw,src)=>src.make({...raw,equipment:raw.equipment.filter(e=>src.ids.includes(e))});
const report={baseline:refs.before,baselineTree:git('rev-parse',refs.before+'^{tree}'),sourceTree:git('rev-parse','HEAD^{tree}'),worktreeDirty:!!git('status','--short'),grid:{profiles:0,sessions:0,priorQualify:0,currentQualify:0,priorBlocks:0,currentBlocks:0,invalid:0,addedHeavy:0,changesOutsideGuard:0,clearWindowChanged:0,twoHardChanged:0},ownerExamples:[],loadedFixtures:[]};
for(const h of WEEKDAYS){
 const sports=[{[h]:'hard'},...WEEKDAYS.filter(d=>d!==h).flatMap(d=>['light','moderate','hard'].map(l=>({[h]:'hard',[d]:l})))];
 for(const combat of sports)for(const days of [[day(h,3)],[day(h,4)],[day(h,3),day(h,5)],[day(h,2),day(h,4)]])for(const minutes of [45,60,90]){
  const x={...raw,days,minutes,combat,combatMinutes:Object.fromEntries(Object.entries(combat).map(([d,l])=>[d,l==='hard'?60:30]))};
  const p=current(x),q=make(x,before),b=primary(q),a=primary(p),g=report.grid;g.profiles++;g.sessions+=p.weeks.reduce((n,w)=>n+w.sessions.length,0);g.priorQualify+=Number(b.length>0);g.currentQualify+=Number(a.length>0);g.priorBlocks+=b.length;g.currentBlocks+=a.length;
  const clear=[-2,-1,1,2].every(offset=>!combat[day(h,offset)]||combat[day(h,offset)]==='none'),twoHard=Object.values(combat).filter(l=>l==='hard').length!==1;
  if(clear&&!twoHard&&JSON.stringify(p)!==JSON.stringify(q))g.clearWindowChanged++;
  if(twoHard&&JSON.stringify(p)!==JSON.stringify(q))g.twoHardChanged++;
  if(!b.length&&JSON.stringify(p)!==JSON.stringify(q))g.changesOutsideGuard++;
  for(const v of a){
   const gap=Math.abs(WEEKDAYS.indexOf(v.day)-WEEKDAYS.indexOf(h));
   if(!clear||twoHard||combat[v.day]||Math.min(gap,7-gap)<3||v.minutes!==90||v.stress!=='hard'||v.phase==='recovery'||v.rest<180||v.prep<300)g.invalid++;
   if(!b.some(w=>w.week===v.week&&w.day===v.day&&w.id===v.id))g.addedHeavy++;
  }
 }
}
for(const {days,combat,expected} of [
 {days:['wed'],combat:{sat:'hard',thu:'moderate'},expected:[]},
 {days:['wed'],combat:{sat:'hard',fri:'light'},expected:[]},
 {days:['mon','wed'],combat:{sat:'hard'},expected:['wed']},
 {days:['mon','wed'],combat:{fri:'hard'},expected:['mon']},
 {days:['mon','thu'],combat:{sat:'hard'},expected:[]},
 {days:['thu','sat'],combat:{mon:'hard'},expected:['thu']},
 {days:['wed','fri'],combat:{sun:'hard'},expected:['wed']}
]){
 const x={...raw,days,combat,combatMinutes:Object.fromEntries(Object.entries(combat).map(([d,l])=>[d,l==='hard'?60:30]))};
 const q=make(x,before),p=current(x),heavy=x=>[...new Set(primary(x).map(b=>b.day))];
 report.ownerExamples.push({days,combat,expected,before:heavy(q),after:heavy(p),pass:p.weeks.every(w=>JSON.stringify(w.sessions.filter(s=>s.blocks.some(b=>b.loadingIntent==='primary-strength')).map(s=>s.day))===JSON.stringify(w.phase==='recovery'?[]:expected))});
}
for(const {days,experience} of [{days:['wed'],experience:'some'},{days:['wed'],experience:'experienced'},{days:['mon','thu'],experience:'some'}]){
 const x={...raw,priority:'power',minutes:30,days,experience,equipment:['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],combat:{},combatMinutes:{}};
 const rows=p=>p.weeks[4].sessions.map(s=>({day:s.day,blocks:s.blocks.map(b=>[b.id,b.sets,b.reps])}));
 report.loadedFixtures.push({days,experience,older:rows(make(x,older)),cycle3:rows(make(x,cycle3)),before:rows(make(x,before)),after:rows(current(x))});
}
const x={...raw,priority:'power',minutes:60,days:['tue','thu','sat'],experience:'some',combat:{thu:'hard'},combatMinutes:{thu:60}};
const rows=p=>p.weeks[4].sessions.map(s=>({day:s.day,blocks:s.blocks.filter(b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&!['pushup','lunge','ring-row','pullup','calf'].includes(b.id)).map(b=>[b.id,b.sets,b.reps])}));
const plain=full.filter(e=>!e.endsWith('-ready'));
report.hardPowerFixtures=[full,plain,plain.filter(e=>e!=='legcurl')].map(equipment=>{const inputs={...x,equipment};return {inputs,cycle3:rows(make(inputs,cycle3)),before:rows(make(inputs,before)),after:rows(current(inputs))};});
const g=report.grid;
if(g.invalid||g.addedHeavy||g.changesOutsideGuard||g.clearWindowChanged||g.twoHardChanged||report.ownerExamples.some(x=>!x.pass))process.exitCode=1;
console.log(JSON.stringify(report,null,2));if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2));rmSync(temp,{recursive:true,force:true});
