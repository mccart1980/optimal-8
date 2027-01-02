// Claude, 2 January 2027. DOES THE WEIGHT GO UP FOR A LIGHT LIFTER? Compare-only: invented athletes, changes no
// programme, not imported by the app.
//
// Every earlier progression measurement started the squat at 60 kg and the bench at 50 kg. There, the smallest
// ordinary step (2.5 kg) is 5% or less, so the rule that holds back bigger steps never showed. This runs the same ideal
// athlete (green every day, every session done, two reps more in hand than asked) at three sizes, with the steps an
// ordinary gym has, and asks for every loaded lift: did it go up in the weeks it was trained, and if not, what did the
// app say?
//
//   node scripts/audit-light-lifter-progression.mjs [out.json]      (ENGINE_ROOT=<repo> to read another tree)
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname),root=repo;
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
const advise=(ledger,id,date,block,options)=>L.adaptiveProgressionAdvice?L.adaptiveProgressionAdvice(ledger,id,date,block,options):{suggestion:L.adaptiveProgression(ledger,id,date,block,options),context:null};
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const COMBAT={'no combat':[{},{}],'one hard':[{thu:'hard'},{thu:90}],'two hard':[{tue:'hard',thu:'hard'},{tue:90,thu:90}],'two hard + moderate':[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]};
const BAR=new Set(['back-squat','bench','trap-deadlift','front-squat','deadlift','overhead-press','push-press']);
const MAIN_LEG=new Set(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split']);
// kg on the bar, or in one hand. Steps: 2.5 kg on a bar, 2 kg a dumbbell.
const SIZES={light:{'back-squat':30,bench:25,'trap-deadlift':40,bar:20,other:10},middle:{'back-squat':60,bench:50,'trap-deadlift':80,bar:40,other:20},strong:{'back-squat':110,bench:80,'trap-deadlift':150,bar:60,other:32}};
let SIZE=SIZES.middle;const startKg=id=>SIZE[id]??(BAR.has(id)?SIZE.bar:SIZE.other),stepKg=id=>BAR.has(id)?2.5:2;
const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
const UP=['increase','trial-increase'];
const dose=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.loadingIntent??null]);
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
// One athlete, 12 weeks from raw.start. `fixed`: one weight only. `moveDayAfterDays`: move the first gym day to a spare day then.
function run(raw,{fixed=false,moveDayAfterDays=null}={}){
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});
 const state={},lifts={},out={exposures:0,withNumber:0,silent:{},silentIdenticalDose:{},kinds:{},afterChange:{exposures:0,withNumber:0,silentIdenticalDose:0,silent:{}}};let changedOn=null;
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n);
  if(moveDayAfterDays!=null&&n===moveDayAfterDays&&!changedOn){
   const spare=['sun','fri','tue','thu','wed','sat','mon'].find(d=>!raw.days.includes(d)&&!raw.combat[d]);
   if(spare){const start=addDays(raw.start,(Math.floor(n/7)+1)*7);try{ledger=L.appendAdaptivePlan(ledger,{...raw,version:2,start,days:[spare,...raw.days.slice(1)]},{today:date,confirmed:true});changedOn=start;}catch{}}
  }
  const day=L.adaptiveDay(ledger,date);if(!day.session)continue;const s=day.session;
  ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});const rec=ledger.sessions[s.id];
  for(const b of rec.dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const st=state[b.id]??={kg:startKg(b.id),reps:b.reps[0],last:null},x=lifts[b.id]??={startKg:st.kg,endKg:st.kg,firstReps:null,lastReps:null,topReps:0,increases:0,exposures:0};
   const normal=s.phase!=='recovery',eligible=normal&&b.progression==='double-progression';
   let kg=st.kg,reps=Math.max(b.reps[0],Math.min(b.reps[1],st.reps));
   if(eligible){
    const a=advise(ledger,b.id,date,b,{readiness:'G',increment:fixed?null:stepKg(b.id),fixedLoad:fixed}),tip=a.suggestion,after=changedOn&&date>=changedOn&&date<addDays(changedOn,14);
    out.exposures++;x.exposures++;const low=b.loadingIntent==='primary-strength'?'primary lift':b.reps[0]<6?'range starts at 5 or fewer':'range starts at 6 or more',seg=(out.bySeg??={})[low]??={exposures:0,up:0,tooBig:0};seg.exposures++;if(tip&&UP.includes(tip.kind))seg.up++;if(tip&&tip.kind==='review-step')seg.tooBig++;const ph=(x.phases??={})[s.phase]??={n:0,up:0,tooBig:0,low};ph.n++;if(tip&&UP.includes(tip.kind))ph.up++;if(tip&&tip.kind==='review-step')ph.tooBig++;if(after)out.afterChange.exposures++;
    if(tip){out.withNumber++;out.kinds[tip.kind]=(out.kinds[tip.kind]||0)+1;if(after)out.afterChange.withNumber++;
     if(UP.includes(tip.kind)){kg=tip.kg;reps=tip.targetReps||b.reps[0];x.increases++;}
     else if(tip.kind==='reduce'){kg=tip.kg;reps=b.reps[0];}
     else if(tip.targetReps)reps=Math.max(b.reps[0],tip.targetReps);
    }else{
     const why=a.context||(st.last?'(silent, no reason given)':'first-record');out.silent[why]=(out.silent[why]||0)+1;if(after)out.afterChange.silent[why]=(out.afterChange.silent[why]||0)+1;
     // Is today's prescription identical to this athlete's last normal record of the lift?
     if(st.last&&st.last.dose===dose(b)){out.silentIdenticalDose[why]=(out.silentIdenticalDose[why]||0)+1;if(after)out.afterChange.silentIdenticalDose++;}
    }
   }
   for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:b.effort.min+2,completed:true});
   if(normal){st.kg=kg;st.reps=reps;st.last={dose:dose(b),date};x.endKg=kg;if(x.firstReps==null)x.firstReps=reps;x.lastReps=reps;x.topReps=Math.max(x.topReps,reps);}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);
 }
 return {out,lifts};
}


