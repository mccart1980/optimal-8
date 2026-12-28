// Claude, Cycle 6. Compare-only: invented athletes, changes no programme and is not imported by the app.
// Question: can the loaded leg work that sits the day before hard sparring, or between two hard sparring
// days, be moved block by block onto a clear gym day in the same week, with nothing lost?
//   - Only whole blocks move, with their own sets, reps, effort, rest and minutes. Nothing is invented.
//   - Leg blocks go only to a clear gym day that already trains (never onto a sparring day, never onto the
//     day after hard sparring, never onto a visit the engine has left easy).
//   - Where the clear day is full, one of its upper-body lifts may go the other way, to the day before.
//   - Every session must still fit its time; no clear session may hold more leg sets than the engine
//     already gives some session of the same length; explosive work and heavy low-rep work are not touched.
// Two what-ifs, both off unless asked for, to show which limit is the one that binds:
//   LEG_CEILING_PLUS=3  lets a clear session hold up to three more leg sets than the engine gives today;
//   DAY_AFTER=1         also lets leg blocks go to a training visit the day after hard sparring.
// Run: node scripts/compare-cycle6-claude-block-placement.mjs [out.json]   (ENGINE_ROOT=<repo> to read another tree)
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),PLUS=Number(process.env.LEG_CEILING_PLUS||0),DAY_AFTER=process.env.DAY_AFTER==='1';
const {createAdaptivePrescription:make}=await import(pathToFileURL(root+'/src/adaptive-prescription-core.js'));
const {WEEKDAYS}=await import(pathToFileURL(root+'/src/adaptive-schedule.js'));
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['one hard',{thu:'hard'},{thu:90}],['two hard',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const loaded=b=>b.kind==='strength'&&!b.unloaded&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const leg=b=>loaded(b)&&['squat','hinge'].includes(b.pattern),upper=b=>loaded(b)&&['push','pull'].includes(b.pattern)&&b.loadingIntent!=='primary-strength';
const active=b=>b.kind==='strength'||b.kind==='power'&&!b.techniqueOnly;
const idx=d=>WEEKDAYS.indexOf(d);
const slotOf=(day,work)=>{const hard=Object.keys(work).filter(d=>work[d]==='hard');if(hard.includes(day))return 'same';const before=hard.some(h=>(idx(h)-idx(day)+7)%7===1),after=hard.some(h=>(idx(day)-idx(h)+7)%7===1);return before&&after?'between':before?'before':after?'after':'clear';};
const sets=(bs,f)=>bs.filter(f).reduce((n,b)=>n+b.sets,0);
const plans=[];
for(const [kit,equipment] of Object.entries(kits))for(const [combat,work,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90])
 plans.push({kit,combat,work,days,priority,experience,minutes,plan:make({id:'placement',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat:work,combatMinutes})});
// The most leg sets the engine itself puts in one session of each length: the ceiling for a session that receives leg work.
const ceiling={};
for(const {plan} of plans)for(const w of plan.weeks)if(w.phase!=='recovery')for(const s of w.sessions)ceiling[s.minutes]=Math.max(ceiling[s.minutes]||0,sets(s.blocks,leg));
const tally=()=>({weeks:0,weeksWithLegWorkThere:0,weeksFullyCleared:0,weeksWithNoClearTrainingDay:0,legSetsThere:0,legSetsMoved:0,legSetsLeft:0,upperSetsSentToTheDayBefore:0,weeklyLegSetsBefore:0,weeklyLegSetsIfTheRestIsDropped:0,weeksLeftWithNoLegSetsIfDropped:0,mostLegSetsInOneSessionAfter:0,dayBeforeVisitsStillTraining:0,dayBeforeUpperBlocksUnderThreeInReserve:0,legSetsThereByEffort:{}});
const total=tally(),groups={},examples=[];
for(const {kit,combat,work,days,priority,experience,minutes,plan} of plans){
 const g=groups[combat]??=tally();
 for(const w of plan.weeks){
  if(w.phase==='recovery')continue;
  // A working copy of the week: each session is its blocks plus the minutes it has free.
  const week=w.sessions.map(s=>({day:s.day,slot:slotOf(s.day,work),minutes:s.minutes,free:s.minutes-s.plannedMinutes,blocks:[...s.blocks],trains:s.blocks.some(active)}));
  const there=week.filter(s=>['before','between'].includes(s.slot)),clear=week.filter(s=>(s.slot==='clear'||DAY_AFTER&&s.slot==='after')&&s.trains),dayBefore=week.filter(s=>s.slot==='before');
  const legThere=there.reduce((n,s)=>n+sets(s.blocks,leg),0),weekLeg=week.reduce((n,s)=>n+sets(s.blocks,leg),0);
  for(const r of [total,g]){r.weeks++;r.weeklyLegSetsBefore+=weekLeg;r.legSetsThere+=legThere;if(legThere){r.weeksWithLegWorkThere++;if(!clear.length)r.weeksWithNoClearTrainingDay++;}
   for(const s of there)for(const b of s.blocks.filter(leg)){const k=b.effort?.method==='rir'?b.effort.min+' to '+b.effort.max+' reps left':String(b.effort?.method);r.legSetsThereByEffort[k]=(r.legSetsThereByEffort[k]||0)+b.sets;}}
  let moved=0,sent=0;
  if(legThere&&clear.length){
   const queue=there.flatMap(s=>s.blocks.filter(leg).map(b=>({b,from:s}))).sort((x,y)=>y.b.minutes-x.b.minutes);
   for(const {b,from} of queue){
    const fits=s=>sets(s.blocks,leg)+b.sets<=ceiling[s.minutes]+PLUS&&!s.blocks.some(x=>x.id===b.id);
    let to=clear.filter(fits).filter(s=>s.free>=b.minutes).sort((x,y)=>Number(x.slot==='after')-Number(y.slot==='after')||y.free-x.free)[0];
    if(!to){
     // Make room: send one upper-body lift from the clear day to the day before, if that leaves room for the leg block.
     outer:for(const s of clear.filter(fits))for(const u of s.blocks.filter(upper).sort((x,y)=>y.minutes-x.minutes)){
      if(s.free+u.minutes<b.minutes)continue;
      const home=dayBefore.filter(d=>!d.blocks.some(x=>x.id===u.id)).map(d=>({d,room:d.free+(d===from?b.minutes:0)})).filter(x=>x.room>=u.minutes).sort((x,y)=>y.room-x.room)[0];
      if(!home)continue;
      s.blocks.splice(s.blocks.indexOf(u),1);s.free+=u.minutes;home.d.blocks.push(u);home.d.free-=u.minutes;sent+=u.sets;to=s;break outer;
     }
    }
    if(!to)continue;
    from.blocks.splice(from.blocks.indexOf(b),1);from.free+=b.minutes;to.blocks.push(b);to.free-=b.minutes;moved+=b.sets;
   }
  }
  if(week.some(s=>s.free<0))throw Error('A session no longer fits its time.');
  const left=legThere-moved,most=Math.max(0,...week.map(s=>sets(s.blocks,leg)));
  for(const r of [total,g]){r.legSetsMoved+=moved;r.legSetsLeft+=left;r.upperSetsSentToTheDayBefore+=sent;if(legThere&&!left)r.weeksFullyCleared++;r.weeklyLegSetsIfTheRestIsDropped+=weekLeg-left;if(weekLeg-left===0&&weekLeg>0)r.weeksLeftWithNoLegSetsIfDropped++;r.mostLegSetsInOneSessionAfter=Math.max(r.mostLegSetsInOneSessionAfter,most);
   for(const d of dayBefore){if(d.blocks.some(active))r.dayBeforeVisitsStillTraining++;r.dayBeforeUpperBlocksUnderThreeInReserve+=d.blocks.filter(x=>upper(x)&&x.effort?.method==='rir'&&x.effort.min<3).length;}}
  if(examples.length<6&&legThere&&!left&&w.week===1&&sent)examples.push({kit,combat,days,priority,experience,minutes,before:w.sessions.map(s=>[s.day,slotOf(s.day,work),s.plannedMinutes+'/'+s.minutes,s.blocks.filter(loaded).map(b=>b.id+' '+b.sets)]),after:week.map(s=>[s.day,s.slot,(s.minutes-s.free)+'/'+s.minutes,s.blocks.filter(loaded).map(b=>b.id+' '+b.sets)])});
 }
}
const git=(...a)=>{try{return execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const out={note:'Claude Cycle 6 compare-only block placement. Invented athletes. No programme is changed by this script.',whatIf:{legCeilingPlus:PLUS,dayAfterAllowed:DAY_AFTER},engineSource:git('rev-parse','HEAD'),programmes:plans.length,mostLegSetsTheEngineGivesOneSessionByLength:ceiling,total,groups,examples};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,1));
console.log(JSON.stringify({engineSource:out.engineSource,ceiling,total,groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v]))},null,1));
