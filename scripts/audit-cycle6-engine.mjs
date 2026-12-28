// Synthetic, paired, exact-source audit. No real athlete data.
// Run from the candidate: node scripts/audit-cycle5-engine.mjs
import {createAdaptivePrescription as candidate} from '../src/adaptive-prescription-core.js';
import {WEEKDAYS,heavySportWindow} from '../src/adaptive-schedule.js';
import {focusGoalUnavailable} from '../src/adaptive-focus-delivery.js';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const baseRef='efa710a3e73496494660f03e2cbdd6248f4ecb5c';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
const temp=mkdtempSync(join(tmpdir(),'cycle6-paired-'));writeFileSync(join(temp,'package.json'),'{"type":"module"}');
for(const f of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(temp,f),git('show',baseRef+':src/'+f));
const {createAdaptivePrescription:baseline}=await import(pathToFileURL(join(temp,'adaptive-prescription-core.js')));
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','outdoor-route','medball','wall','space','legcurl','pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready'];
const kits=[['full',full],['db',['dumbbells','bench-adjustable','space','landing-ready','fast-stand-ready']],['minimal',['dumbbells','bench-flat','space','fast-stand-ready']]];
const daySets=[['mon','sat'],['tue','thu','sat'],['mon','tue','thu','sat'],['mon','wed','fri','sat'],['mon','tue','wed','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const sports=[['none',{}],['one',{thu:'hard'}],['two',{tue:'hard',thu:'hard'}],['twoPlus',{tue:'hard',thu:'hard',sat:'moderate'}]];
const all=w=>w.sessions.flatMap(s=>s.blocks),real=b=>b.kind==='power'&&!b.techniqueOnly, power=w=>all(w).filter(real).reduce((n,b)=>n+b.sets*b.reps[1]*(b.unilateral?2:1),0);
const external=b=>b.kind==='strength'&&!b.unloaded&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const lower=b=>external(b)&&['squat','hinge'].includes(b.pattern),press=b=>external(b)&&b.pattern==='push';
const sum=(w,fn)=>all(w).filter(fn).reduce((n,b)=>n+(b.sets||0),0);
const markers=['rear-foot-split','legcurl','copenhagen-knee','face-pull','neck-gentle'];
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const metrics=()=>({profiles:0,normalWeeks:0,actualPowerWeeksBefore:0,actualPowerWeeksAfter:0,realPowerRepsBefore:0,realPowerRepsAfter:0,powerImproved:0,powerReduced:0,powerLost:0,lowerBefore:0,lowerAfter:0,lowerWeeksLost:0,pressBefore:0,pressAfter:0,pressWeeksLost:0,pressWeeksGained:0,heavyBefore:0,heavyAfter:0,minutesBefore:0,minutesAfter:0,availableMinutes:0,durabilityBefore:Object.fromEntries(markers.map(x=>[x,0])),durabilityAfter:Object.fromEntries(markers.map(x=>[x,0])),invalid:0,patternLoss:0,loadedPatternLoss:0,hardVisitIncrease:0,recoveryDoseChanged:0});
const total=metrics(),groups={},samples=[],invalidSamples=[],rawBase={id:'cycle6audit',version:1,age:30,start:'2027-01-04',physiqueFocus:[]};
const patterns=(w,loadedOnly=false)=>new Set(all(w).filter(b=>!loadedOnly||external(b)).map(b=>b.pattern));
function pair(raw,label){
 const a=baseline(raw),b=candidate(raw),m=groups[label]??=metrics(),rows=[total,m];
 for(const r of rows)r.profiles++;
 for(const [i,w] of b.weeks.entries()){
   const old=a.weeks[i],l0=sum(old,lower),l1=sum(w,lower),p0=sum(old,press),p1=sum(w,press),v0=power(old),v1=power(w);
   const mark=(side,id)=>Number(all(side).some(b=>b.id===id));
   let invalid=0;
   for(const s of w.sessions){
    if(s.plannedMinutes>s.minutes||s.plannedMinutes!==s.warmUpMinutes+s.coolDownMinutes+s.setupBufferMinutes+s.blocks.reduce((n,b)=>n+b.minutes,0))invalid++;
    if(s.blocks.some(b=>b.kind==='power')&&(w.phase==='recovery'||WEEKDAYS.some(d=>raw.combat[d]==='hard'&&near(d,s.day))))invalid++;
    for(const x of s.blocks.filter(b=>b.loadingIntent==='primary-strength'))if(WEEKDAYS.some(d=>raw.combat[d]==='hard')&&(!heavySportWindow(b.profile,s.day)||s.stress!=='hard'||s.minutes!==90||x.restSeconds<180||x.rampPrep.reduce((n,r)=>n+r.seconds,0)<300||w.phase==='recovery'))invalid++;
   }
   const oldhard=old.sessions.filter(s=>s.stress==='hard').length,newhard=w.sessions.filter(s=>s.stress==='hard').length;
   if(w.phase==='recovery'){
     const sig=x=>JSON.stringify(x.sessions.map(s=>[s.day,s.kind,s.stress,s.plannedMinutes,s.blocks.map(b=>[b.id,b.sets,b.reps,b.effort,b.restSeconds])]));
     for(const r of rows){r.recoveryDoseChanged+=Number(sig(old)!==sig(w));r.invalid+=invalid;r.hardVisitIncrease+=Number(newhard>oldhard)}
     continue;
   }
   const patLoss=[...patterns(old)].filter(x=>!patterns(w).has(x)).length,loadedLoss=[...patterns(old,true)].filter(x=>!patterns(w,true).has(x)).length;
   for(const r of rows){r.normalWeeks++;r.actualPowerWeeksBefore+=Number(v0>0);r.actualPowerWeeksAfter+=Number(v1>0);r.realPowerRepsBefore+=v0;r.realPowerRepsAfter+=v1;r.powerImproved+=Number(v1>v0);r.powerReduced+=Number(v1<v0);r.powerLost+=Number(v0>0&&v1===0);r.lowerBefore+=l0;r.lowerAfter+=l1;r.lowerWeeksLost+=Number(l1<l0);r.pressBefore+=p0;r.pressAfter+=p1;r.pressWeeksLost+=Number(p1<p0);r.pressWeeksGained+=Number(p1>p0);r.heavyBefore+=all(old).filter(x=>x.loadingIntent==='primary-strength').length;r.heavyAfter+=all(w).filter(x=>x.loadingIntent==='primary-strength').length;r.minutesBefore+=old.sessions.reduce((n,s)=>n+s.plannedMinutes,0);r.minutesAfter+=w.sessions.reduce((n,s)=>n+s.plannedMinutes,0);r.availableMinutes+=w.sessions.reduce((n,s)=>n+s.minutes,0);for(const id of markers){r.durabilityBefore[id]+=mark(old,id);r.durabilityAfter[id]+=mark(w,id)}r.invalid+=invalid;r.patternLoss+=patLoss;r.loadedPatternLoss+=loadedLoss;r.hardVisitIncrease+=Number(newhard>oldhard)}
   if((invalid||patLoss||loadedLoss||l1<l0||p1<p0||v0>0&&v1===0)&&invalidSamples.length<20)invalidSamples.push({raw,week:w.week,before:[l0,p0,v0],after:[l1,p1,v1],invalid,patLoss,loadedLoss});
   if(samples.length<8&&(v1>v0||p1>p0))samples.push({raw,week:w.week,before:[l0,p0,v0],after:[l1,p1,v1]});
 }
}
for(const [kit,equipment] of kits)for(const [sport,combat] of sports)for(const days of daySets)for(const minutes of [30,45,60,90])for(const experience of ['some','experienced'])for(const priority of ['balanced','strength','power','engine','physique'])pair({...rawBase,equipment,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,60])),days,minutes,experience,priority},[kit,sport,priority].join('/'));
const output={baseRef,baseTree:git('rev-parse',baseRef+'^{tree}'),source:git('rev-parse','HEAD'),sourceTree:git('rev-parse','HEAD^{tree}'),dirty:!!git('status','--short'),total,groups,samples,invalidSamples};
writeFileSync(process.argv[2]||'docs/evidence/cycle6-engine-paired.json',JSON.stringify(output,null,2));console.log(JSON.stringify(total,null,2));rmSync(temp,{recursive:true,force:true});if(total.invalid||total.loadedPatternLoss||total.hardVisitIncrease||total.powerLost)process.exitCode=1;
