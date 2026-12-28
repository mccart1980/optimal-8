// Claude, Cycle 6. Compare-only: invented athletes, changes no programme and is not imported by the app.
// Question: would changing ONE gym day, only if the athlete really can train that day, take loaded leg work away
// from the day before hard sparring (or from between two hard sparring days) with nothing lost in any week?
// A change counts only if, in every normal week, loaded leg sets, pressing sets, trunk sets and explosive reps are
// all at least what they were, there is no extra hard gym visit, the low-stress day is kept, every session fits its
// time, and explosive and heavy low-rep work stay where the engine's own rules allow. The engine is used as it is.
// Run: node scripts/compare-cycle6-claude-day-change.mjs [out.json]   (ENGINE_ROOT=<repo> to read another tree)
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const {createAdaptivePrescription:make}=await import(pathToFileURL(root+'/src/adaptive-prescription-core.js'));
const {WEEKDAYS,heavySportWindow}=await import(pathToFileURL(root+'/src/adaptive-schedule.js'));
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['one hard',{thu:'hard'},{thu:90}],['two hard',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const loaded=b=>b.kind==='strength'&&!b.unloaded&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const leg=b=>loaded(b)&&['squat','hinge'].includes(b.pattern);
const idx=d=>WEEKDAYS.indexOf(d),near=(a,b)=>[0,1,6].includes(Math.abs(idx(a)-idx(b)));
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),blocks=w=>w.sessions.flatMap(s=>s.blocks);
const out={};
for(const [combat,work,combatMinutes] of combats){
 const hard=Object.keys(work).filter(d=>work[d]==='hard');
 const slot=day=>{if(hard.includes(day))return 'same';const b=hard.some(h=>(idx(h)-idx(day)+7)%7===1),a=hard.some(h=>(idx(day)-idx(h)+7)%7===1);return b&&a?'between':b?'before':a?'after':'clear';};
 const measure=w=>({lower:sum(blocks(w).filter(leg),b=>b.sets),press:sum(blocks(w).filter(b=>loaded(b)&&b.pattern==='push'),b=>b.sets),trunk:sum(blocks(w).filter(b=>b.pattern==='trunk'),b=>b.sets||0),power:sum(blocks(w).filter(b=>b.kind==='power'&&!b.techniqueOnly),b=>b.sets*b.reps[1]*(b.unilateral?2:1)),hardVisits:w.sessions.filter(s=>s.stress==='hard').length,
  there:sum(w.sessions.filter(s=>['before','between'].includes(slot(s.day))),s=>sum(s.blocks.filter(leg),b=>b.sets)),rest:WEEKDAYS.some(d=>!['hard','moderate'].includes(work[d])&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'))});
 const valid=p=>p.weeks.every(w=>w.sessions.every(s=>s.plannedMinutes<=s.minutes&&s.blocks.every(b=>(b.loadingIntent!=='primary-strength'||heavySportWindow(p.profile,s.day))&&(b.kind!=='power'||w.phase!=='recovery'&&!hard.some(h=>near(h,s.day))))));
 const g=out[combat]={profiles:0,withASpareClearDay:0,aSwapTakesLegWorkAwayWithNothingLost:0,ofThoseItClearsEveryWeek:0,legSetsThereBefore:0,legSetsThereAfterBestSwap:0,alsoGainsSets:0,swaps:{}};
 for(const [kit,equipment] of Object.entries(kits))for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
  const raw={id:'q',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat:work,combatMinutes};
  const base=make(raw),old=base.weeks.filter(w=>w.phase!=='recovery').map(measure);g.profiles++;
  const thereOld=sum(old,w=>w.there);g.legSetsThereBefore+=thereOld;
  const targets=WEEKDAYS.filter(d=>!days.includes(d)&&!work[d]&&!hard.some(h=>near(h,d))),donors=days.filter(d=>hard.some(h=>near(h,d)));
  if(!targets.length||!donors.length||!thereOld){g.legSetsThereAfterBestSwap+=thereOld;continue;}
  g.withASpareClearDay++;let best=null;
  for(const to of targets)for(const from of donors){
   const p=make({...raw,days:days.map(d=>d===from?to:d)});if(!valid(p))continue;
   const next=p.weeks.filter(w=>w.phase!=='recovery').map(measure);
   if(next.some((w,i)=>w.lower<old[i].lower||w.press<old[i].press||w.trunk<old[i].trunk||w.power<old[i].power||w.hardVisits>old[i].hardVisits||old[i].rest&&!w.rest))continue;
   const there=sum(next,w=>w.there);if(there>=thereOld)continue;
   if(!best||there<best.there)best={from,to,there,gain:sum(next,w=>w.lower+w.press)-sum(old,w=>w.lower+w.press)+(sum(next,w=>w.power)-sum(old,w=>w.power))};
  }
  if(best){g.aSwapTakesLegWorkAwayWithNothingLost++;if(best.there===0)g.ofThoseItClearsEveryWeek++;if(best.gain>0)g.alsoGainsSets++;g.legSetsThereAfterBestSwap+=best.there;g.swaps[best.from+' to '+best.to]=(g.swaps[best.from+' to '+best.to]||0)+1;}else g.legSetsThereAfterBestSwap+=thereOld;
 }
}
const total={profiles:0,aSwapTakesLegWorkAwayWithNothingLost:0,ofThoseItClearsEveryWeek:0,legSetsThereBefore:0,legSetsThereAfterBestSwap:0};
for(const g of Object.values(out))for(const k of Object.keys(total))total[k]+=g[k];
const git=(...a)=>{try{return execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const result={note:'Claude Cycle 6 compare-only optional day change. Invented athletes. No programme is changed by this script.',engineSource:git('rev-parse','HEAD'),total,groups:out};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,1));
console.log(JSON.stringify(result,null,1));
