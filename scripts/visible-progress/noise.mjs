import {train,mk,KITS,loaded,isBar} from './sim.mjs';import {best} from './best.mjs';
// does the line appear for someone who is NOT getting stronger? and for someone who always logs ten left?
const T={},step=id=>isBar(id)?2.5:2;for(const [name,o] of [['getting stronger',{perWeek:.01}],['not getting stronger',{perWeek:0}],['getting weaker',{perWeek:-.005}],['logs ten left every time',{perWeek:.01,says:'ten'}]])for(const size of ['light','middle']){const g=T[name+' · '+size]={s:0,b:0,w:0,late:0,lateB:0,lines:0,short:0};let seed=1;
 for(const equipment of Object.values(KITS))for(const days of [['mon','thu'],['mon','wed','sat']])for(const experience of ['new','some'])for(const priority of ['balanced','strength'])for(const minutes of [30,45])for(let k=0;k<2;k++){seed++;const hit=new Map();
  const r=train(mk({equipment,days,experience,priority,minutes}),{size,seed,...o,onSession:(l,rec)=>{const xs=rec.dose.blocks.filter(loaded).map(b=>best(l,rec,b,step,0)).filter(Boolean);hit.set(rec.date,xs);}});
  for(const s of r.sessions){if(s.first===s.lifts||!s.lifts||s.phase==='recovery')continue;const xs=hit.get(s.date)||[];g.s++;if(xs.length)g.b++;if(s.n>=42){g.late++;if(xs.length)g.lateB++;}g.lines+=xs.length;g.w+=xs.filter(x=>x.kind==='weight').length;}
  for(const j of r.jumps)if(j.could-j.low<j.asked)g.short++;}}
const p=(a,b)=>Math.round(100*a/b)+'%';console.table(Object.fromEntries(Object.entries(T).map(([k,g])=>[k,{'workouts with a line':p(g.b,g.s),'weeks 7-12':p(g.lateB,g.late),'of lines, weight went up':p(g.w,g.lines)}])));
