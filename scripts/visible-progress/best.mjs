// How often could the finish card truthfully say a lift is the best yet, held to safety limits? Compare-only.
import {train,mk,KITS,L,loaded,isBar} from './sim.mjs';
const rowsOf=(r,id)=>Object.values(r.sets||{}).filter(x=>x.exerciseId===id&&x.completed===true).sort((a,b)=>a.index-b.index);
const stop=r=>['R','ill'].includes(r.readiness)||r.dose?.actualDose==='hold'||['pain','illness','other'].includes(r.stopReason)||r.dose?.returningAfterBreak;
// TODAY's work on lift b is the best yet: heavier than ever for at least today's lowest reps, or more reps at the heaviest weight used.
// Held to: green day, normal dose, whole workout finished, every set logged at one weight, at or above the lowest reps; the reserve within
// `slack` of what was asked; never heavier than the app offered that day; never credit for reps past the top of the range or the app's target.
export function best(ledger,rec,b,step,slack=1){
 if(rec.status!=='completed'||rec.readiness!=='G'||rec.dose.actualDose!=='normal'||rec.dose.phase==='recovery'||stop(rec))return null;
 const now=rowsOf(rec,b.id);if(now.length!==b.sets||now.some(x=>x.weight!==now[0].weight||x.reps<b.reps[0]||x.rir==null||x.rir<b.effort.min-slack))return null;
 const earlier=Object.values(ledger.sessions).filter(r=>r.date<rec.date&&rowsOf(r,b.id).length);if(!earlier.length)return null;
 if((rec.swaps||[]).some(x=>x.to===b.id))return null;
 const clean=earlier.filter(r=>!stop(r)),sets=clean.flatMap(r=>rowsOf(r,b.id).map(x=>({...x,low:r.dose.blocks.find(q=>q.id===b.id)?.reps?.[0]??1}))).filter(x=>x.reps>=Math.min(x.low,b.reps[0]));if(!sets.length)return null;
 const kg=now[0].weight,top=Math.max(...sets.map(x=>x.weight));
 const without={...ledger,sessions:Object.fromEntries(Object.entries(ledger.sessions).filter(([,r])=>r.date!==rec.date))};
 let a=null;try{a=L.adaptiveProgressionAdvice(without,b.id,rec.date,b,{readiness:'G',increment:step(b.id)}).suggestion;}catch{}
 const ceiling=Math.max(b.reps[1],Number.isInteger(a?.targetReps)?a.targetReps:0);
 if(kg>top)return a&&a.kg>=kg&&['increase','trial-increase'].includes(a.kind)?{kind:'weight',kg,reps:now[0].reps,was:top}:null;
 if(kg<top)return null;
 // the same weight: compare whole sessions with the same number of sets, total reps, each set counted no further than its ceiling
 const tot=rs=>rs.reduce((n,x)=>n+Math.min(x.reps,ceiling),0),prior=clean.map(r=>rowsOf(r,b.id)).filter(r=>r.length===now.length&&r.every(x=>x.weight===kg)).map(tot);
 if(!prior.length)return null;const m=Math.max(...prior);return tot(now)>m?{kind:'reps',kg,reps:tot(now),was:m}:null;
}
if(process.argv[1].endsWith('/best.mjs')||process.argv[1]==='best.mjs'){const T={};for(const size of ['light','middle','strong'])for(const slack of [0,1]){const g=T[size+(slack?' · within 1':' · full reserve')]={people:0,s:0,strict:0,b:0,e:0,eb:0,none:0,first4:0};let seed=1;const step=id=>isBar(id)?2.5:2;
 for(const equipment of Object.values(KITS))for(const days of [['wed'],['mon','thu'],['mon','wed','sat']])for(const experience of ['new','some'])for(const priority of ['balanced','strength','physique'])for(const minutes of [30,45])for(const perWeek of [.006,.012]){seed++;let eb=0;
  const hit=new Map();const r=train(mk({equipment,days,experience,priority,minutes}),{size,seed,perWeek,onSession:(ledger,rec,n)=>{hit.set(rec.date,rec.dose.blocks.filter(loaded).filter(b=>best(ledger,rec,b,step,slack)).length);}});
  g.people++;for(const s of r.sessions){if(s.first===s.lifts||!s.lifts||s.phase==='recovery')continue;g.s++;if(s.up)g.strict++;if(hit.get(s.date))g.b++;if(s.n<28){g.e++;if(hit.get(s.date)){g.eb++;eb++;}}}if(!eb)g.none++;}}
 const p=(a,b)=>Math.round(100*a/b)+'%';console.table(Object.fromEntries(Object.entries(T).map(([k,g])=>[k,{'shown now':p(g.strict,g.s),'best yet':p(g.b,g.s),'first 28 days':p(g.eb,g.e),'people with none in 28 days':p(g.none,g.people)}])));}
