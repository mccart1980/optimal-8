// Claude, Cycle 9. TEST VERSION of a small strength dose on a hard sparring day (owner: "Yes, small dose", 29 December
// 2026, as a test build first). Compare-only: no screen sets strengthOnSparringDay. Every fighter with a gym visit on a
// hard sparring day is built with and without it, and the finished programmes are compared.
//   node scripts/audit-cycle9-claude-sparring-day-strength-test.mjs [out.json] [--older <checkout> ...]
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const ARGS=process.argv.slice(2),k=ARGS.indexOf('--older'),olds=k<0?[]:ARGS.slice(k+1).map(x=>resolve(x)),OUT=(k<0?ARGS:ARGS.slice(0,k))[0];
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),mod=(r,n)=>import(pathToFileURL(r+'/src/'+n)),sha=r=>execFileSync('git',['-C',r,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const {createAdaptivePrescription:make,doseForReadiness}=await mod(repo,'adaptive-prescription-core.js'),{hardDayVisitOffer}=await mod(repo,'adaptive-availability-option.js'),L=await mod(repo,'adaptive-ledger.js'),B=await mod(repo,'adaptive-backup-schema.js');
const O=[];for(const o of olds)O.push({sha:sha(o).slice(0,7),L:await mod(o,'adaptive-ledger.js'),B:await mod(o,'adaptive-backup-schema.js')});
const W=['mon','tue','wed','thu','fri','sat','sun'],gap=(a,b)=>(W.indexOf(b)-W.indexOf(a)+7)%7;
const KITS={'no kit':['space','outdoor-route'],'dumbbells only':['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready']};
const COMBAT={'one hard day':{thu:'hard'},'two hard days':{tue:'hard',thu:'hard'},'three hard (Mon Wed Fri)':{mon:'hard',wed:'hard',fri:'hard'},'three hard (Tue Thu Sat)':{tue:'hard',thu:'hard',sat:'hard'},'two hard days running':{tue:'hard',wed:'hard'}};
const LAYOUTS=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++){LAYOUTS.push([W[a],W[b]]);for(let c=b+1;c<7;c++)LAYOUTS.push([W[a],W[b],W[c]]);}
const blocks=w=>w.sessions.flatMap(s=>s.blocks),strength=w=>blocks(w).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0),avg=(p,f)=>{const n=p.weeks.filter(w=>w.phase!=='recovery');return n.reduce((s,w)=>s+f(w),0)/n.length;};
const R={note:'Claude, Cycle 9: small strength dose on a hard sparring day. TEST VERSION, not reachable from the app. Invented athletes only.',source:sha(repo),withAVisitOnAHardDay:0,getTheDose:0,strengthSetsPerNormalWeek:{withoutIt:0,withIt:0},underFourStrengthSetsAWeek:{withoutIt:0,withIt:0},easyCardioMinutesPerNormalWeek:{withoutIt:0,withIt:0},setsOnTheSparringDay:{},
 immovable:{note:'no other day is offered by the app',programmes:0,getTheDose:0,strengthSetsPerNormalWeek:{withoutIt:0,withIt:0}},checks:{moreStrengthThanWithNoSparring:0,anotherVisitChanged:0,recoveryWeekChanged:0,moreThanTwoSetsOfALift:0,moreThanThreeLifts:0,heavyLowRepWork:0,jumpsOrThrows:0,visitOverItsTime:0,moreThanTwoSuchVisitsAWeek:0,besideAnotherHardDay:0,noSixHourNote:0,amberOrRedVersionFails:0,redVersionKeepsLifting:0,profileChanged:0,savedRecordRefused:0},olderBuilds:Object.fromEntries(O.map(o=>[o.sha,{opens:0,refuses:0,showsTheWeekAsSaved:0}])),byGroup:{}};
