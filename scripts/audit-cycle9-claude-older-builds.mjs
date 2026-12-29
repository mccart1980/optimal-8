// Claude, Cycle 9. Compare-only. Can an OLDER build of the app open a record saved by this one, show the same sessions
// and start the workout? Cycle 9 adds a "tempo" line to some blocks, new rep ranges and a floor press for fighters.
// 5,040 hardest-to-serve fighter profiles are sampled one in five; each is saved here and opened by each older checkout.
//   node scripts/audit-cycle9-claude-older-builds.mjs <older checkout> [<another older checkout> ...]
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),olds=process.argv.slice(2).map(x=>resolve(x));
if(!olds.length)throw Error('Pass at least one older checkout.');
const mod=(r,n)=>import(pathToFileURL(r+'/src/'+n)),sha=r=>execFileSync('git',['-C',r,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const L=await mod(repo,'adaptive-ledger.js'),B=await mod(repo,'adaptive-backup-schema.js');
const kits={'no kit':['space','outdoor-route'],'no kit, can jump':['space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells only':['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready'],'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready']};
const W=['mon','tue','wed','thu','fri','sat','sun'],PAIRS=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)PAIRS.push([W[a],W[b]]);
const COMBAT=[[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],[{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]];
const S='2026-12-28',add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const R={candidate:sha(repo),saved:0,withATempoLine:0,withAFloorPress:0,withSixToEight:0,older:{}};let n=0;
const O=[];for(const o of olds)O.push({root:o,sha:sha(o),L:await mod(o,'adaptive-ledger.js'),B:await mod(o,'adaptive-backup-schema.js')});
for(const o of O)R.older[o.sha.slice(0,7)]={opens:0,refuses:0,showsEverySessionOfTheTwelveWeeksAsSaved:0,startsAWorkoutInWeekSix:0,firstRefusal:null};
for(const [combat,combatMinutes] of COMBAT)for(const days of PAIRS)for(const minutes of [30,45])for(const equipment of Object.values(kits))for(const priority of ['strength','power','balanced'])for(const experience of ['some','experienced']){
 if(n++%5)continue;
 const raw={id:'athlete-local',version:1,start:S,age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes};
 const l=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:S,confirmed:true}),plan=l.plans[0],text=JSON.stringify({schema:1,revision:1,ledger:l});
 B.validateAdaptiveBackup(JSON.parse(text));R.saved++;
 const all=plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks));if(all.some(b=>b.tempo))R.withATempoLine++;if(all.some(b=>b.id==='db-floor-press'))R.withAFloorPress++;if(all.some(b=>['back-squat','trap-deadlift','bench','rdl'].includes(b.id)&&b.reps?.[1]===8&&b.reps[0]===6))R.withSixToEight++;
 for(const o of O){const T=R.older[o.sha.slice(0,7)];let opened;
  try{opened=o.B.validateAdaptiveBackup(JSON.parse(text));if(JSON.stringify(opened)!==text)throw Error('opened, but not byte for byte');T.opens++;}catch(e){T.refuses++;T.firstRefusal??=e.message.slice(0,120);continue;}
  if(plan.weeks.every(w=>w.sessions.every(s=>JSON.stringify(o.L.adaptiveDay(opened.ledger,s.date).session)===JSON.stringify(s))))T.showsEverySessionOfTheTwelveWeeksAsSaved++;
  const s=plan.weeks[5].sessions.find(x=>x.stress!=='easy')||plan.weeks[5].sessions[0];
  try{const started=o.L.beginAdaptiveSession(opened.ledger,s.date,{today:s.date,readiness:'G',cleared:true});if(JSON.stringify(Object.values(started.sessions)[0].dose.blocks)===JSON.stringify(s.blocks))T.startsAWorkoutInWeekSix++;}catch{}
 }
}
console.log(JSON.stringify(R,null,1));
