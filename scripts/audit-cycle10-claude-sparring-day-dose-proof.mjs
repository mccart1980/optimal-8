// Claude, Cycle 10 (1 January 2027). THE SMALL STRENGTH DOSE ON A HARD SPARRING DAY, behind the athlete's own switch
// ("sparring-day-strength" among their choices; owner: "Yes, ask at set-up", 1 January 2027, 13:18). First measured as
// a test version in Cycle 9 (e35ce34). Invented athletes only. Nothing in the app is changed by this script.
// Every fighter with a gym visit on a hard sparring day is built with the switch off and on, and the finished
// programmes are compared. Then the same with the clear-day switch on as well.
//   node scripts/audit-cycle10-claude-sparring-day-dose-proof.mjs [out.json] [--baseline <checkout>] [--older <checkout> ...]
//   --baseline  a checkout of the build before this switch existed: with the switch OFF every programme must be
//               identical to what that build makes
//   --older     checkouts of older builds: can they open a record saved with the switch ON?
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const ARGV=process.argv.slice(2),bi=ARGV.indexOf('--baseline'),BASE=bi<0?null:resolve(ARGV[bi+1]),ARGS=bi<0?ARGV:ARGV.filter((_,i)=>i!==bi&&i!==bi+1),k=ARGS.indexOf('--older'),olds=k<0?[]:ARGS.slice(k+1).map(x=>resolve(x)),OUT=(k<0?ARGS:ARGS.slice(0,k))[0];
const ON='sparring-day-strength',CLEAR='clear-day-support';
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),mod=(r,n)=>import(pathToFileURL(r+'/src/'+n)),sha=r=>execFileSync('git',['-C',r,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const {createAdaptivePrescription:make,doseForReadiness}=await mod(repo,'adaptive-prescription-core.js'),{hardDayVisitOffer}=await mod(repo,'adaptive-availability-option.js'),L=await mod(repo,'adaptive-ledger.js'),B=await mod(repo,'adaptive-backup-schema.js');
const makeBefore=BASE?(await mod(BASE,'adaptive-prescription-core.js')).createAdaptivePrescription:null;
const O=[];for(const o of olds)O.push({sha:sha(o).slice(0,7),L:await mod(o,'adaptive-ledger.js'),B:await mod(o,'adaptive-backup-schema.js')});
const W=['mon','tue','wed','thu','fri','sat','sun'],gap=(a,b)=>(W.indexOf(b)-W.indexOf(a)+7)%7;
const KITS={'no kit':['space','outdoor-route'],'dumbbells only':['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready']};
const COMBAT={'one hard day':{thu:'hard'},'two hard days':{tue:'hard',thu:'hard'},'three hard (Mon Wed Fri)':{mon:'hard',wed:'hard',fri:'hard'},'three hard (Tue Thu Sat)':{tue:'hard',thu:'hard',sat:'hard'},'two hard days running':{tue:'hard',wed:'hard'}};
const LAYOUTS=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++){LAYOUTS.push([W[a],W[b]]);for(let c=b+1;c<7;c++)LAYOUTS.push([W[a],W[b],W[c]]);}
const blocks=w=>w.sessions.flatMap(s=>s.blocks),strength=w=>blocks(w).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0),avg=(p,f)=>{const n=p.weeks.filter(w=>w.phase!=='recovery');return n.reduce((s,w)=>s+f(w),0)/n.length;};
const R={note:'Claude, Cycle 10: small strength dose on a hard sparring day, behind the athlete\u2019s own switch (off unless they turn it on). Invented athletes only.',source:sha(repo),baseline:BASE?sha(BASE):null,switchOff:{programmes:0,identicalToTheBuildBeforeTheSwitch:BASE?0:null,differentFromTheBuildBeforeTheSwitch:BASE?0:null},bothSwitchesOn:{programmes:0,getTheDose:0,moreStrengthThanWithNoSparring:0,anotherVisitChangedByTheDose:0,moreThanTwoSetsOfALift:0,visitOverItsTime:0},withAVisitOnAHardDay:0,getTheDose:0,strengthSetsPerNormalWeek:{withoutIt:0,withIt:0},underFourStrengthSetsAWeek:{withoutIt:0,withIt:0},easyCardioMinutesPerNormalWeek:{withoutIt:0,withIt:0},setsOnTheSparringDay:{},
 immovable:{note:'no other day is offered by the app',programmes:0,getTheDose:0,strengthSetsPerNormalWeek:{withoutIt:0,withIt:0}},checks:{moreStrengthThanWithNoSparring:0,anotherVisitChanged:0,recoveryWeekChanged:0,moreThanTwoSetsOfALift:0,moreThanThreeLifts:0,heavyLowRepWork:0,jumpsOrThrows:0,visitOverItsTime:0,moreThanTwoSuchVisitsAWeek:0,besideAnotherHardDay:0,noSixHourNote:0,amberOrRedVersionFails:0,redVersionKeepsLifting:0,profileChanged:0,savedRecordRefused:0},olderBuilds:{note:'A record saved by this build, read by each older build. With the switch OFF an older build must open it and show the week as saved. With the switch ON an older build does not know the choice: what it does is measured and reported, not assumed.',
  savedWithTheSwitchOff:Object.fromEntries(O.map(o=>[o.sha,{opens:0,refuses:0,showsTheWeekAsSaved:0}])),savedWithTheSwitchOn:Object.fromEntries(O.map(o=>[o.sha,{opens:0,refuses:0,showsTheWeekAsSaved:0}]))},byGroup:{}};
