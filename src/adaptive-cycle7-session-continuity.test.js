import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,adaptiveProgressionAdvice} from './adaptive-ledger.js';
const equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'same-lift',version:1,start:'2026-12-28',age:30,physiqueFocus:[],days:['mon','wed','sat'],minutes:60,priority:'balanced',experience:'some',equipment,combat:{},combatMinutes:{}};
function trajectory({miss=null}={}){
 let l=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true}),weight=50,reps=6;const visits=[];
 for(const w of l.plans[0].weeks.slice(0,3))for(const planned of w.sessions){
  const date=planned.date;if(date===miss)continue;
  l=beginAdaptiveSession(l,date,{today:date,readiness:'G',cleared:true});
  const session=adaptiveDay(l,date).session;
  for(const b of session.blocks){
   if(b.id==='bench'){
    const a=adaptiveProgressionAdvice(l,b.id,date,b,{readiness:'G',increment:2.5});
    if(a.suggestion){weight=a.suggestion.kg??weight;reps=a.suggestion.targetReps??(['increase','trial-increase'].includes(a.suggestion.kind)?b.reps[0]:reps);}
    visits.push({date,kind:session.kind,weight,reps,a,loadingIntent:b.loadingIntent});
   }
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=logAdaptiveInterval(l,session.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
   else if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,session.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:b.id==='bench'?weight:20,reps:b.id==='bench'?reps:b.reps?.[0]??null,rir:b.effort?.method==='rir'?b.effort.min+2:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
   else l=logAdaptiveBlock(l,session.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});
  }
  l=completeAdaptiveSession(l,session.id);
 }
 return visits;
}
it('uses identical bench prescriptions across session names and progresses each clean exposure, not each weekday',()=>{
 const v=trajectory();expect(new Set(v.map(x=>x.kind)).size).toBeGreaterThan(1);
 expect(v.every(x=>!x.loadingIntent)).toBe(true);
 expect(v.slice(0,6).map(x=>[x.weight,x.reps])).toEqual([[50,6],[50,7],[50,8],[50,9],[50,10],[52.5,6]]);
 expect(v[1].a.benchmarkDate).toBe(v[0].date);
});
it('permits only a repeat after one missed matching bench exposure; a fresh clean record resumes progression',()=>{
 const v=trajectory({miss:'2027-01-06'});
 const next=v.find(x=>x.date==='2027-01-11'),following=v.find(x=>x.date==='2027-01-13');
 expect(next.a.suggestion).toEqual({kind:'repeat-interruption',kg:50,targetReps:8});expect(next.a.benchmarkDate).toBe('2027-01-04');
 expect(following.a.benchmarkDate).toBe(next.date);expect(following.a.suggestion?.kind).toBe('reps');
});

it('keeps deliberately tagged loading roles on separate benchmarks even when the nominal prescription matches',()=>{
 const target={id:'bench',kind:'strength',sets:3,reps:[6,10],restSeconds:120,effort:{method:'rir',min:3,max:4},loadingIntent:'foundation-strength',progression:'double-progression'};
 const plan={id:'role-test',version:1,effective:'2026-12-28'};
 const session=(date,kind)=>({id:date,date,kind,phase:'build',blocks:[target]});
 const monday=session('2027-01-04','full-body-a'),wednesday=session('2027-01-06','full-body-b'),today=session('2027-01-11','full-body-a');
 const record=(s,weight)=>({id:s.id,date:s.date,plan,status:'completed',readiness:'G',dose:{...s,actualDose:'normal'},sets:Object.fromEntries(Array.from({length:3},(_,index)=>['bench:'+index,{exerciseId:'bench',index,completed:true,reps:10,weight,rir:5}]))});
 const ledger={schema:1,plans:[{...plan,weeks:[{sessions:[monday,wednesday,today]}]}],sessions:{[monday.id]:record(monday,50),[wednesday.id]:record(wednesday,70)}};
 const a=adaptiveProgressionAdvice(ledger,target.id,today.date,target,{readiness:'G',increment:2.5});
 expect(a.benchmarkDate).toBe(monday.date);expect(a.suggestion).toEqual({kind:'increase',kg:52.5});
});