// A lifter with a real strength that grows, over two plans (24 weeks). Each lift has a true best single; the reps they
// could do at a weight come from the usual sum; each further set costs them most of a rep. They follow the weight and the
// reps the app gives, stop where the asked reserve is reached, and log the reserve they believe they have (out by one
// either way, and by more the further from the limit they are). So it can say two things the ideal athlete cannot: how
// long a step takes to earn, and how much they really had left on the first set after it.
const rm=(one,kg)=>30*(one/kg-1);
function real(raw,{perWeek,rand,says=x=>x}){
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});const lifts={},jumps=[];
 const second=addDays(raw.start,84);ledger=L.appendAdaptivePlan(ledger,{...raw,version:2,start:second},{today:addDays(raw.start,80),confirmed:true});
 for(let n=0;n<168;n++){
  const date=addDays(raw.start,n),day=L.adaptiveDay(ledger,date);if(!day.session)continue;const s=day.session;
  ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});
  for(const b of ledger.sessions[s.id].dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const x=lifts[b.id]??=(k=>({startKg:k,kg:k,one0:k*(1+(b.reps[0]+b.effort.min+2)/30),sessions:0,ups:0,topReps:0,firstUpWeek:null}))(startKg(b.id));
   const one=x.one0*(1+perWeek*n/7);let kg=x.kg,aim=b.reps[1],tip=null;x.sessions++;
   if(s.phase!=='recovery'){tip=advise(ledger,b.id,date,b,{readiness:'G',increment:stepKg(b.id)}).suggestion;if(tip?.kg>0){kg=tip.kg;aim=tip.targetReps||b.reps[1];}else if(tip?.kind==='review-easier')kg=Math.max(1,kg-stepKg(b.id));}
   const up=tip&&UP.includes(tip.kind);
   for(let i=0;i<b.sets;i++){const could=Math.max(1,Math.floor(rm(one,kg)-i*.7)),reps=Math.max(1,Math.min(aim,could-b.effort.min)),left=could-reps;
    if(up&&i===0)jumps.push({id:b.id,from:x.kg,to:kg,asked:b.effort.min,left,low:b.reps[0],reps,kind:tip.kind,week:Math.floor(n/7)+1});
    const said=Math.max(0,Math.min(10,Math.round(says(left+Math.round((rand()*2-1)*(1+Math.max(0,left-3)*.35)),reps))));
    ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:said,completed:true});x.topReps=Math.max(x.topReps,reps);}
   if(s.phase!=='recovery'){if(kg>x.kg){x.ups++;x.firstUpWeek??=Math.floor(n/7)+1;}x.kg=kg;}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);
 }
 for(const x of Object.values(lifts))x.trueGain=perWeek*24;
 return {lifts,jumps};
}
const mk=(equipment,combat,combatMinutes,days,priority,experience,minutes)=>({id:'light',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes});
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null,result={};
for(const [size,kg] of Object.entries(SIZES)){SIZE=kg;
 const g=result[size]={startsAt:kg,programmes:0,lifts:0,liftsEndingHeavier:0,gainPctSum:0,segments:{},stuckPhases:{}};
 for(const [combat,cm] of [COMBAT['no combat'],COMBAT['one hard'],COMBAT['two hard']])for(const equipment of Object.values(kits))for(const days of layouts.slice(0,3))for(const priority of ['balanced','strength','power'])for(const experience of ['new','some','experienced'])for(const minutes of [45,60]){
  let r;try{r=run(mk(equipment,combat,cm,days,priority,experience,minutes));}catch(e){(g.notBuilt??={})[e.message.slice(0,80)]=((g.notBuilt??={})[e.message.slice(0,80)]||0)+1;continue;}
  g.programmes++;
  for(const [k,v] of Object.entries(r.out.bySeg||{})){const t=g.segments[k]??={exposures:0,up:0,tooBig:0};for(const f of ['exposures','up','tooBig'])t[f]+=v[f];}
  for(const [id,x] of Object.entries(r.lifts)){if(!x.exposures)continue;g.lifts++;if(x.endKg>x.startKg)g.liftsEndingHeavier++;g.gainPctSum+=(x.endKg-x.startKg)/x.startKg;
   // a block of weeks with the same kind of range, trained three times or more, in which the app never once let the weight go up
   for(const [p,v] of Object.entries(x.phases||{})){if(v.n<3)continue;const t=g.stuckPhases[v.low]??={blocksOfWeeks:0,neverWentUp:0,ofThoseToldTheStepIsTooBig:0};t.blocksOfWeeks++;if(!v.up){t.neverWentUp++;if(v.tooBig)t.ofThoseToldTheStepIsTooBig++;}}}
 }
 for(const t of Object.values(g.segments)){t.upPct=pct(t.up,t.exposures);t.tooBigPct=pct(t.tooBig,t.exposures);}
 for(const t of Object.values(g.stuckPhases)){t.neverWentUpPct=pct(t.neverWentUp,t.blocksOfWeeks);}
 g.liftsEndingHeavierPct=pct(g.liftsEndingHeavier,g.lifts);g.averageGainPct=Math.round(1000*g.gainPctSum/g.lifts)/10;delete g.gainPctSum;
}
const mul=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const realResult={};
// Honest; says three more than they have; always says ten (a box filled in without thinking).
const SAYS={honest:x=>x,'says three too many':x=>x+3,'always says ten':()=>10};
for(const [who,says] of Object.entries(SAYS))for(const [size,kg] of Object.entries(SIZES)){SIZE=kg;
 const g=(realResult[who]??={})[size]={lifts:0,wentUpPct:0,loadGainPct:0,strengthGainPct:0,firstUpWeek:[],small:{steps:0,left:{}},big:{steps:0,left:{}}};let seed=7;
 for(const [combat,cm] of [COMBAT['no combat'],COMBAT['one hard']])for(const equipment of Object.values(kits))for(const days of layouts.slice(0,2))for(const priority of ['balanced','strength'])for(const experience of ['new','some'])for(const minutes of [45,60])for(const perWeek of [.006,.012]){
  const {lifts,jumps}=real(mk(equipment,combat,cm,days,priority,experience,minutes),{perWeek,says,rand:mul(seed++*7919)});
  for(const x of Object.values(lifts)){if(x.sessions<12)continue;g.lifts++;if(x.ups)g.wentUpPct++;g.loadGainPct+=x.kg/x.startKg-1;g.strengthGainPct+=x.trueGain;if(x.firstUpWeek)g.firstUpWeek.push(x.firstUpWeek);}
  // what was truly left on the first set after a step, if they stopped at the lowest reps of the range as the card asks
  for(const q of jumps){if(q.to<=q.from)continue;const t=(q.to-q.from)/q.from>.1?g.big:g.small;t.steps++;const d=q.left+q.reps-q.low-q.asked,k=d<=-4?'four or more short':d<0?-d+' short':'as asked or more';t.left[k]=(t.left[k]||0)+1;if(q.left+q.reps<q.low)t.couldNotReachTheLowestReps=(t.couldNotReachTheLowestReps||0)+1;}
 }
 g.wentUpPct=pct(g.wentUpPct,g.lifts);g.loadGainPct=pct(g.loadGainPct,g.lifts);g.strengthGainPct=pct(g.strengthGainPct,g.lifts);g.firstUpWeek.sort((a,b)=>a-b);g.firstUpWeek=g.firstUpWeek.length?g.firstUpWeek[g.firstUpWeek.length>>1]:null;
}
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const final={note:'Invented ideal athletes at three sizes. No programme is changed by this script.',source:git('rev-parse','HEAD'),result,realResult},out=process.argv[2];if(out)writeFileSync(out,JSON.stringify(final,null,1));console.log(JSON.stringify(final,null,1));
