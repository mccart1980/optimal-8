// Compare-only synthetic audit. This file is NOT imported by the app.
// No session is modified, no permission to train is granted, and no readiness
// is assumed. A candidate is hypothetical only if green/cleared on the day.
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const baseline='efa710a3e73496494660f03e2cbdd6248f4ecb5c',temp=mkdtempSync(join(tmpdir(),'cycle6-background-'));
writeFileSync(join(temp,'package.json'),'{"type":"module"}');
for(const f of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(temp,f),execFileSync('git',['show',baseline+':src/'+f],{encoding:'utf8'}));
const {createAdaptivePrescription}=await import(pathToFileURL(join(temp,'adaptive-prescription-core.js')));
import {WEEKDAYS,denseSportWeek,unknownSportMinutes} from '../src/adaptive-schedule.js';
import {ADAPTIVE_CATALOG,exerciseAvailable} from '../src/adaptive-catalog.js';
const kits={
 'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],
 'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']
};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['one hard',{thu:'hard'},{thu:90}],['two hard',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const byId=new Map(ADAPTIVE_CATALOG.map(x=>[x.id,x]));
const has=(id,gear)=>exerciseAvailable(byId.get(id),gear);
const active=b=>b.kind==='strength'||b.kind==='power'&&!b.techniqueOnly;
const sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0);
const counts=bs=>({all:sum(bs,b=>b.sets||0),resistance:sum(bs,b=>['strength','accessory'].includes(b.kind)?b.sets||0:0)});
const adjacent=(a,b)=>[1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
const dayAfter=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+1)%7];
const dayBefore=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+6)%7];
function compare(plan,ref,gear){
 const count={clearNoSport:0,clearModerate:0,clearOther:0,visits:0,easyOnly:0,same:0,after:0,before:0,clear:0,bothBeforeAfter:0,otherwiseEligible:0,candidate:0,withoutBall:0,capBlocked:0,timeBlocked:0,weeksAddedPower:0,existingPowerWeeks:0,candidateWorkSets:0,examples:[]};
 for(const w of plan.weeks.filter(w=>w.phase!=='recovery')){
  const base=w.sessions.flatMap(s=>s.blocks),old=counts(base),cap=counts(ref.weeks.find(r=>r.phase===w.phase&&r.phase!=='recovery').sessions.flatMap(s=>s.blocks));
  const hadPower=base.some(b=>b.kind==='power'&&!b.techniqueOnly);
  if(hadPower)count.existingPowerWeeks++;
  let newPower=false,availableAll=cap.all-old.all,availableRes=cap.resistance-old.resistance;
  for(const s of w.sessions){
   count.visits++;if(s.blocks.some(active))continue;count.easyOnly++;
   const previousHard=plan.profile.combat[dayBefore(s.day)]==='hard',nextHard=plan.profile.combat[dayAfter(s.day)]==='hard';
   if(plan.profile.combat[s.day]==='hard'){count.same++;continue;}
   if(previousHard){count.after++;if(nextHard)count.bothBeforeAfter++;continue;}
   if(!nextHard){count.clear++;if(plan.profile.combat[s.day]==='none')count.clearNoSport++;else if(plan.profile.combat[s.day]==='moderate')count.clearModerate++;else count.clearOther++;continue;}
   count.before++;
   if(plan.profile.combat[s.day]!=='none'||unknownSportMinutes(plan.profile)||denseSportWeek(plan.profile))continue;
   count.otherwiseEligible++;
   // Familiar loaded push/pull with two work sets, 4–6 reps, 3–4 RIR,
   // and full 120s between sets. Include setup and 90s easy ramp per lift.
   // Medicine-ball chest pass 2x3, 90s between sets; dead bug 2x6 each side,
   // 60s rest; optional previously cleared gentle neck, 4x8sec directions.
   if(!has('ball-chest',gear)){count.withoutBall++;continue;}
   const push=['flat-db','incline-db','db-floor-press'].find(id=>has(id,gear)),pull=['chest-row','one-arm-row','thigh-row'].find(id=>has(id,gear));
   if(!push||!pull||!has('deadbug',gear))continue;
   const minutes=(setup,prep,sets,work,rest)=>Math.ceil((setup+prep+sets*work+(sets-1)*rest)/60);
   const neck=has('neck-gentle',gear),sets=8+Number(neck),resistance=4;
   const total=5+3+2+minutes(90,90,2,24,120)+minutes(90,90,2,24*(byId.get(pull).unilateral?2:1),120)+minutes(90,90,2,12,90)+minutes(45,45,2,48,60)+(neck?minutes(45,45,1,32,0):0);
   // Protect existing recovery workload and no-combat per-week working-set
   // ceilings; no candidate when even the minimum variant will not fit.
   if(total>Math.min(35,s.minutes)){count.timeBlocked++;continue;}
   if(availableAll<sets||availableRes<resistance){count.capBlocked++;continue;}
   availableAll-=sets;availableRes-=resistance;count.candidate++;count.candidateWorkSets+=sets;newPower=true;
   if(count.examples.length===0)count.examples.push({date:s.date,push,pull,neck,total,availableAllAfter:availableAll,availableResAfter:availableRes,requires:'green cleared readiness; no added work on hard day or day after; no jumps'});
  }
  if(newPower&&!hadPower)count.weeksAddedPower++;
 }
 return count;
}
const all=[];
for(const [kit,equipment] of Object.entries(kits))for(const [combat,work,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'compare',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat:work,combatMinutes};
 const plan=createAdaptivePrescription(raw),ref=createAdaptivePrescription({...raw,combat:{},combatMinutes:{}});
 all.push({kit,combat,days,priority,experience,minutes,...compare(plan,ref,equipment)});
}
const keys=Object.keys(all[0]).filter(k=>typeof all[0][k]==='number'&&k!=='minutes');
const summary=rows=>Object.fromEntries(keys.map(k=>[k,sum(rows,r=>r[k])]));
console.log(JSON.stringify({note:'Compare only, no app changes, no physical or readiness validation. Candidate only when the complete proposed session fits the existing weekly set allowance, time and combat exclusions.',baseline,programmes:all.length,total:summary(all),groups:Object.fromEntries(combats.map(([k])=>[k,summary(all.filter(r=>r.combat===k))])),example:all.find(r=>r.examples.length)?.examples[0]??null},null,2));

rmSync(temp,{recursive:true,force:true});