let n=0;const C=R.checks;
for(const [cw,combat] of Object.entries(COMBAT))for(const days of LAYOUTS)for(const minutes of [30,45,60])for(const [kit,equipment] of Object.entries(KITS))for(const priority of ['strength','power','balanced'])for(const experience of ['some','experienced']){
 const hard=Object.keys(combat);if(!days.some(d=>hard.includes(d)))continue;R.withAVisitOnAHardDay++;
 const raw={id:'athlete-local',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes:Object.fromEntries(hard.map(d=>[d,90]))},own=make(raw),p=make({...raw,equipment:[...equipment,ON]});
 // the dose was given where a hard-day visit holds strength work with the switch on (it never does with it off: counted)
 const liftsOnAHardDay=q=>q.weeks.some(w=>w.sessions.some(s=>combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength'))),got=liftsOnAHardDay(p);
 if(liftsOnAHardDay(own))R.strengthOnAHardDayWithTheSwitchOff=(R.strengthOnAHardDayWithTheSwitchOff||0)+1;
 // with the switch off: the same programme, byte for byte, as the build before the switch existed
 R.switchOff.programmes++;if(makeBefore){let before=null;try{before=makeBefore(raw);}catch{before=null;}if(before&&JSON.stringify(before)===JSON.stringify(own))R.switchOff.identicalToTheBuildBeforeTheSwitch++;else R.switchOff.differentFromTheBuildBeforeTheSwitch++;}
 // both of the athlete's switches on: the clear-day support first, then this dose, which counts its sets
 {const c=make({...raw,equipment:[...equipment,CLEAR]}),both=make({...raw,equipment:[...equipment,CLEAR,ON]}),freeC=make({...raw,equipment:[...equipment,CLEAR],combat:{},combatMinutes:{}}),B2=R.bothSwitchesOn;B2.programmes++;
  const gotBoth=both.weeks.some((w,i)=>w.sessions.some((s,j)=>combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength')&&JSON.stringify(s)!==JSON.stringify(c.weeks[i].sessions[j])));if(gotBoth)B2.getTheDose++;
  let more=false,other=false,three=false,over=false;
  both.weeks.forEach((w,i)=>{w.sessions.forEach((s,j)=>{const doseDay=combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength');
    if(!doseDay){if(JSON.stringify(s)!==JSON.stringify(c.weeks[i].sessions[j]))other=true;return;}
    if(s.blocks.some(b=>b.kind==='strength'&&b.sets>2))three=true;if(s.plannedMinutes>s.minutes)over=true;});
   if(w.phase!=='recovery'&&freeC.weeks[i].phase===w.phase&&w.sessions.some(s=>combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength'))&&strength(w)>strength(freeC.weeks[i]))more=true;});
  if(more)B2.moreStrengthThanWithNoSparring++;if(other)B2.anotherVisitChangedByTheDose++;if(three)B2.moreThanTwoSetsOfALift++;if(over)B2.visitOverItsTime++;}
 const fixed=!hardDayVisitOffer(raw,own);if(fixed)R.immovable.programmes++;
 for(const g of [cw,'kit: '+kit,minutes+' min',days.length+' gym days']){const G=R.byGroup[g]??={visits:0,dose:0,without:0,with:0};G.visits++;if(got)G.dose++;G.without+=avg(own,strength);G.with+=avg(p,strength);}
 const s0=avg(own,strength),s1=avg(p,strength);R.strengthSetsPerNormalWeek.withoutIt+=s0;R.strengthSetsPerNormalWeek.withIt+=s1;if(s0<4)R.underFourStrengthSetsAWeek.withoutIt++;if(s1<4)R.underFourStrengthSetsAWeek.withIt++;
 const cardio=w=>blocks(w).filter(b=>b.kind==='aerobic').reduce((m,b)=>m+b.minutes,0);R.easyCardioMinutesPerNormalWeek.withoutIt+=avg(own,cardio);R.easyCardioMinutesPerNormalWeek.withIt+=avg(p,cardio);
 if(fixed){R.immovable.strengthSetsPerNormalWeek.withoutIt+=s0;R.immovable.strengthSetsPerNormalWeek.withIt+=s1;if(got)R.immovable.getTheDose++;}
 if(JSON.stringify(p.profile)!==JSON.stringify(own.profile))C.profileChanged++;
 // no dose given: the programme is the same in every part but the list of the athlete's own choices, which now holds the switch
 if(!got){if(JSON.stringify({...p,equipment:null})!==JSON.stringify({...own,equipment:null})||JSON.stringify(p.equipment)!==JSON.stringify([...own.equipment,ON]))C.anotherVisitChanged++;continue;}R.getTheDose++;const bad=new Set();
 p.weeks.forEach((w,i)=>{const v=own.weeks[i];if(w.phase==='recovery'){if(JSON.stringify(w)!==JSON.stringify(v))bad.add('recoveryWeekChanged');return;}let such=0;
  w.sessions.forEach((s,j)=>{const lifts=s.blocks.filter(b=>b.kind==='strength');if(!(combat[s.day]==='hard'&&lifts.length)){if(JSON.stringify(s)!==JSON.stringify(v.sessions[j]))bad.add('anotherVisitChanged');return;}
   such++;const total=lifts.reduce((m,b)=>m+b.sets,0);if(i===1)R.setsOnTheSparringDay[total]=(R.setsOnTheSparringDay[total]||0)+1;
   if(lifts.some(b=>b.sets>2))bad.add('moreThanTwoSetsOfALift');if(lifts.length>3)bad.add('moreThanThreeLifts');if(s.blocks.some(b=>b.loadingIntent==='primary-strength'||b.kind==='strength'&&b.reps[1]<8&&b.id!=='pullup'&&!b.unloaded))bad.add('heavyLowRepWork');if(s.blocks.some(b=>b.kind==='power'||b.kind==='interval'))bad.add('jumpsOrThrows');if(s.plannedMinutes>s.minutes)bad.add('visitOverItsTime');
   if(hard.some(h=>h!==s.day&&[1,6].includes(gap(s.day,h))))bad.add('besideAnotherHardDay');if(!s.warnings.some(t=>t.includes('at least six hours')))bad.add('noSixHourNote');
   try{const y=doseForReadiness(s,'Y',{equipment}),r=doseForReadiness(s,'R',{equipment});if(y.plannedMinutes>s.minutes)bad.add('amberOrRedVersionFails');if(r.blocks.some(b=>b.sets))bad.add('redVersionKeepsLifting');}catch{bad.add('amberOrRedVersionFails');}
  });if(such>2)bad.add('moreThanTwoSuchVisitsAWeek');});
 const free=make({...raw,combat:{},combatMinutes:{}});p.weeks.forEach((w,i)=>{if(w.phase!=='recovery'&&free.weeks[i].phase===w.phase&&w.sessions.some(s=>combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength'))&&strength(w)>strength(free.weeks[i]))bad.add('moreStrengthThanWithNoSparring');});
 for(const b of bad)C[b]++;
 if(n++%7===0){const l=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),{...raw,equipment:[...equipment,ON]},{today:raw.start,confirmed:true}),text=JSON.stringify({schema:1,revision:1,ledger:l});try{B.validateAdaptiveBackup(JSON.parse(text));}catch{C.savedRecordRefused++;}
  const l0=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true}),text0=JSON.stringify({schema:1,revision:1,ledger:l0});try{B.validateAdaptiveBackup(JSON.parse(text0));}catch{C.savedRecordRefused++;}
  for(const o of O)for(const [which,led,txt] of [['savedWithTheSwitchOff',l0,text0],['savedWithTheSwitchOn',l,text]]){const T=R.olderBuilds[which][o.sha];try{const x=o.B.validateAdaptiveBackup(JSON.parse(txt));T.opens++;if(led.plans[0].weeks.every(w=>w.sessions.every(s=>JSON.stringify(o.L.adaptiveDay(x.ledger,s.date).session)===JSON.stringify(s))))T.showsTheWeekAsSaved++;}catch{T.refuses++;}}}
}
const r1=x=>Math.round(10*x)/10,N=R.withAVisitOnAHardDay;for(const o of [R.strengthSetsPerNormalWeek,R.easyCardioMinutesPerNormalWeek])for(const q of Object.keys(o))o[q]=r1(o[q]/N);for(const q of ['withoutIt','withIt'])R.immovable.strengthSetsPerNormalWeek[q]=r1(R.immovable.strengthSetsPerNormalWeek[q]/R.immovable.programmes);
for(const G of Object.values(R.byGroup)){G.without=r1(G.without/G.visits);G.with=r1(G.with/G.visits);}
{const B2=R.bothSwitchesOn;R.checksFailed=Object.values(C).reduce((a,b)=>a+b,0)+(R.switchOff.differentFromTheBuildBeforeTheSwitch||0)+(R.strengthOnAHardDayWithTheSwitchOff||0)+B2.moreStrengthThanWithNoSparring+B2.anotherVisitChangedByTheDose+B2.moreThanTwoSetsOfALift+B2.visitOverItsTime+Object.values(R.olderBuilds.savedWithTheSwitchOff).reduce((a,t)=>a+t.refuses+(t.opens-t.showsTheWeekAsSaved),0);}console.log(JSON.stringify(R,null,1));if(OUT)writeFileSync(OUT,JSON.stringify(R,null,1)+'\n');if(R.checksFailed)process.exitCode=1;
