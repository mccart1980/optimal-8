// Claude's compare-only look at where a fighter's gym work sits in the week
// relative to hard sparring, on the programme builder as it stands.
// It changes nothing: it reads programmes and counts.
//   node scripts/audit-cycle6-claude-sparring-slots.mjs [output.json]
// Same 576 invented fighter programmes as scripts/audit-cycle5-claude-grids.mjs.
// A gym day is one of:
//   same    the day of hard sparring
//   between the day after one hard session and the day before another
//   before  the day before hard sparring only
//   after   the day after hard sparring only
//   clear   none of these
import {writeFileSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {createAdaptivePrescription} from '../src/adaptive-prescription-core.js';
const KITS={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const LAYOUTS=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const COMBAT={'one hard day':[{thu:'hard'},{thu:90}],'two hard days':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard days and a moderate day':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const W=['mon','tue','wed','thu','fri','sat','sun'],UNLOADED=['pushup','knee-pushup','lunge','bodyweight-squat','unloaded-hip-hinge'];
const LOWER=['squat','hinge','single-leg','lunge','unilateral','knee','hip'];
const loaded=b=>b.kind==='strength'&&!b.unloaded&&!UNLOADED.includes(b.id),isLower=b=>LOWER.some(x=>String(b.pattern||'').includes(x));
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const slotOf=(day,combat)=>{const i=W.indexOf(day),hard=d=>combat[d]==='hard',same=hard(day),after=hard(W[(i+6)%7]),before=hard(W[(i+1)%7]);let runUp=7;for(let k=1;k<=7;k++)if(hard(W[(i+k)%7])){runUp=k;break;}return {slot:same?'same':after&&before?'between':before?'before':after?'after':'clear',runUp:same?0:runUp};};
const measure=s=>{const real=s.blocks.filter(b=>b.kind==='strength'||(b.kind==='power'&&!b.techniqueOnly));return {lower:sum(s.blocks.filter(b=>loaded(b)&&isLower(b)),b=>b.sets),upper:sum(s.blocks.filter(b=>loaded(b)&&!isLower(b)),b=>b.sets),explosive:sum(s.blocks.filter(b=>b.kind==='power'&&!b.techniqueOnly),b=>b.sets*b.reps[1]*(b.unilateral?2:1)),easyOnly:real.length===0};};
// What it costs the next hard session to put leg work on this kind of day. The day before, or between two hard
// sessions, costs most. The day after costs a little. A clear day costs nothing. Nothing is ever moved ONTO the
// day of hard sparring: those visits stay exactly as the builder left them.
const COST={before:3,between:3,same:1000,after:1,clear:0};
const permutations=a=>a.length<=1?[a]:a.flatMap((x,i)=>permutations([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p]));
const bySlot={},groups={},movedTo={};let weeks=0,weeksWithLegWorkBeforeOrBetween=0,weeksFixedBySwap=0,legSetsBeforeOrBetween=0,legSetsMovedBySwap=0;
const rows=[];
for(const [combatName,[combat,combatMinutes]] of Object.entries(COMBAT)){const g=groups[combatName]={programmes:0,weeks:0,legSetsBeforeOrBetween:0,weeksWithLegWorkBeforeOrBetween:0,weeksFixedBySwap:0,legSetsStillThereAfterBestSwap:0,legSetsAll:0,usefulVisitsPerWeek:[]};
 for(const [kit,equipment] of Object.entries(KITS))for(const days of LAYOUTS)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
  const plan=createAdaptivePrescription({id:'x',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes});g.programmes++;
  const slots=Object.fromEntries(days.map(d=>[d,slotOf(d,combat)]));
  for(const w of plan.weeks.filter(w=>w.phase!=='recovery')){weeks++;g.weeks++;
   const ms=w.sessions.map(s=>({day:s.day,...measure(s)}));
   for(const m of ms){const key=combatName+' | '+slots[m.day].slot,b=bySlot[key]||(bySlot[key]={visits:0,easyOnly:0,lower:0,upper:0,explosive:0});b.visits++;b.easyOnly+=m.easyOnly?1:0;b.lower+=m.lower;b.upper+=m.upper;b.explosive+=m.explosive;}
   g.usefulVisitsPerWeek.push(ms.filter(m=>!m.easyOnly).length);
   const cost=order=>sum(order.map((m,i)=>({m,slot:slots[ms[i].day].slot})),x=>x.m.lower*COST[x.slot]);
   const bad=order=>sum(order.map((m,i)=>({m,slot:slots[ms[i].day].slot})).filter(x=>x.slot==='before'||x.slot==='between'),x=>x.m.lower);
   const nowBad=bad(ms);g.legSetsAll+=sum(ms,m=>m.lower);g.legSetsBeforeOrBetween+=nowBad;legSetsBeforeOrBetween+=nowBad;
   // The same sessions, same total work, on the same gym days, in the best order for the next hard session.
   const fixed=ms.map((m,i)=>slots[m.day].slot==='same'),allowed=permutations(ms).filter(o=>o.every((m,i)=>!fixed[i]||m===ms[i]));
   const best=allowed.reduce((a,o)=>cost(o)<cost(a)?o:a,ms),bestBad=bad(best);
   for(let i=0;i<ms.length;i++){const to=slots[ms[i].day].slot;if(best[i]!==ms[i]&&best[i].lower>0)movedTo[to]=(movedTo[to]||0)+best[i].lower;}
   if(nowBad>0){weeksWithLegWorkBeforeOrBetween++;g.weeksWithLegWorkBeforeOrBetween++;if(bestBad===0){weeksFixedBySwap++;g.weeksFixedBySwap++;}}
   g.legSetsStillThereAfterBestSwap+=bestBad;legSetsMovedBySwap+=nowBad-bestBad;
  }
 }
 const u=g.usefulVisitsPerWeek.sort((a,b)=>a-b);g.usefulVisitsPerWeek={min:u[0],median:u[Math.floor(u.length/2)],max:u[u.length-1]};
}
for(const b of Object.values(bySlot)){b.easyOnlyShare=Math.round(1000*b.easyOnly/b.visits)/10+'%';b.lowerSetsPerVisit=Math.round(100*b.lower/b.visits)/100;b.upperSetsPerVisit=Math.round(100*b.upper/b.visits)/100;b.explosiveRepsPerVisit=Math.round(100*b.explosive/b.visits)/100;}
let commit='unknown';try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();}catch{}
const out={note:'Claude Cycle 6 compare-only analysis. Invented athletes. No programme is changed by this script.',commit,cost:COST,weeks,weeksWithLegWorkBeforeOrBetween,weeksFixedBySwap,legSetsBeforeOrBetween,legSetsMovedBySwap,legSetsLandOn:movedTo,groups,bySlot};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,1));
console.log(JSON.stringify({weeks,weeksWithLegWorkBeforeOrBetween,weeksFixedBySwap,legSetsBeforeOrBetween,legSetsMovedBySwap,legSetsLandOn:movedTo}));