let n=0;const C=R.checks;
for(const [cw,combat] of Object.entries(COMBAT))for(const days of LAYOUTS)for(const minutes of [30,45,60])for(const [kit,equipment] of Object.entries(KITS))for(const priority of ['strength','power','balanced'])for(const experience of ['some','experienced']){
 const hard=Object.keys(combat);if(!days.some(d=>hard.includes(d)))continue;R.withAVisitOnAHardDay++;
 const raw={id:'athlete-local',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes:Object.fromEntries(hard.map(d=>[d,90]))},own=make(raw),p=make({...raw,strengthOnSparringDay:true}),got=p.strengthOnSparringDay===true;
 const fixed=!hardDayVisitOffer(raw,own);if(fixed)R.immovable.programmes++;
 for(const g of [cw,'kit: '+kit,minutes+' min',days.length+' gym days']){const G=R.byGroup[g]??={visits:0,dose:0,without:0,with:0};G.visits++;if(got)G.dose++;G.without+=avg(own,strength);G.with+=avg(p,strength);}
 const s0=avg(own,strength),s1=avg(p,strength);R.strengthSetsPerNormalWeek.withoutIt+=s0;R.strengthSetsPerNormalWeek.withIt+=s1;if(s0<4)R.underFourStrengthSetsAWeek.withoutIt++;if(s1<4)R.underFourStrengthSetsAWeek.withIt++;
 const cardio=w=>blocks(w).filter(b=>b.kind==='aerobic').reduce((m,b)=>m+b.minutes,0);R.easyCardioMinutesPerNormalWeek.withoutIt+=avg(own,cardio);R.easyCardioMinutesPerNormalWeek.withIt+=avg(p,cardio);
 if(fixed){R.immovable.strengthSetsPerNormalWeek.withoutIt+=s0;R.immovable.strengthSetsPerNormalWeek.withIt+=s1;if(got)R.immovable.getTheDose++;}
 if(JSON.stringify(p.profile)!==JSON.stringify(own.profile))C.profileChanged++;
 if(!got){if(JSON.stringify(p)!==JSON.stringify(own))C.anotherVisitChanged++;continue;}R.getTheDose++;const bad=new Set();
 p.weeks.forEach((w,i)=>{const v=own.weeks[i];if(w.phase==='recovery'){if(JSON.stringify(w)!==JSON.stringify(v))bad.add('recoveryWeekChanged');return;}let such=0;
  w.sessions.forEach((s,j)=>{const lifts=s.blocks.filter(b=>b.kind==='strength');if(!(combat[s.day]==='hard'&&lifts.length)){if(JSON.stringify(s)!==JSON.stringify(v.sessions[j]))bad.add('anotherVisitChanged');return;}
   such++;const total=lifts.reduce((m,b)=>m+b.sets,0);if(i===1)R.setsOnTheSparringDay[total]=(R.setsOnTheSparringDay[total]||0)+1;
   if(lifts.some(b=>b.sets>2))bad.add('moreThanTwoSetsOfALift');if(lifts.length>3)bad.add('moreThanThreeLifts');if(s.blocks.some(b=>b.loadingIntent==='primary-strength'||b.kind==='strength'&&b.reps[1]<8&&b.id!=='pullup'&&!b.unloaded))bad.add('heavyLowRepWork');if(s.blocks.some(b=>b.kind==='power'||b.kind==='interval'))bad.add('jumpsOrThrows');if(s.plannedMinutes>s.minutes)bad.add('visitOverItsTime');
   if(hard.some(h=>h!==s.day&&[1,6].includes(gap(s.day,h))))bad.add('besideAnotherHardDay');if(!s.warnings.some(t=>t.includes('at least six hours')))bad.add('noSixHourNote');
   try{const y=doseForReadiness(s,'Y',{equipment}),r=doseForReadiness(s,'R',{equipment});if(y.plannedMinutes>s.minutes)bad.add('amberOrRedVersionFails');if(r.blocks.some(b=>b.sets))bad.add('redVersionKeepsLifting');}catch{bad.add('amberOrRedVersionFails');}
  });if(such>2)bad.add('moreThanTwoSuchVisitsAWeek');});
 const free=make({...raw,combat:{},combatMinutes:{}});p.weeks.forEach((w,i)=>{if(w.phase!=='recovery'&&free.weeks[i].phase===w.phase&&w.sessions.some(s=>combat[s.day]==='hard'&&s.blocks.some(b=>b.kind==='strength'))&&strength(w)>strength(free.weeks[i]))bad.add('moreStrengthThanWithNoSparring');});
 for(const b of bad)C[b]++;
 if(n++%7===0){const l=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),{...raw,strengthOnSparringDay:true},{today:raw.start,confirmed:true}),text=JSON.stringify({schema:1,revision:1,ledger:l});try{B.validateAdaptiveBackup(JSON.parse(text));}catch{C.savedRecordRefused++;}
  for(const o of O){const T=R.olderBuilds[o.sha];try{const x=o.B.validateAdaptiveBackup(JSON.parse(text));T.opens++;if(l.plans[0].weeks.every(w=>w.sessions.every(s=>JSON.stringify(o.L.adaptiveDay(x.ledger,s.date).session)===JSON.stringify(s))))T.showsTheWeekAsSaved++;}catch{T.refuses++;}}}
}
const r1=x=>Math.round(10*x)/10,N=R.withAVisitOnAHardDay;for(const o of [R.strengthSetsPerNormalWeek,R.easyCardioMinutesPerNormalWeek])for(const q of Object.keys(o))o[q]=r1(o[q]/N);for(const q of ['withoutIt','withIt'])R.immovable.strengthSetsPerNormalWeek[q]=r1(R.immovable.strengthSetsPerNormalWeek[q]/R.immovable.programmes);
for(const G of Object.values(R.byGroup)){G.without=r1(G.without/G.visits);G.with=r1(G.with/G.visits);}
R.checksFailed=Object.values(C).reduce((a,b)=>a+b,0);console.log(JSON.stringify(R,null,1));if(OUT)writeFileSync(OUT,JSON.stringify(R,null,1)+'\n');if(R.checksFailed)process.exitCode=1;
