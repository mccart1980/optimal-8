// Claude, Cycle 9. Compare-only: reads what a checkout builds. Changes no programme, is not imported by the app.
//
// The fighters the owner named as hardest to serve: frequent sparring, TWO SHORT gym visits, restricted kit.
// 5,040 invented profiles: 4 combat weeks x every pair of gym days (21) x 30 or 45 minutes x 5 kits x 3 goals x 2
// levels of experience. For each programme, over its normal (non-recovery) weeks:
//   strength   loaded sets a week on the four main patterns (squat, hinge, push, pull); bodyweight sets on them;
//              how many of the four patterns are trained at all, and how many twice a week
//   progress   does the planned work move between week 1 and week 9 (sets, reps, exercise or rest)?
//   power      genuine explosive reps a week (technique-only work is not counted); every normal week or not
//   time       minutes planned against minutes available
// With --baseline-root <checkout> the same is measured there and every programme is compared: nothing may be lower.
//
//   node scripts/audit-cycle9-claude-hard-to-serve-fighters.mjs [out.json] [--baseline-root <checkout>] [--examples]
//   ENGINE_ROOT=<checkout> to read another tree.
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const ARGS=process.argv.slice(2),repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const BASE=ARGS.includes('--baseline-root')?resolve(ARGS[ARGS.indexOf('--baseline-root')+1]):null,OUT=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--baseline-root'),EX=ARGS.includes('--examples');
const mod=(r,n)=>import(pathToFileURL(r+'/src/'+n));
const make=(await mod(repo,'adaptive-prescription-core.js')).createAdaptivePrescription,makeBase=BASE?(await mod(BASE,'adaptive-prescription-core.js')).createAdaptivePrescription:null;
const sha=r=>{try{return execFileSync('git',['-C',r,'rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{return null;}};
export const KITS={'no kit':['space','outdoor-route'],'no kit, can jump':['space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells only':['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'],
 'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],
 'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready']};
const W=['mon','tue','wed','thu','fri','sat','sun'],near=(a,b)=>[0,1,6].includes(Math.abs(W.indexOf(a)-W.indexOf(b)));
const COMBAT={'two hard days':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard and one moderate':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],'three hard (Mon Wed Fri)':[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],'three hard (Tue Thu Sat)':[{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]};
const PAIRS=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)PAIRS.push([W[a],W[b]]);
const MAIN=['squat','hinge','push','pull'],isExp=b=>b.kind==='power'&&!b.techniqueOnly,isMain=b=>b.kind==='strength'&&MAIN.includes(b.pattern),NOLOAD=['pushup','knee-pushup','lunge','bodyweight-squat','unloaded-hip-hinge'],bodyweight=b=>!!b.unloaded||NOLOAD.includes(b.id);
const measure=p=>{const normal=p.weeks.filter(w=>w.phase!=='recovery'),n=normal.length,avg=f=>normal.reduce((s,w)=>s+f(w),0)/n,blocks=w=>w.sessions.flatMap(s=>s.blocks);
 const sets=(w,f)=>blocks(w).filter(f).reduce((s,b)=>s+(b.sets||0),0);
 const sig=w=>JSON.stringify(w.sessions.map(s=>s.blocks.map(b=>[b.id,b.sets??null,b.reps??null,b.restSeconds??null,b.minutes??null,b.tempo??null])));
 const first=p.weeks.find(w=>w.week===1),ninth=p.weeks.find(w=>w.week===9)||normal.at(-1);
 return {loadedMainSets:avg(w=>sets(w,b=>isMain(b)&&!bodyweight(b))),bodyweightMainSets:avg(w=>sets(w,b=>isMain(b)&&bodyweight(b))),loadedPressSets:avg(w=>sets(w,b=>isMain(b)&&b.pattern==='push'&&!bodyweight(b))),bodyweightTopReps:avg(w=>blocks(w).filter(b=>isMain(b)&&bodyweight(b)&&b.reps).reduce((s,b)=>s+b.sets*b.reps[1]*(b.unilateral?2:1),0)),
  patterns:avg(w=>MAIN.filter(m=>blocks(w).some(b=>isMain(b)&&b.pattern===m)).length),patternsTwice:avg(w=>MAIN.filter(m=>w.sessions.filter(s=>s.blocks.some(b=>isMain(b)&&b.pattern===m)).length>=2).length),
  explosiveReps:avg(w=>blocks(w).filter(isExp).reduce((s,b)=>s+b.sets*b.reps[1]*(b.unilateral?2:1),0)),explosiveEvery:normal.every(w=>blocks(w).some(isExp)),
  minutesPlanned:avg(w=>w.sessions.reduce((s,x)=>s+x.plannedMinutes,0)),minutesAvailable:avg(w=>w.sessions.reduce((s,x)=>s+x.minutes,0)),
  easyAerobicMinutes:avg(w=>sets(w,()=>false)+blocks(w).filter(b=>b.kind==='aerobic').reduce((s,b)=>s+(b.minutes||0),0)),allSets:avg(w=>sets(w,()=>true)),
  plannedWorkMoves:sig(first)!==sig(ninth),visits:avg(w=>w.sessions.length),mainSets:avg(w=>sets(w,isMain))};};
const KEYS=['loadedMainSets','bodyweightMainSets','loadedPressSets','bodyweightTopReps','patterns','patternsTwice','explosiveReps','minutesPlanned','allSets'];
const groups={},add=(g,m,b)=>{const G=groups[g]??={programmes:0,explosiveEveryNormalWeek:0,plannedWorkMovesBetweenWeek1And9:0,minutesAvailable:0,sum:Object.fromEntries(KEYS.map(k=>[k,0])),...(b?{base:{explosiveEveryNormalWeek:0,sum:Object.fromEntries(KEYS.map(k=>[k,0]))}}:{})};
 G.programmes++;if(m.explosiveEvery)G.explosiveEveryNormalWeek++;if(m.plannedWorkMoves)G.plannedWorkMovesBetweenWeek1And9++;G.minutesAvailable+=m.minutesAvailable;for(const k of KEYS)G.sum[k]+=m[k];
 if(b){if(b.explosiveEvery)G.base.explosiveEveryNormalWeek++;for(const k of KEYS)G.base.sum[k]+=b[k];}};
const R={note:'Claude, Cycle 9: the hardest-to-serve fighters. Invented profiles only. Compare-only.',source:sha(repo),baseline:BASE?sha(BASE):null,programmes:0,failedToBuild:0,
 comparedWithTheBaseline:BASE?{programmesWithLess:{},programmesWithMore:{},programmesOverTheirTime:0}:null,examples:[]};
const PROTECT=['loadedMainSets','loadedPressSets','patterns','patternsTwice','explosiveReps','allSets','mainSets'];
for(const [cw,[combat,combatMinutes]] of Object.entries(COMBAT))for(const days of PAIRS)for(const minutes of [30,45])for(const [kit,equipment] of Object.entries(KITS))for(const priority of ['strength','power','balanced'])for(const experience of ['some','experienced']){
 const raw={id:'w',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};let p,b=null;
 try{p=make(raw);if(makeBase)b=makeBase(raw);}catch{R.failedToBuild++;continue;}
 R.programmes++;const m=measure(p),mb=b?measure(b):null;
 const hard=W.filter(d=>combat[d]==='hard'),clear=days.filter(d=>!hard.some(h=>near(h,d))).length;
 for(const g of ['ALL','combat: '+cw,'kit: '+kit,'visit: '+minutes+' min','goal: '+priority,'clear gym days: '+clear,`${cw} | ${minutes} min | ${kit}`])add(g,m,mb);
 if(mb){const C=R.comparedWithTheBaseline;for(const k of PROTECT){if(m[k]<mb[k]-1e-9)C.programmesWithLess[k]=(C.programmesWithLess[k]||0)+1;if(m[k]>mb[k]+1e-9)C.programmesWithMore[k]=(C.programmesWithMore[k]||0)+1;}
  if(p.weeks.some(w=>w.sessions.some(s=>s.plannedMinutes>s.minutes)))C.programmesOverTheirTime++;}
 if(EX&&priority==='strength'&&experience==='some'&&days.join()==='mon,thu'&&minutes===30)R.examples.push({combat:cw,kit,days,minutes,week2:p.weeks[1].sessions.map(s=>({day:s.day,stress:s.stress,kind:s.kind,planned:s.plannedMinutes+'/'+s.minutes,blocks:s.blocks.map(b=>`${b.id} ${b.sets??''}${b.reps?'x'+b.reps.join('-'):''}${b.unloaded?' bw':''} ${b.minutes}m`)})),reason:(p.warnings.find(t=>t.startsWith('No jumps or throws'))||'').slice(0,160)});
}
const fin=G=>{const n=G.programmes,o={programmes:n,explosiveEveryNormalWeek:G.explosiveEveryNormalWeek,plannedWorkMovesBetweenWeek1And9:G.plannedWorkMovesBetweenWeek1And9,minutesUsedPct:Math.round(100*G.sum.minutesPlanned/G.minutesAvailable)};
 for(const k of KEYS)o[k+'PerWeek']=Math.round(10*G.sum[k]/n)/10;if(G.base){o.atTheBaseline={explosiveEveryNormalWeek:G.base.explosiveEveryNormalWeek};for(const k of KEYS)o.atTheBaseline[k+'PerWeek']=Math.round(10*G.base.sum[k]/n)/10;}return o;};
R.groups=Object.fromEntries(Object.entries(groups).map(([k,G])=>[k,fin(G)]));
console.log(JSON.stringify(R,null,1));if(OUT)writeFileSync(OUT,JSON.stringify(R,null,1)+'\n');
