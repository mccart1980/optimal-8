// Claude, Cycle 6. Compare-only reading of an engine candidate against the Cycle 5 base: invented athletes,
// changes no programme and is not imported by the app. It measures what the changed gym visits contain, where the
// loaded leg work sits relative to hard sparring and at what effort, and who the smaller changes reach.
// Run: node scripts/audit-cycle6-claude-engine-reading.mjs [out.json]   (ENGINE_ROOT=<repo> to read another tree)
import {pathToFileURL} from 'node:url';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),baseRef='efa710a3e73496494660f03e2cbdd6248f4ecb5c';
const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'});
const temp=mkdtempSync(join(tmpdir(),'cycle6-claude-reading-'));writeFileSync(join(temp,'package.json'),'{"type":"module"}');
for(const f of ['adaptive-prescription-core.js','adaptive-schedule.js','adaptive-focus-delivery.js','adaptive-catalog.js','adaptive-coaching-cues.js'])writeFileSync(join(temp,f),git('show',baseRef+':src/'+f));
const {createAdaptivePrescription:before}=await import(pathToFileURL(join(temp,'adaptive-prescription-core.js')));
const {createAdaptivePrescription:after}=await import(pathToFileURL(root+'/src/adaptive-prescription-core.js'));
const {WEEKDAYS}=await import(pathToFileURL(root+'/src/adaptive-schedule.js'));
const option=await import(pathToFileURL(root+'/src/adaptive-availability-option.js')).catch(()=>null);
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[['one hard',{thu:'hard'},{thu:90}],['two hard',{tue:'hard',thu:'hard'},{tue:90,thu:90}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const active=b=>b.kind==='strength'||b.kind==='power'&&!b.techniqueOnly;
const loaded=b=>b.kind==='strength'&&!b.unloaded&&!['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'].includes(b.id);
const leg=b=>loaded(b)&&['squat','hinge'].includes(b.pattern);
const idx=d=>WEEKDAYS.indexOf(d),add=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};
const slotOf=(day,work)=>{const hard=Object.keys(work).filter(d=>work[d]==='hard');if(hard.includes(day))return 'same day';const b=hard.some(h=>(idx(h)-idx(day)+7)%7===1),a=hard.some(h=>(idx(day)-idx(h)+7)%7===1);return b&&a?'between':b?'day before':a?'day after':'clear';};
const effort=b=>b.effort?.method==='rir'?b.effort.min+' to '+b.effort.max+' reps left':String(b.effort?.method);
const out={note:'Claude Cycle 6 compare-only reading. Invented athletes. No programme is changed by this script.',baseRef,engineSource:git('rev-parse','HEAD').trim(),programmes:0,programmesChanged:{},
 changedVisits:{visits:0,byWorkingSets:{},byEffort:{},byDay:{},exercises:{},minutesAdded:[]},
 easyOnlyVisits:{before:0,after:0,allVisits:0,stillOnAClearDay:{hardConditioningNotEmpty:0,trulyEasy:0,byPriority:{}}},
 legSets:{all:0,dayBeforeOrBetween:0,bySlotAndEffort:{},dayBeforeOrBetweenByExercise:{},dayBeforeOrBetweenLiftsDoneOnNoOtherDayThatWeek:0},
 pullups:{programmesWithAny:0},sameLoadedLiftsSetsRepsEffortInWeek1AndWeek9:0,optionalDayChange:{profiles:0,offered:0,bySize:{}}};
for(const [kit,equipment] of Object.entries(kits))for(const [combat,work,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90]){
 const raw={id:'reading',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat:work,combatMinutes};
 const a=before(raw),b=after(raw);out.programmes++;let changed=false;
 const sig=w=>JSON.stringify(w.sessions.map(s=>s.blocks.filter(loaded).map(x=>[x.id,x.sets,x.reps,x.effort])));
 if(sig(b.weeks[0])===sig(b.weeks[8]))out.sameLoadedLiftsSetsRepsEffortInWeek1AndWeek9++;
 if(b.weeks.some(w=>w.sessions.some(s=>s.blocks.some(x=>x.id==='pullup'))))out.pullups.programmesWithAny++;
 for(const [i,w] of b.weeks.entries()){
  if(w.phase==='recovery')continue;const old=a.weeks[i];
  const where={};for(const s of w.sessions)for(const x of s.blocks.filter(leg))(where[x.id]??=new Set()).add(slotOf(s.day,work));
  for(const [j,s] of w.sessions.entries()){
   const prev=old.sessions[j],was=!prev.blocks.some(active),is=!s.blocks.some(active),slot=slotOf(s.day,work),v=out.easyOnlyVisits;
   if(JSON.stringify(prev.blocks)!==JSON.stringify(s.blocks))changed=true;
   v.allVisits++;v.before+=Number(was);v.after+=Number(is);
   if(is&&slot==='clear'){const hardWork=s.blocks.some(x=>x.kind==='interval')||s.stress==='hard';if(hardWork)v.stillOnAClearDay.hardConditioningNotEmpty++;else v.stillOnAClearDay.trulyEasy++;add(v.stillOnAClearDay.byPriority,priority+(hardWork?' (hard conditioning)':' (easy)'));}
   if(was&&!is){const c=out.changedVisits,work2=s.blocks.filter(active);c.visits++;add(c.byWorkingSets,work2.reduce((n,x)=>n+x.sets,0)+' working sets');for(const x of work2){add(c.byEffort,effort(x),x.sets);add(c.exercises,x.id+' '+x.sets+' x '+x.reps.join('-'));}add(c.byDay,combat+' | '+s.day+' | '+slot+' | combat that day: '+(work[s.day]||'none'));c.minutesAdded.push(s.plannedMinutes-prev.plannedMinutes);}
   for(const x of s.blocks.filter(leg)){const L=out.legSets;L.all+=x.sets;add(L.bySlotAndEffort,slot+' | '+effort(x),x.sets);if(['day before','between'].includes(slot)){L.dayBeforeOrBetween+=x.sets;add(L.dayBeforeOrBetweenByExercise,x.id,x.sets);if([...where[x.id]].every(y=>['day before','between'].includes(y)))L.dayBeforeOrBetweenLiftsDoneOnNoOtherDayThatWeek+=x.sets;}}
  }
 }
 if(changed)add(out.programmesChanged,combat);
 if(option?.alternativeFighterDay&&combat==='two hard + moderate'){const o=out.optionalDayChange;o.profiles++;const got=option.alternativeFighterDay(raw,b);if(got){o.offered++;const g=got.gains,perWeek=(g.lower+g.press)/got.normalWeeks;add(o.bySize,g.power>0?'adds explosive reps':perWeek>=2?'2 or more extra sets a week':perWeek>=1?'1 to under 2 extra sets a week':'under 1 extra set a week');}}
}
const m=out.changedVisits.minutesAdded.sort((x,y)=>x-y);out.changedVisits.minutesAdded=m.length?{least:m[0],median:m[m.length>>1],most:m[m.length-1]}:null;
rmSync(temp,{recursive:true,force:true});
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,1));
console.log(JSON.stringify(out,null,1));
