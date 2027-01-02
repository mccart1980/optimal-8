// Independent proposal QA: research only. Frozen base 2a825e4a651608e99bb160bb6be49a66ebfb4775.
// No app imports this file. Synthetic adult models only; no athlete data, no engine writes.
// Run: node scripts/visible-progress-independent-jan2.mjs
// Epley-like and Brzycki-like capacity curves are scenario generators, not validated athlete predictions.
// Step test changes only the confirmed equipment increment; no weight-rule modifications. 
// True first-set stop preserves prescribed reserve (session marked fatigue if minimum reps impossible).
// 'best' measures observed performance, not latent/physiological strength gain.
import {register} from 'node:module';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const L=await import('../src/adaptive-ledger.js'),W=await import('../src/adaptive-session-wins.js'),S=await import('../src/adaptive-load-steps.js');
const kits=[['dumbbells','bench-adjustable','barbell','rack','cable','bike','treadmill'],['dumbbells','bench-adjustable','outdoor-route'],['dumbbells','outdoor-route']];
const bar=id=>['barbell','trapbar'].includes(S.loadStepKey(id));const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
const rows=(r,id)=>Object.values(r.sets||{}).filter(x=>x.exerciseId===id&&x.completed).sort((a,b)=>a.index-b.index);
const date=(n)=>new Date(Date.UTC(2027,0,4+n)).toISOString().slice(0,10);
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const normal=(l,r)=>r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.dose.phase!=='recovery'&&!r.dose.returningAfterBreak&&L.sessionMetInFull(r)&&L.savedDoseIsThePrescribedOne(l,r);
const identity=b=>JSON.stringify([b.id,b.variant??null,b.unloaded??null,b.unilateral??null,b.loadingIntent??null,b.sets,b.reps,b.effort,b.restSeconds]);
function best(l,r,b,step){if(!normal(l,r))return null;const rr=rows(r,b.id);const sane=(s,block)=>s.length===block.sets&&s.every((x,i)=>x.index===i&&Number.isFinite(x.weight)&&x.weight>0&&x.weight===s[0].weight&&Number.isInteger(x.reps)&&x.reps>=block.reps[0]&&x.reps<=block.reps[1]&&Number.isFinite(x.rir)&&x.rir>=block.effort.min);if(!sane(rr,b))return null;
 const past=Object.values(l.sessions).filter(p=>p.date<r.date&&normal(l,p)).map(p=>({b:p.dose.blocks.find(q=>q.id===b.id),rs:rows(p,b.id)})).filter(p=>p.b&&identity(p.b)===identity(b)&&sane(p.rs,p.b));if(!past.length)return null;
 const kg=rr[0].weight,L0={...l,sessions:Object.fromEntries(Object.entries(l.sessions).filter(([_,v])=>v.date<r.date))},a=L.adaptiveProgressionAdvice(L0,b.id,r.date,b,{readiness:'G',increment:step}).suggestion;
 if(!a||!Number.isFinite(a.kg)||kg>a.kg+1e-9)return null;
 const priorTop=Math.max(...past.map(x=>x.rs[0].weight));
 if(kg>priorTop+1e-9)return ['increase','trial-increase'].includes(a.kind)?'weight':null;
 if(Math.abs(kg-priorTop)>1e-9)return null;
 const totals=s=>s.reduce((n,x)=>n+x.reps,0),max=Math.max(...past.filter(x=>Math.abs(x.rs[0].weight-kg)<1e-9).map(x=>totals(x.rs)));return totals(rr)>max?'reps':null;
}
function run({light,seed,gear,days,experience,priority,minutes,small,growth,noise=0.03,model='epley'}){
 let l=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),{id:'p',version:1,start:date(0),age:30,days,minutes,priority,physiqueFocus:[],experience,equipment:gear,combat:{},combatMinutes:{},competingSoon:false},{today:date(0),confirmed:true});
 let x={},stats={j:0,s:0,f:0,above15:0,trialStop:0,stops:0,done:0,win:0,best:0,early:0,earlyBest:0,eligible:0,up:0,exposures:0,unchanged:0,upExamples:[]};
 // Independent analytic curve: Epley-like reps/ratio for ordinary 5–15 rep sets,
 // and Brzycki-like sensitivity, with athlete-specific slope and day error.
 // All random draws indexed by date/lift (not by progression outcome).
 const hash=(n,id)=>{let h=seed*100003+n*1009;for(let ch of id)h=Math.imul(h^ch.charCodeAt(0),16777619);return h};
 for(let n=0;n<84;n++){const d=date(n),day=L.adaptiveDay(l,d);if(!day.session)continue;l=L.beginAdaptiveSession(l,d,{today:d,readiness:'G',cleared:true});let r=l.sessions[day.session.id],stop=false;stats.exposures++;
  for(const b of r.dose.blocks){if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=L.logAdaptiveInterval(l,r.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue}
   if(!b.sets){l=L.logAdaptiveBlock(l,r.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)l=L.logAdaptiveSet(l,r.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue}
   const f=rng(hash(0,b.id)),v=rng(hash(n+99,b.id));const increment=small?1:bar(b.id)?2.5:2;
   let a=x[b.id];if(!a){let k=bar(b.id)?(light?20+5*Math.floor(f()*4):40+10*Math.floor(f()*5)):(light?6+2*Math.floor(f()*4):12+2*Math.floor(f()*6));let target=b.reps[0]+(b.reps[1]-b.reps[0])*0.35+b.effort.min+1.5;let slope=27+8*f();let strength=model==='brzycki'?k*(36/(37-target)):k*(1+target/slope);a=x[b.id]={start:k,last:k,n:0,one:strength,slope,fail:false,high:k};}
   let advice=L.adaptiveProgressionAdvice(l,b.id,d,b,{readiness:'G',increment}),tip=advice.suggestion,kg=a.last,aim=b.reps[1];
   if(S.loadStepKey(b.id)&&!a.stepSaved){l=S.rememberAdaptiveLoadStep(l,b.id,increment);a.stepSaved=true;}
   if(r.dose.phase==='recovery'){kg=advice.guide?.kg>0?Math.min(a.last,advice.guide.kg):a.last*.8;kg=Math.max(1,Math.floor(kg/increment)*increment);}
   else{if(tip?.kg>0){kg=tip.kg;aim=tip.targetReps??b.reps[1];}else if(tip?.kind==='review-easier'||a.fail){kg=Math.max(1,a.last-increment);}a.n++}
   let jump=r.dose.phase!=='recovery'&&kg>a.last+1e-9;const best1=a.one*(1+growth*n/7)*(1+noise*(v()*2-1));let completedWeight=false;
   for(let i=0;i<b.sets;i++){let q=best1/kg,cap=Math.floor(Math.max(0,Math.min(30,(model==='brzycki'?37-36/q:a.slope*(q-1))-i*(0.5+v()*0.7)))),rep=Math.max(0,Math.min(aim,cap-b.effort.min)),reserve=cap-rep;
    if(jump&&i===0){stats.j++;if((kg-a.last)/a.last>0.15+1e-9)stats.above15++;if(cap-b.reps[0]<b.effort.min)stats.s++;if(cap<b.reps[0])stats.f++;}
    // A trial or ordinary increased set that cannot achieve the minimum with full reserve = stop, never falsely complete.
    if(jump&&i===0&&rep<b.reps[0]){if(rep>0)l=L.logAdaptiveSet(l,r.id,{exerciseId:b.id,index:i,kg,reps:rep,rir:reserve,completed:true});l=L.stopAdaptiveSession(l,r.id,'fatigue');stats.trialStop++;a.fail=true;stop=true;break;}
    if(rep<=0){l=L.stopAdaptiveSession(l,r.id,'fatigue');a.fail=true;stop=true;break;}
    l=L.logAdaptiveSet(l,r.id,{exerciseId:b.id,index:i,kg,reps:rep,rir:Math.min(10,reserve),completed:true});completedWeight=true;
   }
   if(stop)break;
   if(r.dose.phase!=='recovery'&&completedWeight){a.last=kg;a.high=Math.max(a.high,kg);a.fail=false;}
  }
  if(stop){stats.stops++;continue}
  l=L.completeAdaptiveSession(l,r.id);r=l.sessions[r.id];stats.done++;let bs=r.dose.blocks.filter(loaded);if(!bs.length||r.dose.phase==='recovery')continue;const ww=W.sessionWins(l,r,{adult:true});if(ww?.first.length===bs.length)continue;stats.eligible++;if(ww?.up.length)stats.win++;
  let bbest=bs.some(b=>best(l,r,b,small?1:bar(b.id)?2.5:2));if(bbest)stats.best++;if(n<28){stats.early++;if(bbest)stats.earlyBest++;}
 }
 for(let a of Object.values(x))if(a.n>=5){stats.up+=a.last>a.start+1e-9;stats.unchanged+=a.last===a.start;stats.eligibleLifts=(stats.eligibleLifts||0)+1}
 return stats;
}

let results={};for(const model of ['epley','brzycki'])for(const light of [true,false])for(const growth of [.006,.012,0])for(const small of [false,true]){let key=[model,light?'light':'middle',growth,small?'1kg':'usual'].join('/'),out={people:0,noEarly:0};for(let g=0;g<3;g++)for(let ds=0;ds<3;ds++)for(let p=0;p<2;p++){let s=run({light,seed:100+g*13+ds*7+p*791,gear:kits[g],days:[['wed'],['mon','thu'],['mon','wed','sat']][ds],experience:p?'some':'new',priority:p?'strength':'balanced',minutes:p?45:30,small,growth,model});out.people++;out.noEarly+=s.earlyBest===0;for(let [k,v] of Object.entries(s))if(typeof v==='number')out[k]=(out[k]||0)+v;}results[key]=out;}
console.log(JSON.stringify(results,null,2));
