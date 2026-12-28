import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'loaded-diff-'));
const ref='fc2e3955138cb8edaad1be6ae15e360aa55d4e05';
for(const name of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(dir,name),execFileSync('git',['show',ref+':src/'+name],{cwd:root}));
writeFileSync(join(dir,'package.json'),'{"type":"module"}');
const old=(await import(pathToFileURL(join(dir,'adaptive-prescription-core.js')))).createAdaptivePrescription,current=(await import(pathToFileURL(resolve('src/adaptive-prescription-core.js')))).createAdaptivePrescription;
const days=[['mon'],['mon','thu'],['mon','wed','fri'],['mon','tue','thu','sat'],['mon','tue','wed','fri','sat'],['mon','tue','wed','thu','fri','sat']];
const full=['dumbbells','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space','legcurl'];
const gears=[['db-flat',['dumbbells','bench-flat','space']],['full-kit',full],['full-confirmed',[...full,'pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready']],['barbell-coached',['barbell','rack','bench-flat','barbell-technique-ready','push-press-ready','overhead-press-ready']],['no-ball-landing',['dumbbells','bench-flat','space','landing-ready','fast-stand-ready','outdoor-route']]];
const sports=[['none',{}],['light3',{mon:'light',wed:'light',fri:'light'}],['hard1',{sat:'hard'}],['hard2-moderate',{tue:'hard',sat:'hard',thu:'moderate'}],['moderate4',{mon:'moderate',tue:'moderate',thu:'moderate',sat:'moderate'}],['dense',{mon:'hard',tue:'moderate',wed:'hard',thu:'moderate',fri:'hard',sat:'moderate'}]];
const rows=p=>p.weeks[4].sessions.flatMap(s=>s.blocks.filter(b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&!['pushup','lunge','ring-row','pullup','calf'].includes(b.id)).map(b=>[s.day,b.id,b.sets,b.minutes]));
let cases=0,regressed=0;const examples=[];
for(const experience of ['new','some','experienced'])for(const day of days)for(const minutes of [30,45,60,90])for(const [gear,equipment] of gears)for(const [sport,combat] of sports){
 const raw={id:'loaded-diff',version:1,start:'2026-12-28',age:30,priority:'power',experience,days:day,minutes,equipment,combat,combatMinutes:Object.fromEntries(Object.entries(combat).map(([d,l])=>[d,l==='light'?30:60]))};
 const before=rows(old(raw)),after=rows(current(raw)),sum=r=>r.reduce((s,b)=>s+b[2],0);
 if(sum(before)>sum(after)){regressed++;if(examples.length<20)examples.push({experience,days:day,minutes,gear,sport,before,after});}cases++;
}
const result={baselineRef:ref,sourceTree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim(),cases,regressed,examples};console.log(JSON.stringify(result,null,2));if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,2));rmSync(dir,{recursive:true,force:true});
