// Claude's independent fighter grids for Cycle 5, one row per programme so
// the numbers can be compared exactly. Invented athletes only.
//   node scripts/audit-cycle5-claude-grids.mjs [output.json]
// 576 programmes: 2 kits x 3 combat weeks x 4 gym layouts x 4 priorities x 2 experience levels x 3 visit lengths.
// A "normal week" is any week the builder does not mark as recovery.
import {writeFileSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {createAdaptivePrescription} from '../src/adaptive-prescription-core.js';
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],
 'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const LAYOUTS=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const COMBAT={'one hard day':[{thu:'hard'},{thu:90}],'two hard days':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard days and a moderate day':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const UNLOADED=['pushup','knee-pushup','lunge','bodyweight-squat','unloaded-hip-hinge'];
const LOWER=['squat','hinge','single-leg','lunge','unilateral','knee','hip'],PRESS=['push','press'];
const loaded=b=>b.kind==='strength'&&!b.unloaded&&!UNLOADED.includes(b.id);
const inPattern=(b,list)=>list.some(x=>String(b.pattern||'').includes(x));
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor((s.length-1)/2)]:0;};
// Durability work, counted by body area so one area can never stand in for another.
const AREAS={neck:['neck-gentle'],singleLeg:['rear-foot-split'],groin:['copenhagen-knee'],hamstring:['legcurl'],upperBack:['face-pull'],rotation:['woodchop','ball-rotation']};
const areaWeeks=normal=>Object.fromEntries(Object.entries(AREAS).map(([k,ids])=>[k+'Weeks',normal.filter(w=>w.sessions.some(s=>s.blocks.some(b=>ids.includes(b.id)))).length]));
const areaSessions=normal=>Object.fromEntries(Object.entries(AREAS).map(([k,ids])=>[k+'Sessions',sum(normal,w=>sum(w.sessions,s=>s.blocks.filter(b=>ids.includes(b.id)).length))]));
const rows=[];
for(const [kit,equipment] of Object.entries(KITS))for(const [combatName,[combat,combatMinutes]] of Object.entries(COMBAT))for(const days of LAYOUTS)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 let plan;try{plan=createAdaptivePrescription({id:'x',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes});}catch(e){rows.push({kit,combat:combatName,days:days.join('+'),priority,experience,minutes,error:String(e.message).slice(0,120)});continue;}
 const normal=plan.weeks.filter(w=>w.phase!=='recovery'),perWeek=normal.map(w=>{
  const blocks=w.sessions.flatMap(s=>s.blocks),power=blocks.filter(b=>b.kind==='power'&&!b.techniqueOnly);
  return {week:w.week,lowerSets:sum(blocks.filter(b=>loaded(b)&&inPattern(b,LOWER)),b=>b.sets),pressSets:sum(blocks.filter(b=>loaded(b)&&inPattern(b,PRESS)),b=>b.sets),heavy:blocks.some(b=>b.loadingIntent==='primary-strength'),explosiveReps:sum(power,b=>b.sets*b.reps[1]*(b.unilateral?2:1)),planned:sum(w.sessions,s=>s.plannedMinutes||0),available:sum(w.sessions,s=>s.minutes||0)};});
 const lower=perWeek.map(w=>w.lowerSets),press=perWeek.map(w=>w.pressSets),reps=perWeek.map(w=>w.explosiveReps);
 rows.push({kit,combat:combatName,days:days.join('+'),priority,experience,minutes,normalWeeks:perWeek.length,
  lowerSetsMin:Math.min(...lower),lowerSetsMedian:median(lower),lowerSetsMax:Math.max(...lower),weeksWithNoLoadedLower:lower.filter(n=>n===0).length,weeksWithTwoOrFewerLowerSets:lower.filter(n=>n<=2).length,
  pressSetsMin:Math.min(...press),pressSetsMedian:median(press),weeksWithNoLoadedPress:press.filter(n=>n===0).length,
  heavyLowRepWeeks:perWeek.filter(w=>w.heavy).length,explosiveWeeks:reps.filter(n=>n>0).length,explosiveRepsMax:Math.max(...reps),explosiveRepsMedianWhenPresent:median(reps.filter(n=>n>0)),
  minutesUsedPercent:Math.round(100*sum(perWeek,w=>w.planned)/Math.max(1,sum(perWeek,w=>w.available))),...areaWeeks(normal)});
}
// The 192-programme durability grid used in the Cycle 3 and 4 audits: full gym, three combat weeks, 60 and 90 minutes.
const COMBAT192={'hard Tue and Thu':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'moderate Tue and Thu':[{tue:'moderate',thu:'moderate'},{tue:60,thu:60}],'hard Tue and Thu, moderate Sat':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const rows192=[];
for(const days of LAYOUTS)for(const [combatName,[combat,combatMinutes]] of Object.entries(COMBAT192))for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [60,90]){
 const plan=createAdaptivePrescription({id:'x',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment:KITS['full gym'],combat,combatMinutes}),normal=plan.weeks.filter(w=>w.phase!=='recovery');
 rows192.push({combat:combatName,days:days.join('+'),priority,experience,minutes,normalWeeks:normal.length,...areaSessions(normal),minutesUsedPercent:Math.round(100*sum(normal,w=>sum(w.sessions,s=>s.plannedMinutes||0))/Math.max(1,sum(normal,w=>sum(w.sessions,s=>s.minutes||0))))});
}
const total192=Object.fromEntries(Object.keys(AREAS).map(k=>[k,sum(rows192,r=>r[k+'Sessions'])]));
const ok=rows.filter(r=>!r.error),count=f=>ok.filter(f).length;
const group=key=>Object.fromEntries([...new Set(ok.map(r=>r[key]))].map(v=>{const g=ok.filter(r=>r[key]===v);return [v,{programmes:g.length,lowestWeekLowerSetsMedian:median(g.map(r=>r.lowerSetsMin)),programmesWithAWeekOfTwoOrFewerLowerSets:g.filter(r=>r.weeksWithTwoOrFewerLowerSets>0).length,programmesWithAnyHeavyLowRep:g.filter(r=>r.heavyLowRepWeeks>0).length,programmesWithAnyExplosive:g.filter(r=>r.explosiveWeeks>0).length,minutesUsedMedian:median(g.map(r=>r.minutesUsedPercent))}];}));
let commit='unknown';try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();}catch{}
const summary={commit,programmes:rows.length,built:ok.length,
 everyNormalWeekHasLoadedLower:count(r=>r.weeksWithNoLoadedLower===0),
 programmesWithAWeekOfTwoOrFewerLowerSets:count(r=>r.weeksWithTwoOrFewerLowerSets>0),
 programmesWhereEveryWeekHasTwoOrFewerLowerSets:count(r=>r.lowerSetsMax<=2),
 lowestWeekLowerSets:{min:Math.min(...ok.map(r=>r.lowerSetsMin)),median:median(ok.map(r=>r.lowerSetsMin)),max:Math.max(...ok.map(r=>r.lowerSetsMin))},
 programmesWithAWeekOfNoLoadedPress:count(r=>r.weeksWithNoLoadedPress>0),
 programmesWithAnyHeavyLowRep:count(r=>r.heavyLowRepWeeks>0),programmesWithAnyExplosive:count(r=>r.explosiveWeeks>0),
 minutesUsedPercent:{min:Math.min(...ok.map(r=>r.minutesUsedPercent)),median:median(ok.map(r=>r.minutesUsedPercent)),max:Math.max(...ok.map(r=>r.minutesUsedPercent))},
 ninetyMinuteVisits:{programmes:count(r=>r.minutes===90),usingUnder60PercentOfTheTime:count(r=>r.minutes===90&&r.minutesUsedPercent<60),medianUsedPercent:median(ok.filter(r=>r.minutes===90).map(r=>r.minutesUsedPercent))},
 programmesMissingAnAreaInEveryWeek:Object.fromEntries(Object.keys(AREAS).map(k=>[k,count(r=>r[k+'Weeks']===0)])),
 durabilityGrid192:{programmes:rows192.length,sessionsByArea:total192,allAreas:sum(Object.values(total192),n=>n)},
 byKit:group('kit'),byCombat:group('combat'),byMinutes:group('minutes'),byPriority:group('priority')};
const out=process.argv[2];
if(out)writeFileSync(out,JSON.stringify({note:'Claude Cycle 5 independent fighter grid. Invented athletes. One row per programme.',summary,rows,rows192}));
console.log(JSON.stringify(summary,null,1));
