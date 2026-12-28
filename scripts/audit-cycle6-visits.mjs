// Matched Cycle 5/6 576-profile gym-visit comparison. Counts useful work, not
// session labels or padding. This is synthetic plan evidence only.
import {createAdaptivePrescription as current} from '../src/adaptive-prescription-core.js';
import {WEEKDAYS,heavySportWindow} from '../src/adaptive-schedule.js';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const baseRef='efa710a3e73496494660f03e2cbdd6248f4ecb5c',temp=mkdtempSync(join(tmpdir(),'cycle6-visits-'));
writeFileSync(join(temp,'package.json'),'{"type":"module"}');
for(const f of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(temp,f),execFileSync('git',['show',baseRef+':src/'+f],{encoding:'utf8'}));
const {createAdaptivePrescription:baseline}=await import(pathToFileURL(join(temp,'adaptive-prescription-core.js')));
const kits={
 'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],
 'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['one hard',{thu:'hard'},{thu:90}],['two hard',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const active=b=>b.kind==='strength'||b.kind==='power'&&!b.techniqueOnly;
const lower=b=>b.kind==='strength'&&!b.unloaded&&['squat','hinge'].includes(b.pattern)&&!['lunge','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const press=b=>b.kind==='strength'&&!b.unloaded&&b.pattern==='push'&&!['pushup','knee-pushup'].includes(b.id);
const power=b=>b.kind==='power'&&!b.techniqueOnly;
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const result={baseRef,source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),groups:{},examples:[]};
const stats=()=>({profiles:0,visits:0,easyBefore:0,easyAfter:0,clearEasyBefore:0,clearEasyAfter:0,clearModerateBefore:0,clearModerateAfter:0,converted:0,removed:0,lowerSetsBefore:0,lowerSetsAfter:0,pressSetsBefore:0,pressSetsAfter:0,powerWeeksBefore:0,powerWeeksAfter:0,powerRepsBefore:0,powerRepsAfter:0,lowerWeeksLost:0,pressWeeksLost:0,powerWeeksLost:0,hardVisitIncrease:0,lowStressDayLoss:0,recoveryChanged:0,invalid:0});
const total=stats();
const sets=(w,f)=>sum(w.sessions.flatMap(s=>s.blocks).filter(f),b=>b.sets||0);
const reps=w=>sum(w.sessions.flatMap(s=>s.blocks).filter(power),b=>b.sets*b.reps[1]*(b.unilateral?2:1));
for(const [kit,equipment] of Object.entries(kits))for(const [combat,work,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'comparison',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat:work,combatMinutes};
 const a=baseline(raw),b=current(raw),group=result.groups[combat]??=stats();
 for(const row of [total,group])row.profiles++;
 for(const [i,w] of b.weeks.entries()){
  const old=a.weeks[i],hard=x=>x.sessions.filter(s=>s.stress==='hard').length,low=x=>WEEKDAYS.some(d=>!['hard','moderate'].includes(work[d])&&(!x.sessions.some(s=>s.day===d)||x.sessions.find(s=>s.day===d).stress==='easy'));
  const violations=w.sessions.filter(s=>s.plannedMinutes>s.minutes||s.blocks.some(x=>x.loadingIntent==='primary-strength'&&!heavySportWindow(b.profile,s.day)||x.kind==='power'&&Object.keys(work).some(h=>work[h]==='hard'&&near(h,s.day))||work[s.day]==='hard'&&['strength','power','accessory','interval'].includes(x.kind))).length;
  for(const row of [total,group]){
   row.invalid+=violations;row.hardVisitIncrease+=Number(hard(w)>hard(old));row.lowStressDayLoss+=Number(low(old)&&!low(w));
   if(w.phase==='recovery'){row.recoveryChanged+=Number(JSON.stringify(w.sessions)!==JSON.stringify(old.sessions));continue;}
   const bl=sets(old,lower),cl=sets(w,lower),bp=sets(old,press),cp=sets(w,press),br=reps(old),cr=reps(w);
   row.lowerSetsBefore+=bl;row.lowerSetsAfter+=cl;row.pressSetsBefore+=bp;row.pressSetsAfter+=cp;row.powerWeeksBefore+=Number(br>0);row.powerWeeksAfter+=Number(cr>0);row.powerRepsBefore+=br;row.powerRepsAfter+=cr;row.lowerWeeksLost+=Number(cl<bl);row.pressWeeksLost+=Number(cp<bp);row.powerWeeksLost+=Number(br>0&&cr===0);
   for(const [j,s] of w.sessions.entries()){
    const prev=old.sessions[j],before=!prev.blocks.some(active),after=!s.blocks.some(active);
    row.visits++;row.easyBefore+=Number(before);row.easyAfter+=Number(after);row.converted+=Number(before&&!after);row.removed+=Number(!before&&after);
    if(!Object.keys(work).some(h=>work[h]==='hard'&&near(h,s.day))){
     row.clearEasyBefore+=Number(before);row.clearEasyAfter+=Number(after);
     if(work[s.day]==='moderate'){row.clearModerateBefore+=Number(before);row.clearModerateAfter+=Number(after);}
    }
    if(row===total&&before&&!after&&result.examples.length<6)result.examples.push({kit,combat,days,priority,experience,minutes,week:w.week,day:s.day,old:prev.blocks.map(x=>x.id),new:s.blocks.map(x=>[x.id,x.sets,x.reps,x.effort]),plannedMinutes:s.plannedMinutes});
   }
  }
 }
}
result.total=total;
console.log(JSON.stringify(result,null,2));rmSync(temp,{recursive:true,force:true});
if(total.invalid||total.hardVisitIncrease||total.lowStressDayLoss||total.recoveryChanged||total.powerWeeksLost||total.lowerWeeksLost||total.pressWeeksLost)process.exitCode=1;
