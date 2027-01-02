import {train,mk,KITS,L,loaded,isBar} from './sim.mjs';import {best} from './best.mjs';
// Light lifters, nothing past the 15% limit: what do smaller real steps do, and going back to a weight already done on the same lift?
const ok=r=>r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.dose.phase!=='recovery'&&!r.stopReason&&!r.dose.returningAfterBreak;
const sets=(r,id)=>Object.values(r.sets||{}).filter(x=>x.exerciseId===id).sort((a,b)=>a.index-b.index);
let gave=0;
// GO BACK: the last two normal sessions of this lift were at one weight, every set at today's top reps, each with one more left than asked; and a
// heavier weight was once done clean (every set, today's lowest reps or more, the reserve asked) in the last 12 weeks. Then that weight, first set only.
const goBack=(l,id,date,b,o)=>{const a=L.adaptiveProgressionAdvice(l,id,date,b,o);if(a?.suggestion&&!['hold','repeat-top','review-step','reps','repeat-boundary','bridge-reps'].includes(a.suggestion.kind))return a;
 const rs=Object.values(l.sessions).filter(r=>r.date<date&&r.date>=new Date(Date.parse(date)-84*864e5).toISOString().slice(0,10)&&r.dose.blocks.some(x=>x.id===id&&(x.variant??null)===(b.variant??null))).sort((x,y)=>y.date.localeCompare(x.date)),n=rs.filter(ok);if(n.length<3)return a;const [p,q]=n,now=sets(p,id)[0]?.weight;if(!now||rs[0]!==p)return a;
 if(![p,q].every(r=>{const s=sets(r,id);return s.length>=b.sets&&s.every(x=>x.weight===now&&x.reps>=b.reps[1]&&x.rir>=b.effort.min+1);}))return a;
 const was=n.slice(2).map(r=>sets(r,id)).filter(s=>s.length>=b.sets&&s.every(x=>x.weight===s[0].weight&&x.weight>now&&x.reps>=b.reps[0]&&x.rir>=b.effort.min)).map(s=>s[0].weight).sort((x,y)=>x-y)[0];
 if(!was)return a;gave++;return {suggestion:{kind:'trial-increase',kg:was,targetReps:b.reps[0]},benchmarkDate:p.date,context:null};};
const T={};for(const [name,o] of [['2 kg dumbbells, 2.5 kg bar (now)',{}],['1 kg dumbbells, 1 kg bar',{stepDb:1,stepBar:1}],['go back to a weight already done',{advise:goBack}],['both',{stepDb:1,stepBar:1,advise:goBack}]])for(const size of ['light','middle']){const g=T[name+' · '+size]={l:0,up:0,gain:0,j:0,short:0,miss:0,s:0,b:0};let seed=1;gave=0;
 for(const equipment of Object.values(KITS))for(const days of [['wed'],['mon','thu'],['mon','wed','sat']])for(const experience of ['new','some'])for(const priority of ['balanced','strength','physique'])for(const minutes of [30,45])for(const perWeek of [.006,.012]){seed++;
  const r=train(mk({equipment,days,experience,priority,minutes}),{size,seed,perWeek,...o});
  for(const x of Object.values(r.lifts)){if(x.sessions<5)continue;g.l++;if(x.kg>x.startKg)g.up++;g.gain+=x.kg/x.startKg-1;}for(const j of r.jumps){g.j++;if(j.could-j.low<j.asked)g.short++;if(j.could<j.low)g.miss++;}}g.gave=gave;}
const p=(a,b)=>Math.round(100*a/b)+'%';console.table(Object.fromEntries(Object.entries(T).map(([k,g])=>[k,{'lifts heavier, 12 wks':p(g.up,g.l),'average weight':(g.gain/g.l*100).toFixed(1)+'%','steps up':g.j,'first set short of reserve':p(g.short,g.j),'below lowest reps':g.miss,'go-back offers':g.gave}])));
