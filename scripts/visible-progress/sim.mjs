// An invented lifter follows the app's own advice for 12 weeks. Strength is NOT worked out with the app's sums: reps at a share of
// one's best come from Mayhew's published curve (1992), stretched or shrunk for each person and lift. Nothing here changes a programme.
export const root=process.env.ROOT||new URL('../../src/',import.meta.url).href;
export const L=await import(root+'adaptive-ledger.js'),W=await import(root+'adaptive-session-wins.js'),S=await import(root+'adaptive-load-steps.js');
export const KITS={'full gym':['dumbbells','bench-adjustable','barbell','rack','cable','bike','treadmill'],'dumbbells and bench':['dumbbells','bench-adjustable','outdoor-route'],'dumbbells only':['dumbbells','outdoor-route']};
const BAR=new Set(['back-squat','bench','trap-deadlift','front-squat','deadlift','overhead-press','push-press','rdl','romanian-deadlift']);
export const SIZES={light:{'back-squat':30,bench:25,'trap-deadlift':40,bar:20,other:8},middle:{'back-squat':60,bench:50,'trap-deadlift':80,bar:40,other:16},strong:{'back-squat':110,bench:80,'trap-deadlift':150,bar:60,other:32}};
export const isBar=id=>BAR.has(id);
export const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
export const mul=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
// most reps possible at `share` of the best single (Mayhew: share = 52.2 + 41.9·e^(-0.055·reps))
export const repsAt=(share,stretch=1)=>share>=.94?Math.max(0,Math.round((1-share)/.03)):Math.min(40,stretch*(share<=.535?40:-Math.log((share*100-52.2)/41.9)/.055));
export const loaded=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&b.reps&&b.effort?.method==='rir';
export const UP=['increase','trial-increase'];
const norm=r=>Math.sqrt(-2*Math.log(Math.max(1e-9,r())))*Math.cos(2*Math.PI*r());
export function train(raw,{size,perWeek=.008,seed=1,stepDb=2,stepBar=2.5,weeks=12,says='honest',advise=null,misses=0,onSession=null,ledger=null,changes=[]}){
 const rand=mul(seed*7919+13),kgs=SIZES[size],start=id=>kgs[id]??(isBar(id)?kgs.bar:kgs.other),step=id=>isBar(id)?stepBar:stepDb;
 ledger??=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true});const lifts={},sessions=[],jumps=[];
 for(let n=0;n<weeks*7;n++){const date=addDays(raw.start,n);
  for(const c of changes)if(c.day===n){const r=c.apply(ledger,date);if(r)ledger=r;}
  let day;try{day=L.adaptiveDay(ledger,date);}catch{continue;}if(!day.session||rand()<misses)continue;const s=day.session;
  ledger=L.beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});
  for(const b of ledger.sessions[s.id].dose.blocks){
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=L.logAdaptiveInterval(ledger,s.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){ledger=L.logAdaptiveBlock(ledger,s.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!loaded(b)){for(let i=0;i<b.sets;i++)ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(b.reps?0:null),reps:b.reps?b.reps[1]:null,rir:b.reps&&b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   // first time: they find a weight that suits the day. Their best single is set so that it does, give or take.
   const x=lifts[b.id]??=(()=>{const k=start(b.id),stretch=Math.exp(norm(rand)*.18),want=(b.reps[0]+b.reps[1])/2+b.effort.min+1;let one=k*1.1;while(repsAt(k/one,stretch)<want&&one<k*3)one*=1.01;return {id:b.id,startKg:k,kg:k,one,stretch,sessions:0,ups:0,firstReps:null,lastReps:null};})();
   const best=x.one*(1+perWeek*n/7);let kg=x.kg,aim=b.reps[1],tip=null;x.sessions++;
   if(s.phase!=='recovery'){const a=(advise||L.adaptiveProgressionAdvice)(ledger,b.id,date,b,{readiness:'G',increment:step(b.id)});tip=a?.suggestion;if(tip?.kg>0){kg=tip.kg;aim=tip.targetReps||b.reps[1];}else if(tip?.kind==='review-easier')kg=Math.max(1,kg-step(b.id));}
   else {const g=L.adaptiveProgressionAdvice(ledger,b.id,date,b,{readiness:'G',increment:step(b.id)})?.guide;if(g?.kg>0)kg=Math.max(1,Math.floor(g.kg/step(b.id))*step(b.id));}
   const up=tip&&kg>x.kg;if(S.loadStepKey(b.id)&&!x.stepSaved){try{ledger=S.rememberAdaptiveLoadStep(ledger,b.id,step(b.id));}catch{}x.stepSaved=true;}
   for(let i=0;i<b.sets;i++){const could=Math.max(0,Math.floor(repsAt(kg/best,x.stretch)-i*.8)),reps=Math.max(1,Math.min(aim,could-b.effort.min)),left=Math.max(0,could-reps);
    if(up&&i===0)jumps.push({id:b.id,from:x.kg,to:kg,asked:b.effort.min,low:b.reps[0],could,kind:tip.kind,week:Math.floor(n/7)+1});
    const said=says==='ten'?10:Math.max(0,Math.min(10,Math.round(left+(says==='plus3'?3:0)+norm(rand)*(.6+Math.max(0,left-3)*.25))));
    ledger=L.logAdaptiveSet(ledger,s.id,{exerciseId:b.id,index:i,kg,reps,rir:said,completed:true});x.lastReps=reps;x.firstReps??=reps;}
   if(s.phase!=='recovery'){if(kg>x.kg)x.ups++;x.kg=kg;(x.kinds??={})[tip?.kind||'none']=(x.kinds[tip?.kind||'none']||0)+1;}
  }
  ledger=L.completeAdaptiveSession(ledger,s.id);const rec=ledger.sessions[s.id],wins=W.sessionWins(ledger,rec,{adult:true});
  sessions.push({n,date,phase:s.phase,lifts:rec.dose.blocks.filter(loaded).length,first:wins?.first.length||0,up:wins?.up.length||0,week:wins?.week,});if(onSession)onSession(ledger,rec,n);
 }
 return {ledger,lifts,sessions,jumps};
}
export const mk=(o)=>({id:'p',version:1,start:'2027-01-04',age:30,physiqueFocus:[],days:['mon','thu'],minutes:45,priority:'balanced',experience:'new',equipment:KITS['full gym'],combat:{},combatMinutes:{},competingSoon:false,...o});
